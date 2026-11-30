/*
 * Every column the app asks Dataverse for exists, in the form the Web API accepts. The generated models list a
 * lookup both as `app_x` and `_app_x_value`, and TypeScript accepts any string in `select`, so selecting a lookup
 * by its plain name compiles and then fails at run time ("Could not find a property named 'app_x'"). This reads
 * each getAll call's select and orderBy from the source and checks them against the pa-generated schema files.
 * Copy to src/data/selects.test.ts in a code app made with `pa`; it needs no edits.
 */
import { test, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const schemaDir = path.join(root, '.power/schemas/dataverse');
type Attr = { type: string };
const bySet = new Map<string, Map<string, Attr>>();
for (const f of fs.readdirSync(schemaDir)) {
  const j = JSON.parse(fs.readFileSync(path.join(schemaDir, f), 'utf8'));
  const items = j.schema.items;
  const props = new Map<string, Attr>();
  for (const [k, v] of Object.entries<Record<string, string>>(items.properties)) if (v['x-ms-dataverse-attribute']) props.set(k, { type: v['x-ms-dataverse-type'] });
  bySet.set(String(items['x-ms-dataverse-entityset']).toLowerCase(), props);
}
const LOOKUP = new Set(['LookupType', 'OwnerType', 'CustomerType']);

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'generated' ? [] : sources(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });
}
const calls: { file: string; set: string; fields: string[] }[] = [];
for (const file of sources(path.join(root, 'src'))) {
  const s = fs.readFileSync(file, 'utf8');
  for (const m of s.matchAll(/(\w+)Service\.getAll\s*,\s*\{([\s\S]{0,1600}?)\}\s*\)/g)) {
    const body = m[2], fields: string[] = [];
    for (const key of ['select', 'orderBy']) {
      const k = new RegExp(key + String.raw`:\s*\[([^\]]*)\]`).exec(body);
      if (k) for (const q of k[1].matchAll(/'([^']+)'/g)) fields.push(q[1].split(' ')[0]);
    }
    calls.push({ file: path.relative(root, file), set: m[1].toLowerCase(), fields });
  }
}

test('the scan found the app\'s reads', () => expect(calls.length).toBeGreaterThan(0));
test('every selected and ordered column exists in the form the Web API accepts', () => {
  const bad: string[] = [];
  for (const c of calls) {
    const props = bySet.get(c.set);
    if (!props) { bad.push(`${c.file}: no schema for entity set ${c.set} (add the data source with pa)`); continue; }
    for (const f of c.fields) {
      const lk = /^_(.+)_value$/.exec(f);
      if (lk) { if (!LOOKUP.has(props.get(lk[1])?.type ?? '')) bad.push(`${c.file}: ${c.set}.${f} - ${lk[1]} is not a lookup`); continue; }
      const a = props.get(f);
      if (!a) bad.push(`${c.file}: ${c.set}.${f} does not exist`);
      else if (LOOKUP.has(a.type)) bad.push(`${c.file}: ${c.set}.${f} is a lookup - select _${f}_value`);
      else if (a.type === 'VirtualType') bad.push(`${c.file}: ${c.set}.${f} is a virtual column (a label); read the value and map it`);
    }
  }
  expect(bad).toEqual([]);
});
