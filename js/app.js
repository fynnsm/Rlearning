import { md, inline, esc } from './md.js';
import { initR, runR, checkR, onStatus } from './r.js';
import * as progress from './progress.js';

const app = document.getElementById('app');
const cache = new Map();

async function loadJSON(path) {
  if (!cache.has(path)) cache.set(path, fetch(path, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(path)))));
  return cache.get(path);
}

const loadBlocks = () => loadJSON('content/blocks.json');
const loadBlock = (id) => loadJSON(`content/blocks/block${id}.json`);

async function loadAllExercises() {
  const blocks = (await loadBlocks()).filter((b) => b.ready);
  const all = [];
  for (const b of blocks) {
    const data = await loadBlock(b.id);
    data.exercises.forEach((ex) => all.push({ ...ex, block: b.id }));
  }
  return all;
}

const TYPE_LABEL = { code: 'Code', output: 'Output lesen', mc: 'Interpretation', numeric: 'Rechnen' };

// ---------- Hilfsfunktionen ----------

function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function shuffle(a) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

// ---------- R-Status in der Kopfzeile ----------

const statusEl = document.getElementById('r-status');
onStatus((s, detail) => {
  const text = {
    idle: 'R startet beim ersten Ausführen',
    loading: 'R wird geladen …',
    ready: 'R bereit',
    error: 'R konnte nicht laden',
  }[s];
  statusEl.textContent = text;
  statusEl.dataset.state = s;
  statusEl.title = detail || '';
});

// ---------- Code-Editor mit Ausgabe ----------

function editor({ code = '', rows, runLabel = 'Ausführen', extraButtons = [] } = {}) {
  const lineCount = Math.max(2, code.split('\n').length + 1);
  const el = h(`
    <div class="editor">
      <textarea spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="# Dein R-Code" aria-label="R-Code" rows="${rows || Math.min(lineCount, 14)}"></textarea>
      <div class="editor-bar">
        <button class="btn primary run">${runLabel}</button>
        <span class="kbd-hint">Strg + Enter</span>
      </div>
      <div class="output" hidden></div>
    </div>`);
  const ta = el.querySelector('textarea');
  ta.value = code;
  const bar = el.querySelector('.editor-bar');
  extraButtons.forEach((b) => bar.insertBefore(b, bar.querySelector('.kbd-hint')));
  const out = el.querySelector('.output');

  async function run() {
    out.hidden = false;
    out.innerHTML = '<div class="muted">Läuft …</div>';
    const res = await runR(ta.value);
    show(res);
  }

  function show({ lines, images }) {
    out.innerHTML = '';
    if (!lines.length && !images.length) out.innerHTML = '<div class="muted">(keine Ausgabe)</div>';
    if (lines.length) {
      const pre = document.createElement('pre');
      lines.forEach((l) => {
        const span = document.createElement('span');
        span.className = l.type;
        span.textContent = l.text + '\n';
        pre.appendChild(span);
      });
      out.appendChild(pre);
    }
    images.forEach((img) => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      c.getContext('2d').drawImage(img, 0, 0);
      out.appendChild(c);
    });
  }

  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      run();
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: t } = ta;
      ta.setRangeText('  ', s, t, 'end');
    }
  });
  el.querySelector('.run').addEventListener('click', run);
  // R im Hintergrund vorladen, sobald jemand in einen Editor klickt
  ta.addEventListener('focus', () => initR().catch(() => {}), { once: true });

  return { el, ta, out, run, show };
}

// ---------- Aufgaben ----------

function feedback(el, ok, html) {
  const fb = el.querySelector('.feedback');
  fb.hidden = false;
  fb.className = 'feedback ' + (ok ? 'ok' : 'bad');
  fb.innerHTML = html;
}

function exerciseCard(ex, { onDone, showBlock = false } = {}) {
  const solved = progress.isSolved(ex.id);
  const card = h(`
    <article class="card exercise" id="${ex.id}">
      <header>
        <span class="tag tag-${ex.type}">${TYPE_LABEL[ex.type]}</span>
        <h3>${inline(ex.title)}</h3>
        ${showBlock && ex.block != null ? `<a class="block-pill" data-block="${ex.block}" href="#/block/${ex.block}">Block ${ex.block}</a>` : ''}
        <span class="solved" ${solved ? '' : 'hidden'} title="schon gelöst">✓</span>
      </header>
      <div class="prompt">${md(ex.prompt)}</div>
      <div class="body"></div>
      <div class="feedback" hidden></div>
    </article>`);
  const body = card.querySelector('.body');
  const done = (ok) => {
    progress.record(ex.id, ok);
    if (ok) card.querySelector('.solved').hidden = false;
    onDone?.(ok);
  };

  if (ex.type === 'code') {
    const checkBtn = h('<button class="btn">Prüfen</button>');
    const hintBtn = h('<button class="btn ghost">Tipp</button>');
    const solBtn = h('<button class="btn ghost">Lösung</button>');
    const ed = editor({ code: ex.starter || '', rows: Math.max(3, (ex.starter || '').split('\n').length + 1), extraButtons: [checkBtn, hintBtn, solBtn] });
    body.appendChild(ed.el);
    const check = async () => {
      checkBtn.disabled = true;
      feedback(card, true, '<span class="muted">Wird geprüft …</span>');
      const [, res] = await Promise.all([ed.run(), checkR(ed.ta.value, ex.solution, ex.check || '.res')]);
      checkBtn.disabled = false;
      feedback(card, res.ok, res.ok ? '<strong>Richtig!</strong>' : `<pre>${esc(res.msg)}</pre>`);
      done(res.ok);
    };
    checkBtn.addEventListener('click', check);
    hintBtn.addEventListener('click', () => feedback(card, true, `💡 ${inline(ex.hint || 'Kein Tipp vorhanden.')}`));
    solBtn.addEventListener('click', () => {
      feedback(card, true, `Musterlösung:<pre class="code">${esc(ex.solution)}</pre>`);
      const copy = h('<button class="btn ghost small">In den Editor übernehmen</button>');
      copy.addEventListener('click', () => (ed.ta.value = ex.solution));
      card.querySelector('.feedback').appendChild(copy);
    });
  }

  if (ex.type === 'output') {
    body.appendChild(h(`<div class="r-output"><pre class="r-call">${esc(ex.code).split('\n').map((l, i) => `${i ? '+' : '&gt;'} ${l}`).join('\n')}</pre><pre>${esc(ex.output || '')}</pre></div>`));
  }

  if (ex.type === 'mc' || ex.type === 'output') {
    const list = h('<div class="options"></div>');
    ex.options.forEach((opt, i) => {
      const b = h(`<button class="option">${inline(opt)}</button>`);
      b.addEventListener('click', () => {
        const ok = i === ex.answer;
        list.querySelectorAll('.option').forEach((o, j) => {
          o.disabled = true;
          if (j === ex.answer) o.classList.add('right');
          else if (j === i) o.classList.add('wrong');
        });
        feedback(card, ok, `<strong>${ok ? 'Richtig!' : 'Leider falsch.'}</strong> ${inline(ex.explanation || '')}`);
        done(ok);
        const again = h('<button class="btn ghost small">Nochmals</button>');
        again.addEventListener('click', () => card.replaceWith(exerciseCard(ex, { onDone, showBlock })));
        card.querySelector('.feedback').appendChild(again);
      });
      list.appendChild(b);
    });
    body.appendChild(list);
  }

  if (ex.type === 'numeric') {
    const form = h('<form class="numeric"><input type="text" inputmode="decimal" placeholder="Antwort" aria-label="Antwort"><button class="btn primary">Prüfen</button></form>');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = parseFloat(form.querySelector('input').value.replace(',', '.').replace(/['’]/g, ''));
      const ok = Number.isFinite(v) && Math.abs(v - ex.answer) <= (ex.tolerance ?? 0);
      feedback(card, ok, `<strong>${ok ? 'Richtig!' : 'Leider falsch.'}</strong> ${inline(ex.explanation || '')}`);
      done(ok);
    });
    body.appendChild(form);
  }

  return card;
}

// ---------- Seiten ----------

async function pageHome() {
  const blocks = await loadBlocks();
  const all = await loadAllExercises();
  const due = progress.dueIds(all.map((e) => e.id)).length;
  const ready = blocks.filter((b) => b.ready);
  const solvedAll = all.filter((e) => progress.isSolved(e.id)).length;
  const pctAll = all.length ? Math.round((solvedAll / all.length) * 100) : 0;
  const el = h(`
    <section>
      <div class="hero">
        <div class="hero-text">
          <h1>R lernen für Data Analytics</h1>
          <p>Theorie, Beispiele und Übungen zu allen sieben Blöcken des Kurses, mit einem Einstieg in die R-Grundlagen. Der R-Code läuft direkt hier im Browser, ohne Installation.</p>
          <div class="hero-actions">
            ${due ? `<a class="btn primary" href="#/wiederholen">${due} Aufgabe${due > 1 ? 'n' : ''} wiederholen</a>` : ''}
            <a class="btn ${due ? 'glass' : 'primary'}" href="#/welcher-test">Welcher Test passt?</a>
          </div>
        </div>
        <div class="hero-ring" aria-label="${solvedAll} von ${all.length} Aufgaben gelöst">
          ${ringSvg(pctAll, 'ring-lg')}
          <div class="hero-ring-label"><strong>${pctAll}%</strong><span>${solvedAll} von ${all.length} gelöst</span></div>
        </div>
      </div>
      <h2 class="section-title">Blöcke <span class="muted">${ready.length < blocks.length ? `${ready.length} von ${blocks.length} verfügbar` : `${all.length} Aufgaben`}</span></h2>
      <div class="grid blocks"></div>
    </section>`);
  const grid = el.querySelector('.blocks');
  const today = new Date().toISOString().slice(0, 10);
  const nextId = blocks.filter((b) => b.date && b.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0]?.id;
  for (const b of blocks) {
    const exs = all.filter((e) => e.block === b.id);
    const solved = exs.filter((e) => progress.isSolved(e.id)).length;
    const pct = exs.length ? Math.round((solved / exs.length) * 100) : 0;
    const date = b.date ? new Date(b.date).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }) : b.label || '';
    const card = h(`
      <a class="card block-card ${b.ready ? '' : 'soon'}" data-block="${b.id}" ${b.ready ? `href="#/block/${b.id}"` : 'aria-disabled="true"'}>
        <div class="block-head">
          <span class="block-icon" aria-hidden="true">${b.id}</span>
          <div class="ring-wrap" aria-hidden="true">
            ${ringSvg(b.ready ? pct : 0)}
            <span class="pct">${b.ready ? pct + '%' : ''}</span>
          </div>
        </div>
        <div class="block-num">Block ${b.id} · ${date}${b.id === nextId ? ' <span class="badge">Nächster Kurstag</span>' : ''}</div>
        <h2>${esc(b.title)}</h2>
        <ul>${b.topics.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="status">${b.ready
          ? `<strong>${solved} von ${exs.length}</strong> Aufgaben gelöst`
          : 'Inhalte folgen'}</div>
      </a>`);
    grid.appendChild(card);
  }
  return el;
}

function ringSvg(pct, cls = '') {
  return `<svg class="ring ${cls} ${pct ? '' : 'empty'}" viewBox="0 0 52 52" style="--off:${100 - pct}">
    <circle class="track" cx="26" cy="26" r="20" pathLength="100"/><circle class="value" cx="26" cy="26" r="20" pathLength="100"/>
  </svg>`;
}

async function pageBlock(id, tab = 'theorie') {
  const meta = (await loadBlocks()).find((b) => b.id === Number(id));
  if (!meta?.ready) return h('<section><p>Dieser Block ist noch nicht verfügbar. <a href="#/">Zurück zur Übersicht</a></p></section>');
  const b = await loadBlock(id);
  const el = h(`
    <section data-block="${b.id}">
      <a href="#/" class="back">‹ Übersicht</a>
      <div class="block-title">
        <span class="block-icon big" aria-hidden="true">${b.id}</span>
        <div><div class="page-kicker">Block ${b.id}</div><h1>${esc(b.title)}</h1></div>
      </div>
      <div class="intro">${md(b.intro)}</div>
      <nav class="tabs">
        <a href="#/block/${b.id}/theorie" class="${tab === 'theorie' ? 'active' : ''}">Theorie</a>
        <a href="#/block/${b.id}/uebungen" class="${tab === 'uebungen' ? 'active' : ''}">Übungen (${b.exercises.length})</a>
      </nav>
      <div class="tab-body"></div>
    </section>`);
  const body = el.querySelector('.tab-body');

  const blocks = await loadBlocks();
  const idx = blocks.findIndex((x) => x.id === b.id);
  const prev = blocks.slice(0, idx).reverse().find((x) => x.ready);
  const next = blocks.slice(idx + 1).find((x) => x.ready);

  if (tab === 'theorie') {
    // Inhaltsverzeichnis (Desktop: seitlich, mobil: oben)
    const toc = h(`<nav class="toc" aria-label="Inhalt"><div class="toc-title">Inhalt</div><ol>${b.theory
      .map((t, i) => `<li><button type="button" data-i="${i}">${esc(t.title.replace(/^\d+\.\s*/, ''))}</button></li>`)
      .join('')}</ol></nav>`);
    body.classList.add('with-toc');
    body.appendChild(toc);
    const col = h('<div class="theory-col"></div>');
    body.appendChild(col);
    col.appendChild(h(`<div class="card goals"><h3>Nach diesem Block kannst du …</h3><ul>${b.goals.map((g) => `<li>${inline(g)}</li>`).join('')}</ul></div>`));
    const cards = b.theory.map((t, i) => {
      const card = h(`<article class="card theory" data-i="${i}"><h2>${esc(t.title)}</h2>${md(t.body)}</article>`);
      if (t.code) {
        card.appendChild(h('<div class="try">Probier es aus:</div>'));
        card.appendChild(editor({ code: t.code }).el);
      }
      col.appendChild(card);
      return card;
    });
    col.appendChild(h(`<div class="next-step"><a class="btn primary" href="#/block/${b.id}/uebungen">Weiter zu den Übungen</a></div>`));
    toc.addEventListener('click', (e) => {
      const i = e.target.closest('button')?.dataset.i;
      if (i != null) cards[i].scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
    // aktiven Abschnitt im Inhaltsverzeichnis markieren
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) toc.querySelectorAll('button').forEach((bt) => bt.classList.toggle('active', bt.dataset.i === en.target.dataset.i));
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    cards.forEach((c) => spy.observe(c));
  } else {
    const types = ['alle', ...new Set(b.exercises.map((e) => e.type))];
    const filter = h(`<div class="filter">${types.map((t) => `<button data-t="${t}" class="${t === 'alle' ? 'active' : ''}">${t === 'alle' ? 'Alle' : TYPE_LABEL[t]}</button>`).join('')}</div>`);
    const list = h('<div class="exercises"></div>');
    const solvedCount = () => b.exercises.filter((e) => progress.isSolved(e.id)).length;
    const summary = h('<div class="ex-summary"><div class="bar"><div></div></div><span class="small muted"></span></div>');
    const updateSummary = () => {
      const n = solvedCount();
      summary.querySelector('.bar div').style.width = `${(n / b.exercises.length) * 100}%`;
      summary.querySelector('span').textContent = `${n} von ${b.exercises.length} gelöst`;
    };
    updateSummary();
    b.exercises.forEach((ex) => list.appendChild(exerciseCard(ex, { onDone: updateSummary })));
    filter.addEventListener('click', (e) => {
      const t = e.target.dataset.t;
      if (!t) return;
      filter.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === e.target));
      list.querySelectorAll('.exercise').forEach((c) => {
        const ex = b.exercises.find((x) => x.id === c.id);
        c.hidden = t !== 'alle' && ex.type !== t;
      });
    });
    body.append(summary, filter, list);
  }
  el.appendChild(h(`<nav class="pager">${prev ? `<a class="pager-link prev" href="#/block/${prev.id}" data-block="${prev.id}"><span class="small muted">Vorheriger Block</span><span>${prev.id}. ${esc(prev.title)}</span></a>` : '<span></span>'}${next ? `<a class="pager-link next" href="#/block/${next.id}" data-block="${next.id}"><span class="small muted">Nächster Block</span><span>${next.id}. ${esc(next.title)}</span></a>` : ''}</nav>`));
  return el;
}

async function pageReview() {
  const all = await loadAllExercises();
  const due = shuffle(all.filter((e) => progress.dueIds([e.id]).length));
  const el = h(`
    <section>
      <h1>Wiederholen</h1>
      <p class="page-intro">Hier landen Aufgaben, die du falsch gelöst hast, und solche, die du länger nicht mehr gesehen hast. Je öfter du eine Aufgabe richtig löst, desto später kommt sie wieder.</p>
      <div class="exercises"></div>
    </section>`);
  const list = el.querySelector('.exercises');
  if (!due.length) {
    const fresh = shuffle(all.filter((e) => !progress.get(e.id))).slice(0, 5);
    list.appendChild(h(`<div class="card"><strong>Nichts fällig.</strong> ${fresh.length ? 'Hier sind ein paar Aufgaben, die du noch nicht gemacht hast:' : 'Du hast alle Aufgaben gemacht.'}</div>`));
    fresh.forEach((ex) => list.appendChild(exerciseCard(ex, { showBlock: true })));
  } else {
    due.forEach((ex) => list.appendChild(exerciseCard(ex, { showBlock: true })));
  }
  return el;
}

async function pageWhichTest() {
  const data = await loadJSON('content/welcher-test.json');
  const el = h(`
    <section>
      <h1>Welcher Test passt?</h1>
      <p class="page-intro">Lies die Situation und wähle den passenden Test. Hilfreiche Fragen: Ist die Zielgrösse ein Anteil, ein Mittelwert oder eine Kategorie? Wie viele Gruppen gibt es? Sind die Messungen gepaart?</p>
      <div class="card trainer"></div>
      <div class="small muted score"></div>
    </section>`);
  const box = el.querySelector('.trainer');
  const scoreEl = el.querySelector('.score');
  let queue = shuffle(data.scenarios);
  let right = 0, total = 0;

  function next() {
    if (!queue.length) queue = shuffle(data.scenarios);
    const sc = queue.pop();
    box.innerHTML = `<p class="scenario">${inline(sc.text)}</p><div class="options grid2"></div><div class="feedback" hidden></div>`;
    const opts = box.querySelector('.options');
    data.options.forEach((o) => {
      const b = h(`<button class="option">${esc(o.label)}</button>`);
      b.addEventListener('click', () => {
        const ok = o.id === sc.answer;
        total++; if (ok) right++;
        progress.record(sc.id, ok);
        opts.querySelectorAll('.option').forEach((x, j) => {
          x.disabled = true;
          if (data.options[j].id === sc.answer) x.classList.add('right');
          else if (x === b) x.classList.add('wrong');
        });
        const correct = data.options.find((x) => x.id === sc.answer);
        const fb = box.querySelector('.feedback');
        fb.hidden = false;
        fb.className = 'feedback ' + (ok ? 'ok' : 'bad');
        fb.innerHTML = `<strong>${ok ? 'Richtig!' : `Leider falsch, gesucht war: ${esc(correct.label)}.`}</strong> ${inline(sc.explanation)}<div class="r-hint">In R: <code>${esc(correct.r)}</code></div>`;
        const nb = h('<button class="btn primary">Nächste Situation</button>');
        nb.addEventListener('click', next);
        fb.appendChild(nb);
        scoreEl.textContent = `${right} von ${total} richtig in dieser Runde`;
      });
      opts.appendChild(b);
    });
  }
  next();
  return el;
}

async function pageCheatsheet() {
  const sheet = await loadJSON('content/spickzettel.json');
  const el = h(`
    <section>
      <h1>Spickzettel</h1>
      <p class="page-intro">Die wichtigsten R-Funktionen pro Block. Tipp für die Open-Book-Prüfung: Seite ausdrucken oder als PDF speichern.</p>
      <input type="search" class="search" placeholder="Suchen, z.B. t.test oder Quantil" aria-label="Spickzettel durchsuchen">
      <div class="sheet"></div>
    </section>`);
  const wrap = el.querySelector('.sheet');
  sheet.forEach((g) => {
    wrap.appendChild(h(`
      <div class="card sheet-group" ${g.block != null ? `data-block="${g.block}"` : ''}>
        <h2>${g.block != null ? `<span class="block-icon small" aria-hidden="true">${g.block}</span>` : ''}<span>${g.block != null ? `Block ${g.block}: ` : ''}${esc(g.title)}</span></h2>
        <table>${g.items.map(([code, desc]) => `<tr><td><code>${esc(code)}</code></td><td>${esc(desc)}</td></tr>`).join('')}</table>
      </div>`));
  });
  el.querySelector('.search').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    wrap.querySelectorAll('.sheet-group').forEach((g) => {
      let any = false;
      g.querySelectorAll('tr').forEach((tr) => {
        const hit = tr.textContent.toLowerCase().includes(q);
        tr.hidden = !hit;
        any ||= hit;
      });
      g.hidden = !any;
    });
  });
  return el;
}

async function pageConsole() {
  const el = h(`
    <section>
      <h1>R-Konsole</h1>
      <p class="page-intro">Freies Ausprobieren. Variablen bleiben erhalten, bis du die Seite neu lädst. Hinweis: DescTools läuft im Browser nicht. <code>MeanCI</code>, <code>BinomCI</code>, <code>BinomCIn</code>, <code>CramerV</code> und <code>Freq</code> sind als einfache Nachbauten vorhanden.</p>
    </section>`);
  el.appendChild(editor({ code: '# Dein Code\nx <- rbinom(100, size = 10, prob = 0.3)\ntable(x)\nhist(x, breaks = -0.5:10.5, col = "steelblue")', rows: 12 }).el);
  return el;
}

// ---------- Bestätigungsdialog ----------

function confirmDialog({ title, text, confirmLabel }) {
  return new Promise((resolve) => {
    const dlg = h(`
      <dialog class="alert" aria-labelledby="alert-title">
        <h2 id="alert-title">${esc(title)}</h2>
        <p>${esc(text)}</p>
        <div class="alert-actions">
          <button class="btn" value="cancel">Abbrechen</button>
          <button class="btn destructive filled" value="ok">${esc(confirmLabel)}</button>
        </div>
      </dialog>`);
    let ok = false;
    dlg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      ok = b.value === 'ok';
      dlg.close();
    }));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { dlg.remove(); resolve(ok); });
    document.body.appendChild(dlg);
    dlg.showModal();
    dlg.querySelector('button[value="cancel"]').focus();
  });
}

let settingsNotice = '';

async function pageSettings() {
  const blocks = (await loadBlocks()).filter((b) => b.ready);
  const trainer = await loadJSON('content/welcher-test.json');
  const groups = [];
  for (const b of blocks) {
    const ids = (await loadBlock(b.id)).exercises.map((e) => e.id);
    groups.push({ key: `block-${b.id}`, block: b.id, icon: b.id, title: `Block ${b.id}: ${b.title}`, name: `Block ${b.id}`, ids, unit: 'Aufgaben' });
  }
  groups.push({ key: 'trainer', icon: '?', title: 'Welcher Test passt?', name: 'den Trainer «Welcher Test passt?»', ids: trainer.scenarios.map((s) => s.id), unit: 'Situationen' });
  const total = progress.countStored();
  const notice = settingsNotice;
  settingsNotice = '';

  const el = h(`
    <section class="settings">
      <h1>Einstellungen</h1>
      ${notice ? `<div class="notice" role="status">${esc(notice)}</div>` : ''}
      <h2 class="group-title">Lernfortschritt</h2>
      <div class="card list"></div>
      <p class="small muted group-foot">Zurücksetzen löscht gelöste Aufgaben und die Wiederholungen. Dein Fortschritt ist nur in diesem Browser gespeichert und lässt sich danach nicht wiederherstellen.</p>
      <div class="card list">
        <button class="list-row danger-row" data-key="all" ${total ? '' : 'disabled'}>Gesamten Fortschritt zurücksetzen</button>
      </div>
    </section>`);
  const list = el.querySelector('.list');
  for (const g of groups) {
    const stored = progress.countStored(g.ids);
    const solved = g.ids.filter((id) => progress.isSolved(id)).length;
    const row = h(`
      <div class="list-row" ${g.block != null ? `data-block="${g.block}"` : ''}>
        <span class="block-icon small ${g.block == null ? 'neutral' : ''}" aria-hidden="true">${g.icon}</span>
        <div class="row-text">
          <div>${esc(g.title)}</div>
          <div class="small muted">${stored ? `${solved} von ${g.ids.length} ${g.unit} gelöst` : 'Noch kein Fortschritt'}</div>
        </div>
        <button class="btn small destructive" ${stored ? '' : 'disabled'}>Zurücksetzen</button>
      </div>`);
    row.querySelector('button').addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: `${g.name.charAt(0).toUpperCase() + g.name.slice(1)} zurücksetzen?`,
        text: `Der Fortschritt für ${g.name} wird gelöscht. Das lässt sich nicht rückgängig machen.`,
        confirmLabel: 'Zurücksetzen',
      });
      if (!ok) return;
      progress.resetIds(g.ids);
      settingsNotice = `Fortschritt für ${g.name} wurde zurückgesetzt.`;
      route();
    });
    list.appendChild(row);
  }
  el.querySelector('[data-key="all"]').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Gesamten Fortschritt zurücksetzen?',
      text: 'Alle gelösten Aufgaben, Wiederholungen und Trainer-Ergebnisse werden gelöscht. Das lässt sich nicht rückgängig machen.',
      confirmLabel: 'Alles zurücksetzen',
    });
    if (!ok) return;
    progress.reset();
    settingsNotice = 'Der gesamte Fortschritt wurde zurückgesetzt.';
    route();
  });
  return el;
}

// ---------- Router ----------

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  let view;
  try {
    if (parts[0] === 'block') view = await pageBlock(parts[1], parts[2]);
    else if (parts[0] === 'wiederholen') view = await pageReview();
    else if (parts[0] === 'welcher-test') view = await pageWhichTest();
    else if (parts[0] === 'spickzettel') view = await pageCheatsheet();
    else if (parts[0] === 'konsole') view = await pageConsole();
    else if (parts[0] === 'einstellungen') view = await pageSettings();
    else view = await pageHome();
  } catch (e) {
    view = h(`<section><p>Inhalt konnte nicht geladen werden: ${esc(e.message)}</p></section>`);
  }
  app.replaceChildren(view);
  document.querySelectorAll('.nav a, .top .icon-link').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#/' + (parts[0] === 'block' ? '' : parts[0])));
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
