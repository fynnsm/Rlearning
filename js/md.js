// Sehr kleiner Markdown-Renderer fuer die Lerninhalte:
// Absaetze, **fett**, *kursiv*, `code`, Listen, Tabellen und ```Codeblöcke```.

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

export function md(src) {
  const blocks = String(src).split(/\n{2,}/);
  return blocks
    .map((b) => {
      const lines = b.split('\n');
      if (b.startsWith('```')) {
        return `<pre class="code">${esc(lines.slice(1, -1).join('\n'))}</pre>`;
      }
      if (lines.every((l) => /^- /.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
      }
      if (lines.every((l) => l.startsWith('|'))) {
        const rows = lines
          .filter((l) => !/^\|[\s|:-]+\|$/.test(l))
          .map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
        const [head, ...body] = rows;
        return `<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`;
      }
      // Absatz, gefolgt von einer Liste im selben Block
      const firstItem = lines.findIndex((l) => /^- /.test(l));
      if (firstItem > 0 && lines.slice(firstItem).every((l) => /^- /.test(l))) {
        return `<p>${inline(lines.slice(0, firstItem).join(' '))}</p>` + md(lines.slice(firstItem).join('\n'));
      }
      return `<p>${inline(lines.join(' '))}</p>`;
    })
    .join('\n');
}
