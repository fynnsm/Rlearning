// Lernfortschritt im Browser (localStorage) mit einfacher Wiederholung
// nach dem Leitner-Prinzip: Jede richtige Antwort schiebt eine Aufgabe
// eine Box weiter (laengere Pause), jede falsche zurueck in Box 0.

const KEY = 'rlearning.progress.v1';
const DAY = 24 * 60 * 60 * 1000;
const PAUSE = [0, 1 * DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY];

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { items: {} };
  } catch {
    return { items: {} };
  }
}

let state = load();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* privater Modus: Fortschritt nur fuer diese Sitzung */
  }
}

export function record(id, correct) {
  const now = Date.now();
  const it = state.items[id] || { box: 0, tries: 0, right: 0, solved: false };
  it.tries++;
  if (correct) {
    it.right++;
    it.solved = true;
    it.box = Math.min(it.box + 1, PAUSE.length - 1);
  } else {
    it.box = 0;
  }
  it.last = now;
  it.due = now + PAUSE[it.box];
  state.items[id] = it;
  save();
  return it;
}

export function get(id) {
  return state.items[id];
}

export function isSolved(id) {
  return !!state.items[id]?.solved;
}

// Aufgaben, die wiederholt werden sollten: falsch beantwortet oder Pause abgelaufen.
export function dueIds(allIds) {
  const now = Date.now();
  return allIds.filter((id) => {
    const it = state.items[id];
    return it && (it.box === 0 || it.due <= now);
  });
}

// Ganzen Fortschritt loeschen (alle Bloecke, Trainer und Wiederholungen).
export function reset() {
  state = { items: {} };
  save();
}

// Fortschritt nur fuer bestimmte Aufgaben loeschen, z.B. einen Block.
// Gibt zurueck, wie viele Eintraege entfernt wurden.
export function resetIds(ids) {
  let n = 0;
  for (const id of ids) {
    if (id in state.items) {
      delete state.items[id];
      n++;
    }
  }
  if (n) save();
  return n;
}

// Anzahl Aufgaben mit gespeichertem Fortschritt (optional nur aus ids).
export function countStored(ids) {
  return ids ? ids.filter((id) => id in state.items).length : Object.keys(state.items).length;
}
