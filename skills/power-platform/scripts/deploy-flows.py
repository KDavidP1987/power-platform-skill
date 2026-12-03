#!/usr/bin/env python3
"""deploy-flows.py - put solution-aware cloud flows into a solution from JSON files in the repo,
with their connection references, idempotently; then (optionally) turn them on and prove it.

    connection references (this build's own) -> one workflow row per flow file, created or updated
    by name -> activate (the server-side compile) -> read the state back

Usage:
    python deploy-flows.py --manifest flows.json                 plan: what it would do (no writes)
    python deploy-flows.py --manifest flows.json --apply         write, leave flows as they were
    python deploy-flows.py --manifest flows.json --apply --activate
    python deploy-flows.py --manifest flows.json connections --env ENV_ID
                                                                 list the signed-in person's
                                                                 connections per API, and which are
                                                                 already bound by another solution

The manifest (assets/templates/flows.example.json):
    {
      "org": "https://yourorg.crm.dynamics.com",
      "solution": "AppSolution",
      "prefix": "app",
      "connectionReferences": [
        { "logicalName": "app_sharedoffice365", "api": "shared_office365", "connection": "<connection id>" },
        { "logicalName": "app_sharedapprovals", "api": "shared_approvals", "connection": "<connection id>" }
      ],
      "flows": [
        { "name": "APP Loan Approval", "file": "flows/app-loan-approval.json", "activate": true },
        { "name": "APP Overdue Digest", "file": "flows/app-overdue-digest.json", "activate": true }
      ]
    }

A flow file is the solution format: {"properties": {"definition": ..., "connectionReferences": {
"<key>": {"connection": {"connectionReferenceLogicalName": "app_..."}, "api": {"name": "shared_..."}}}}}.

Rules it enforces (each one a defect seen in a real build):
  - Connection references carry this build's prefix. A connection already bound by a connection
    reference OUTSIDE this prefix belongs to another build or solution: the run refuses it unless
    --allow-shared-connection. Make a connection of your own (the person signs in once per API).
  - Every connectionReferenceLogicalName a flow uses must be declared in the manifest.
  - Before any write, lint-flows.mjs runs over the flow files when node is available (self-trigger
    loops, sends to anyone but the owner, date-only traps). Errors stop the run, and so does a lint
    that could not run (no node, nothing read): SKILL.md non-negotiable 8 waives no finding.
    --skip-lint is for the offline fixtures only and is refused against a live environment.
  - An active flow is turned off before its definition is updated (a definition update leaves a flow
    Off anyway) and turned back on afterwards, its state read back: a flow that was on stays on.
    A flow that was off is turned on only with --activate.
  - A parent calls a child flow ("type": "Workflow") by writing "workflowReferenceName": "flow:<child
    flow name>" in its file. Children are deployed before their callers and the reference is replaced
    by the child's workflow id; an empty reference is refused (the save fails "Expected non-empty Guid").
  - Activation refused by the server is reported with the server's reason, and the run exits 1.
  - Nothing is ever deleted.

Options:
    --org URL           environment URL (or "org" in the manifest)
    --token-cmd CMD     command printing a Dataverse token ("{org}" / "{resource}" replaced)
    --token-env NAME    variable holding a Dataverse token (default DATAVERSE_TOKEN)
    --pa-token-cmd CMD  connections: command printing a token for https://service.powerapps.com/
    --only NAME         deploy only this flow (repeatable)
    --selftest          offline tests against a simulated Web API

Exit: 0 applied/planned (and every requested flow is on); 1 a refusal, a lint error or an activation
refused; 2 cannot run (manifest error, no token, API error).
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _ppapi import (ApiError, Client, FakeTransport, PlanRefused, RESOURCES, dataverse,  # noqa: E402
                    get_token, odata_literal)

HERE = os.path.dirname(os.path.abspath(__file__))


class ManifestError(Exception):
    pass


def load(path):
    try:
        with open(path, encoding="utf-8-sig") as f:
            m = json.load(f)
    except (OSError, ValueError) as e:
        raise ManifestError("cannot read %s: %s" % (path, e))
    root = os.path.dirname(os.path.abspath(path))
    errs = []
    prefix = m.get("prefix") or ""
    if not prefix or not m.get("solution"):
        errs.append("prefix and solution are required")
    declared = {}
    for r in m.get("connectionReferences") or []:
        ln = r.get("logicalName", "")
        if not ln.startswith(prefix + "_"):
            errs.append("connection reference %r must start with %s_" % (ln, prefix))
        if not r.get("api"):
            errs.append("connection reference %r: api is required" % ln)
        declared[ln] = r
    flows = []
    for f in m.get("flows") or []:
        p = os.path.join(root, f.get("file", ""))
        try:
            with open(p, encoding="utf-8-sig") as fh:
                body = json.load(fh)
        except (OSError, ValueError) as e:
            errs.append("flow %r: cannot read %s: %s" % (f.get("name"), f.get("file"), e))
            continue
        props = body.get("properties") or {}
        if "definition" not in props:
            errs.append("flow %r: not a solution flow file (properties.definition missing)" % f.get("name"))
        for key, ref in (props.get("connectionReferences") or {}).items():
            ln = ((ref or {}).get("connection") or {}).get("connectionReferenceLogicalName")
            if ln not in declared:
                errs.append("flow %r uses connection reference %r (key %s) that the manifest does not declare"
                            % (f.get("name"), ln, key))
        calls = []
        for v in child_refs(props.get("definition")):
            if not isinstance(v, str) or not v.strip():
                errs.append("flow %r calls a child flow with an empty workflowReferenceName: the save fails "
                            "\"Expected non-empty Guid\". Write \"flow:<child flow name>\" and the child is deployed first"
                            % f.get("name"))
            elif v.startswith(CHILD_PREFIX):
                calls.append(v[len(CHILD_PREFIX):])
        flows.append(dict(f, path=p, clientdata=json.dumps(body), calls=calls))
    if errs:
        raise ManifestError("\n  ".join(errs))
    try:
        flows = order_flows(flows)
    except ValueError as e:
        raise ManifestError(str(e))
    m["_flows"], m["_root"] = flows, root
    return m


CHILD_PREFIX = "flow:"


def child_refs(node):
    """Every workflowReferenceName in a definition (a Workflow action's host): the child flows it calls."""
    out = []
    if isinstance(node, dict):
        for k, v in node.items():
            if k == "workflowReferenceName":
                out.append(v)
            else:
                out.extend(child_refs(v))
    elif isinstance(node, list):
        for v in node:
            out.extend(child_refs(v))
    return out


def order_flows(flows):
    """Children before their callers (manifest order otherwise). A cycle is refused."""
    by_name = {f.get("name"): f for f in flows}
    done, seen, out = set(), set(), []

    def visit(f, trail):
        n = f.get("name")
        if n in done:
            return
        if n in seen:
            raise ValueError("child flows call each other in a cycle: %s" % " -> ".join(trail + [n]))
        seen.add(n)
        for c in f.get("calls") or []:
            if c in by_name:
                visit(by_name[c], trail + [n])
        done.add(n)
        out.append(f)
    for f in flows:
        visit(f, [])
    return out


def resolve_children(dv, clientdata, ids):
    """Replace flow:<name> references by the child's workflow id. Returns (clientdata, missing names)."""
    body = json.loads(clientdata)
    missing = []

    def fix(node):
        if isinstance(node, dict):
            for k, v in list(node.items()):
                if k == "workflowReferenceName" and isinstance(v, str) and v.startswith(CHILD_PREFIX):
                    name = v[len(CHILD_PREFIX):]
                    wid = ids.get(name)
                    if not wid:
                        rows = (dv.get("workflows?$select=workflowid&$filter=category eq 5 and name eq %s"
                                       % odata_literal(name)) or {}).get("value") or []
                        wid = rows[0]["workflowid"] if rows else None
                        if wid:
                            ids[name] = wid
                    if wid:
                        node[k] = wid
                    else:
                        missing.append(name)
                else:
                    fix(v)
        elif isinstance(node, list):
            for v in node:
                fix(v)
    fix(body)
    return json.dumps(body), missing


def lint(paths):
    node = shutil.which("node")
    if not node:
        print("lint: node not on PATH - lint-flows.mjs cannot run, so nothing is deployed (install Node.js)")
        return 1
    r = subprocess.run([node, os.path.join(HERE, "lint-flows.mjs")] + paths, capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip()
    if out:
        print("\n".join("lint: " + ln for ln in out.splitlines()[-25:]))
    return r.returncode


def shared_by_others(dv, prefix, connection_id):
    rows = dv.get("connectionreferences?$select=connectionreferencelogicalname&$filter=connectionid eq %s"
                  % odata_literal(connection_id)) or {}
    return sorted(r["connectionreferencelogicalname"] for r in rows.get("value") or []
                  if not r["connectionreferencelogicalname"].startswith(prefix + "_"))


def step_connrefs(dv, m, apply, allow_shared):
    hdr = {"MSCRM.SolutionUniqueName": m["solution"]}
    bad = 0
    for r in m.get("connectionReferences") or []:
        ln, conn = r["logicalName"], r.get("connection")
        found = (dv.get("connectionreferences?$select=connectionreferenceid,connectionid&$filter="
                        "connectionreferencelogicalname eq %s" % odata_literal(ln)) or {}).get("value") or []
        if conn:
            others = shared_by_others(dv, m["prefix"], conn)
            if others and not allow_shared:
                print("REFUSED %s: connection %s is already bound by %s (another build or solution). Create a "
                      "connection of your own for %s, or pass --allow-shared-connection" % (ln, conn, ", ".join(others), r["api"]))
                bad += 1
                continue
        elif apply:
            print("REFUSED %s: no connection id in the manifest. Create this build's own: node canvas-browser.mjs connection --connector %s --name <prefix>-<connector> --apply --json" % (ln, r["api"]))
            bad += 1
            continue
        if found:
            if conn and found[0].get("connectionid") != conn:
                if apply:
                    dv.call("PATCH", "connectionreferences(%s)" % found[0]["connectionreferenceid"],
                            {"connectionid": conn}, headers=hdr)
                print("%s connection reference %s -> %s" % ("rebound" if apply else "would rebind", ln, conn))
            else:
                print("ok connection reference %s" % ln)
            continue
        body = {"connectionreferencelogicalname": ln, "connectionreferencedisplayname": r.get("displayName") or ln,
                "connectorid": "/providers/Microsoft.PowerApps/apis/%s" % r["api"]}
        if conn:
            body["connectionid"] = conn
        if apply:
            dv.call("POST", "connectionreferences", body, headers=hdr)
        print("%s connection reference %s (%s)" % ("created" if apply else "would create", ln, r["api"]))
    return bad


def step_flow(dv, m, f, apply):
    hdr = {"MSCRM.SolutionUniqueName": m["solution"]}
    found = (dv.get("workflows?$select=workflowid,statecode,clientdata&$filter=category eq 5 and name eq %s"
                    % odata_literal(f["name"])) or {}).get("value") or []
    if found:
        wid, on = found[0]["workflowid"], found[0].get("statecode") == 1
        same = _same_json(found[0].get("clientdata"), f["clientdata"])
        if same:
            print("ok flow %r (definition unchanged)" % f["name"])
            return wid, False
        if not apply:
            print("would update flow %r%s" % (f["name"], " (turned off first, then back on: it is on)" if on else ""))
            return wid, False
        if on:
            dv.call("PATCH", "workflows(%s)" % wid, {"statecode": 0, "statuscode": 1})
        dv.call("PATCH", "workflows(%s)" % wid, {"clientdata": f["clientdata"]}, headers=hdr)
        print("updated flow %r %s" % (f["name"], wid))
        return wid, on
    if not apply:
        print("would create flow %r from %s" % (f["name"], f["file"]))
        return None, False
    _, _, body = dv.call("POST", "workflows", {"name": f["name"], "category": 5, "type": 1, "primaryentity": "none",
                                               "clientdata": f["clientdata"], "statecode": 0, "statuscode": 1},
                         headers=dict(hdr, Prefer="return=representation"))
    print("created flow %r %s" % (f["name"], body["workflowid"]))
    return body["workflowid"], False


def _same_json(a, b):
    try:
        return json.loads(a or "null") == json.loads(b or "null")
    except ValueError:
        return False


def activate(dv, wid, name):
    try:
        dv.call("PATCH", "workflows(%s)" % wid, {"statecode": 1, "statuscode": 2})
    except ApiError as e:
        print("ACTIVATION REFUSED %r: %s" % (name, e))
    st = (dv.get("workflows(%s)?$select=statecode" % wid) or {}).get("statecode")
    print("state %r %s" % (name, "ON" if st == 1 else "OFF"))
    return st == 1


def cmd_connections(dv, pa, m, env):
    apis = sorted({r["api"] for r in m.get("connectionReferences") or []})
    for api in apis:
        rows = pa.get_all("providers/Microsoft.PowerApps/apis/%s/connections?api-version=2016-11-01&$filter="
                          "environment eq %s" % (api, odata_literal(env)))
        print(api)
        for c in rows:
            props = c.get("properties") or {}
            st = ",".join(s.get("status", "") for s in props.get("statuses") or []) or "?"
            others = shared_by_others(dv, m["prefix"], c["name"])
            print("  %-48s %-30s %-10s%s" % (c["name"], props.get("displayName", ""), st,
                                             ("  bound by " + ", ".join(others)) if others else ""))
        if not rows:
            print("  (none: create one with node canvas-browser.mjs connection --connector <api> --name <prefix>-<connector> --apply)")
    return 0


def run(argv, transport=None):
    ap = argparse.ArgumentParser(prog="deploy-flows.py", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter, usage=argparse.SUPPRESS)
    ap.add_argument("command", nargs="?", choices=["deploy", "connections"], default="deploy")
    ap.add_argument("--manifest")
    ap.add_argument("--org")
    ap.add_argument("--env")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--activate", action="store_true")
    ap.add_argument("--only", action="append")
    ap.add_argument("--allow-shared-connection", action="store_true")
    ap.add_argument("--skip-lint", action="store_true")
    ap.add_argument("--token-cmd")
    ap.add_argument("--token-env", default="DATAVERSE_TOKEN")
    ap.add_argument("--pa-token-cmd")
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args(argv)
    if a.selftest:
        return selftest()
    if not a.manifest:
        ap.print_help()
        return 2
    try:
        m = load(a.manifest)
    except ManifestError as e:
        print("manifest error:\n  %s" % e)
        return 2
    org = a.org or m.get("org")
    if not org:
        print("pass --org or set \"org\" in the manifest")
        return 2
    try:
        token = "fixture" if transport else get_token(org, a.token_cmd, a.token_env, org)[0]
        dv = dataverse(org, token, read_only=not a.apply, transport=transport, sleep=(lambda s: None) if transport else None)
        if a.command == "connections":
            if not a.env:
                print("connections needs --env <environment id>")
                return 2
            pat = "fixture" if transport else get_token(RESOURCES["powerapps"], a.pa_token_cmd, "POWERAPPS_TOKEN")[0]
            pa = Client("https://api.powerapps.com/", pat, read_only=True, transport=transport)
            return cmd_connections(dv, pa, m, a.env)
        flows = [f for f in m["_flows"] if not a.only or f["name"] in a.only]
        if a.apply and a.skip_lint and transport is None:
            print("refused: --skip-lint is for the offline fixtures; a live run always lints (SKILL.md non-negotiable 8)")
            return 1
        if a.apply and not a.skip_lint and lint([f["path"] for f in flows]) != 0:
            print("lint did not pass (errors, or it could not read the flows): nothing was written")
            return 1
        bad = step_connrefs(dv, m, a.apply, a.allow_shared_connection)
        if bad and a.apply:
            print("refused: no flow was written")
            return 1
        ok = True
        ids = {}
        for f in flows:
            if f.get("calls"):
                cd, missing = resolve_children(dv, f["clientdata"], ids)
                if missing and a.apply:
                    print("REFUSED %r: child flow(s) %s not found in the environment or this run; deploy them first"
                          % (f["name"], ", ".join(missing)))
                    ok = False
                    continue
                if missing:
                    print("would resolve child flow(s) %s for %r once they are created (children deploy first)"
                          % (", ".join(missing), f["name"]))
                f = dict(f, clientdata=cd)
            wid, turned_off = step_flow(dv, m, f, a.apply)
            if wid:
                ids[f["name"]] = wid
            if a.activate and f.get("activate", True):
                if a.apply and wid:
                    ok &= activate(dv, wid, f["name"])
                elif not a.apply:
                    print("would turn on %r" % f["name"])
            elif turned_off:
                print("turning %r back on: it was on before the update" % f["name"])
                ok &= activate(dv, wid, f["name"])
        if not a.apply:
            print("plan only: nothing was written. Re-run with --apply%s." % (" --activate" if a.activate else ""))
        return 1 if (bad or not ok) else 0
    except PlanRefused as e:
        print("BUG: %s" % e)
        return 2
    except ApiError as e:
        print("cannot run: %s" % e)
        return 2


# --------------------------------------------------------------------------- selftest

def _raises(fn):
    try:
        fn()
    except ValueError:
        return True
    return False


def selftest():
    import io
    import tempfile
    failures = []

    def check(name, cond):
        print("  %s  %s" % ("ok  " if cond else "FAIL", name))
        if not cond:
            failures.append(name)

    def fake():
        st = {"refs": [{"connectionreferenceid": "r-other", "connectionreferencelogicalname": "zzz_sharedapprovals",
                        "connectionid": "conn-taken"}], "flows": [], "refuse": False}
        t = FakeTransport()

        def refs_get(u, b):
            rows = st["refs"]
            if "connectionreferencelogicalname eq '" in u:
                ln = u.split("connectionreferencelogicalname eq '")[1].split("'")[0]
                rows = [r for r in rows if r["connectionreferencelogicalname"] == ln]
            if "connectionid eq '" in u:
                cid = u.split("connectionid eq '")[1].split("'")[0]
                rows = [r for r in rows if r.get("connectionid") == cid]
            return {"value": rows}
        t.on("GET", "/connectionreferences", refs_get)

        def refs_post(u, b):
            st["refs"].append(dict(b, connectionreferenceid="r-%d" % len(st["refs"])))
            return 204, {}, None
        t.on("POST", "/connectionreferences", refs_post)
        t.on("PATCH", "/connectionreferences(", lambda u, b: (204, {}, None))

        def wf_get(u, b):
            if "workflows(" in u:
                wid = u.split("workflows(")[1].split(")")[0]
                return next(f for f in st["flows"] if f["workflowid"] == wid)
            name = u.split("name eq '")[1].split("'")[0]
            return {"value": [f for f in st["flows"] if f["name"] == name]}
        t.on("GET", "/workflows", wf_get)

        def wf_post(u, b):
            f = dict(b, workflowid="w-%d" % (len(st["flows"]) + 1))
            st["flows"].append(f)
            return 201, {}, f
        t.on("POST", "/workflows", wf_post)

        def wf_patch(u, b):
            wid = u.split("workflows(")[1].split(")")[0]
            f = next(x for x in st["flows"] if x["workflowid"] == wid)
            if b.get("statecode") == 1 and st["refuse"]:
                return 400, {}, {"error": {"message": "Flow client error: connection not authorized"}}
            f.update(b)
            return 204, {}, None
        t.on("PATCH", "/workflows(", wf_patch)
        t.on("GET", "api.powerapps.com", lambda u, b: {"value": [
            {"name": "conn-taken", "properties": {"displayName": "someone@example.com", "statuses": [{"status": "Connected"}]}},
            {"name": "conn-mine", "properties": {"displayName": "someone@example.com", "statuses": [{"status": "Connected"}]}}]})
        return t, st

    tmp = tempfile.mkdtemp(prefix="deploy-flows-selftest-")
    flow = {"properties": {"definition": {"triggers": {}, "actions": {}},
                           "connectionReferences": {"shared_approvals": {
                               "connection": {"connectionReferenceLogicalName": "app_sharedapprovals"},
                               "api": {"name": "shared_approvals"}}}}, "schemaVersion": "1.0.0.0"}
    with open(os.path.join(tmp, "f.json"), "w") as fh:
        json.dump(flow, fh)
    man = {"org": "https://example.crm.dynamics.com", "solution": "AppSolution", "prefix": "app",
           "connectionReferences": [{"logicalName": "app_sharedapprovals", "api": "shared_approvals",
                                     "connection": "conn-mine"}],
           "flows": [{"name": "APP Approval", "file": "f.json"}]}

    def write_man(mm):
        p = os.path.join(tmp, "flows.json")
        with open(p, "w") as fh:
            json.dump(mm, fh)
        return p

    def go(t, *args):
        buf, old = io.StringIO(), sys.stdout
        sys.stdout = buf
        try:
            rc = run(list(args) + ["--skip-lint"], transport=t)
        finally:
            sys.stdout = old
        return rc, buf.getvalue()

    try:
        t, st = fake()
        p = write_man(man)
        rc, out = go(t, "--manifest", p, "--activate")
        check("plan exits 0 and writes nothing", rc == 0 and t.writes() == [])
        check("plan names the connection reference and the flow", "would create connection reference app_sharedapprovals" in out
              and "would create flow 'APP Approval'" in out and "would turn on" in out)
        rc, out = go(t, "--manifest", p, "--apply", "--activate")
        check("apply creates, activates and reads back ON", rc == 0 and "state 'APP Approval' ON" in out)
        check("the flow is created with the solution header", any(
            c[0] == "POST" and "/workflows" in c[1] and h.get("MSCRM.SolutionUniqueName") == "AppSolution"
            for c, h in zip(t.calls, t.headers)))
        n = len(t.writes())
        rc, out = go(t, "--manifest", p, "--apply")
        check("re-run with the same definition writes nothing", rc == 0 and len(t.writes()) == n
              and "definition unchanged" in out)
        flow["properties"]["definition"]["actions"] = {"Compose": {"type": "Compose", "inputs": 1}}
        with open(os.path.join(tmp, "f.json"), "w") as fh:
            json.dump(flow, fh)
        rc, out = go(t, "--manifest", p, "--apply")
        on_off = [b for m_, u, b in t.calls if m_ == "PATCH" and "workflows(" in u]
        check("an active flow is turned off before its update", on_off[-3] == {"statecode": 0, "statuscode": 1}
              and "clientdata" in on_off[-2])
        check("and turned back on after it without --activate (an update leaves a flow Off)",
              on_off[-1] == {"statecode": 1, "statuscode": 2} and "back on" in out and "state 'APP Approval' ON" in out
              and st["flows"][0].get("statecode") == 1)
        st["refuse"] = True
        flow["properties"]["definition"]["actions"] = {"Compose": {"type": "Compose", "inputs": 2}}
        with open(os.path.join(tmp, "f.json"), "w") as fh:
            json.dump(flow, fh)
        rc, out = go(t, "--manifest", p, "--apply", "--activate")
        check("a refused activation exits 1 with the server's reason", rc == 1 and "connection not authorized" in out)

        t, st = fake()
        p = write_man(dict(man, connectionReferences=[dict(man["connectionReferences"][0], connection="conn-taken")]))
        rc, out = go(t, "--manifest", p, "--apply")
        check("a connection bound by another build is refused", rc == 1 and "zzz_sharedapprovals" in out)
        check("the refusal writes nothing", t.writes() == [])
        rc, out = go(t, "--manifest", p, "--apply", "--allow-shared-connection")
        check("--allow-shared-connection lets it through", rc == 0)

        t, _ = fake()
        p = write_man(dict(man, connectionReferences=[dict(man["connectionReferences"][0], logicalName="zzz_x")]))
        rc, out = go(t, "--manifest", p)
        check("an unprefixed connection reference is a manifest error", rc == 2 and "must start with app_" in out)
        check("so is a flow using an undeclared reference", "does not declare" in out)

        # Child flows: deployed before their callers, the flow:<name> reference replaced by the child's id.
        t, st = fake()
        parent = {"properties": {"definition": {"triggers": {}, "actions": {"Notify": {"type": "Workflow",
                  "inputs": {"host": {"workflowReferenceName": "flow:APP Notify"}}}}}, "connectionReferences": {}}}
        child = {"properties": {"definition": {"triggers": {}, "actions": {}}, "connectionReferences": {}}}
        for nm, body in (("parent.json", parent), ("child.json", child)):
            with open(os.path.join(tmp, nm), "w") as fh:
                json.dump(body, fh)
        pc = dict(man, flows=[{"name": "APP Order Submitted", "file": "parent.json"}, {"name": "APP Notify", "file": "child.json"}])
        p = write_man(pc)
        rc, out = go(t, "--manifest", p, "--apply")
        made = [f["name"] for f in st["flows"]]
        check("a child flow is created before the flow that calls it", rc == 0 and made == ["APP Notify", "APP Order Submitted"])
        pdata = json.loads(st["flows"][1]["clientdata"]) if len(st["flows"]) > 1 else {}
        check("the parent's flow:<name> reference is replaced by the child's workflow id",
              child_refs(pdata.get("properties", {}).get("definition")) == [st["flows"][0]["workflowid"]])
        rc, out = go(t, "--manifest", p, "--apply")
        check("re-run with resolved children reads unchanged", rc == 0 and out.count("definition unchanged") == 2)
        parent["properties"]["definition"]["actions"]["Notify"]["inputs"]["host"]["workflowReferenceName"] = ""
        with open(os.path.join(tmp, "parent.json"), "w") as fh:
            json.dump(parent, fh)
        rc, out = go(t, "--manifest", p)
        check("an empty child reference is refused (Expected non-empty Guid)", rc == 2 and "non-empty Guid" in out)
        check("calls in a cycle are refused", _raises(lambda: order_flows([{"name": "a", "calls": ["b"]}, {"name": "b", "calls": ["a"]}])))

        t, _ = fake()
        p = write_man(man)
        rc, out = go(t, "--manifest", p, "connections", "--env", "env-1")
        check("connections lists them and marks the one bound elsewhere",
              rc == 0 and "conn-mine" in out and "bound by zzz_sharedapprovals" in out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print()
    print("selftest: %s" % ("PASSED" if not failures else "FAILED %d: %s" % (len(failures), ", ".join(failures))))
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(run(sys.argv[1:]))
