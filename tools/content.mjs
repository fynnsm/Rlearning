// Prueft alle Aufgaben mit echtem R (webR in Node) und schreibt die
// R-Ausgaben der "Output lesen"-Aufgaben in die JSON-Dateien.
//
//   npm run content          Ausgaben neu erzeugen und speichern
//   npm test                 nur pruefen, nichts schreiben (fuer CI)

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { WebR } from 'webr';

const checkOnly = process.argv.includes('--check');
const root = new URL('../', import.meta.url);
const webR = new WebR();
await webR.init();
await webR.evalRVoid(readFileSync(new URL('js/prelude.R', root), 'utf8'));

const rStr = (s) => JSON.stringify(String(s));
let failures = 0;
const fail = (id, msg) => { failures++; console.error(`FEHLER ${id}: ${msg}`); };

async function capture(code) {
  const sh = await new webR.Shelter();
  try {
    const res = await sh.captureR(`.rl_run(${rStr(code)})`, { captureStreams: true, captureConditions: false });
    return res.output.filter((o) => o.type === 'stdout' || o.type === 'stderr').map((o) => o.data).join('\n');
  } finally { sh.purge(); }
}

async function check(user, solution, expr = '.res') {
  const sh = await new webR.Shelter();
  try {
    const js = await (await sh.evalR(`.rl_check(${rStr(user)}, ${rStr(solution)}, ${rStr(expr)})`)).toJs();
    const get = (n) => js.values[js.names.indexOf(n)].values[0];
    return { ok: get('ok'), msg: get('msg') };
  } finally { sh.purge(); }
}

const dir = new URL('content/blocks/', root);
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const path = new URL(file, dir);
  const block = JSON.parse(readFileSync(path, 'utf8'));
  const ids = new Set();
  for (const ex of block.exercises || []) {
    if (ids.has(ex.id)) fail(ex.id, 'doppelte id');
    ids.add(ex.id);
    if (ex.type === 'code') {
      const r = await check(ex.solution, ex.solution, ex.check);
      if (!r.ok) fail(ex.id, 'Musterloesung besteht die Pruefung nicht: ' + r.msg);
      const wrong = await check('42', ex.solution, ex.check);
      if (wrong.ok) fail(ex.id, 'falsche Antwort wird akzeptiert');
      const out = await capture(ex.solution);
      if (/^Fehler/m.test(out)) fail(ex.id, 'Musterloesung wirft Fehler: ' + out);
    } else if (ex.type === 'output') {
      const out = await capture(ex.code);
      if (/^Fehler/m.test(out)) fail(ex.id, 'Code wirft Fehler: ' + out);
      if (ex.output !== out) {
        if (checkOnly) fail(ex.id, 'gespeicherte Ausgabe veraltet, bitte "npm run content" laufen lassen');
        ex.output = out;
      }
    } else if (ex.type === 'mc' || ex.type === 'numeric') {
      if (ex.type === 'mc' && !(ex.answer >= 0 && ex.answer < ex.options.length)) fail(ex.id, 'answer ausserhalb der Optionen');
    } else {
      fail(ex.id, 'unbekannter Typ ' + ex.type);
    }
  }
  for (const t of block.theory || []) {
    if (t.code) {
      const out = await capture(t.code);
      if (/^Fehler/m.test(out)) fail(t.title, 'Beispielcode wirft Fehler: ' + out);
    }
  }
  if (!checkOnly) writeFileSync(path, JSON.stringify(block, null, 2) + '\n');
  console.log(`${file}: ${block.exercises?.length ?? 0} Aufgaben geprueft`);
}

console.log(failures ? `${failures} Fehler` : 'Alles in Ordnung');
process.exit(failures ? 1 : 0);
