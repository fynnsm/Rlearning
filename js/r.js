// Verbindung zu webR (R als WebAssembly im Browser).
// webR wird erst geladen, wenn zum ersten Mal Code ausgefuehrt wird.

const WEBR_URL = 'https://webr.r-wasm.org/v0.6.1/webr.mjs';

let webR = null;
let readyPromise = null;
const listeners = new Set();
let status = 'idle'; // idle | loading | ready | error

function setStatus(s, detail) {
  status = s;
  listeners.forEach((fn) => fn(s, detail));
}

export function onStatus(fn) {
  listeners.add(fn);
  fn(status);
  return () => listeners.delete(fn);
}

export function initR() {
  if (readyPromise) return readyPromise;
  setStatus('loading');
  readyPromise = (async () => {
    const { WebR } = await import(WEBR_URL);
    webR = new WebR();
    await webR.init();
    const prelude = await fetch(new URL('./prelude.R', import.meta.url)).then((r) => r.text());
    await webR.evalRVoid(prelude);
    setStatus('ready');
    return webR;
  })().catch((e) => {
    setStatus('error', e.message);
    readyPromise = null;
    throw e;
  });
  return readyPromise;
}

// Fuehrt Code aus und liefert { lines: [{type, text}], images: [ImageBitmap] }.
export async function runR(code) {
  await initR();
  const shelter = await new webR.Shelter();
  try {
    const res = await shelter.captureR(`.rl_run(${rString(code)})`, {
      captureStreams: true,
      captureConditions: false,
      captureGraphics: { width: 560, height: 380 },
    });
    const lines = res.output
      .filter((o) => o.type === 'stdout' || o.type === 'stderr')
      .map((o) => ({ type: /^(Fehler|Error)/.test(o.data) ? 'error' : o.type, text: o.data }));
    return { lines, images: res.images || [] };
  } catch (e) {
    return { lines: [{ type: 'error', text: 'Fehler: ' + cleanError(e.message) }], images: [] };
  } finally {
    shelter.purge();
  }
}

// Prueft eine Code-Aufgabe. Liefert { ok, msg }.
export async function checkR(userCode, solution, expr = '.res') {
  await initR();
  const call = `.rl_check(${rString(userCode)}, ${rString(solution)}, ${rString(expr)})`;
  const shelter = await new webR.Shelter();
  try {
    const res = await shelter.evalR(call);
    const js = await res.toJs();
    const get = (n) => js.values[js.names.indexOf(n)].values[0];
    return { ok: get('ok'), msg: get('msg') };
  } catch (e) {
    return { ok: false, msg: 'Fehler: ' + cleanError(e.message) };
  } finally {
    shelter.purge();
  }
}

function rString(s) {
  return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
}

function cleanError(msg) {
  return String(msg).replace(/^Error in [^:]*:\s*/, '').trim();
}
