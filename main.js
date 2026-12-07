const { Plugin, MarkdownRenderer, MarkdownRenderChild } = require('obsidian');

// A cell line that only means something as block-level Markdown: heading, list item,
// blockquote, fence, math block, or thematic break. Obsidian's native cell renderer
// parses cells as inline-only, so these show up as raw text (or get misread as emphasis).
const BLOCK_LINE = /^[ \t]*(?:#{1,6}(?:[ \t]|$)|[*+-][ \t]|\d{1,9}[.)][ \t]|>|```|~~~|\$\$|(?:\*[ \t]*){3,}$|(?:-[ \t]*){3,}$|(?:_[ \t]*){3,}$)/;
const DELIM_ROW = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

// Raw cell source -> the Markdown it stands for: <br> is a line break, \| is a literal pipe.
function cellToMarkdown(text) {
  return String(text).replace(/<br\s*\/?>/gi, '\n').replace(/\\\|/g, '|');
}

function needsBlock(md) {
  return md.split('\n').some((line) => BLOCK_LINE.test(line));
}

// One table source line -> trimmed raw cells. Only an unescaped | separates cells (GFM).
function splitRow(line) {
  let s = String(line).trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && i + 1 < s.length) {
      cur += ch + s[i + 1];
      i++;
    } else if (ch === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

// Raw cells of the table in lines [lineStart, lineEnd] of `text`, header row first and the
// delimiter row dropped; null when the range holds no table.
function tableRows(text, lineStart, lineEnd) {
  const lines = String(text).split(/\r?\n/).slice(lineStart, lineEnd + 1);
  const d = lines.findIndex((l, i) => i > 0 && l.includes('|') && DELIM_ROW.test(l) && lines[i - 1].includes('|'));
  if (d < 1) return null;
  const rows = [splitRow(lines[d - 1])];
  for (let i = d + 1; i < lines.length; i++) {
    if (!lines[i].trim() || !lines[i].includes('|')) break;
    rows.push(splitRow(lines[i]));
  }
  return rows;
}

// The editor model behind a Live Preview cell wrapper. Relies on Obsidian internals:
// the table widget is reachable through CodeMirror's tile on `.cm-table-widget`, and each
// cell keeps its raw source in `text` and its rendered element in `contentEl`.
function findLiveCell(el) {
  const widgetEl = el.closest('.cm-table-widget');
  const tile = widgetEl && (widgetEl.cmTile || widgetEl.cmView);
  const table = tile && tile.widget;
  if (!table || !Array.isArray(table.rows)) return null;
  for (const row of table.rows) {
    if (!Array.isArray(row)) continue;
    for (const cell of row) if (cell && cell.contentEl === el) return cell;
  }
  return null;
}

module.exports = class TableCellMarkdownPlugin extends Plugin {
  onload() {
    this.pending = new WeakMap(); // host element -> token of its latest render
    this.registerMarkdownPostProcessor((el, ctx) => this.process(el, ctx));
  }

  process(el, ctx) {
    if (el.classList.contains('table-cell-wrapper')) return this.processLiveCell(el, ctx);
    if (el.querySelector('table')) return this.processReading(el, ctx);
  }

  // Live Preview: Obsidian renders each cell on its own and then runs post processors on it.
  // On the first render of a table the cells are processed before the widget is mounted,
  // so the model is not reachable yet; retry once on the next frame.
  processLiveCell(el, ctx, retried) {
    const cell = findLiveCell(el);
    if (!cell) {
      if (!retried) window.requestAnimationFrame(() => this.processLiveCell(el, ctx, true));
      return;
    }
    if (typeof cell.text !== 'string') return;
    const source = cell.text;
    const md = cellToMarkdown(source);
    if (!needsBlock(md)) return;
    this.render(el, md, ctx, () => cell.text === source && !el.querySelector('.cm-editor'));
  }

  // Reading view: the whole table arrives as one section; map its cells back to the source.
  processReading(el, ctx) {
    const tables = el.querySelectorAll('table');
    if (tables.length !== 1) return;
    const info = ctx.getSectionInfo(el);
    if (!info) return;
    const rows = tableRows(info.text, info.lineStart, info.lineEnd);
    if (!rows) return;
    const trs = tables[0].rows;
    for (let r = 0; r < trs.length && r < rows.length; r++) {
      const tds = trs[r].cells;
      for (let c = 0; c < tds.length && c < rows[r].length; c++) {
        const md = cellToMarkdown(rows[r][c]);
        if (needsBlock(md)) this.render(tds[c], md, ctx, null);
      }
    }
  }

  async render(host, md, ctx, stillValid) {
    const token = {};
    this.pending.set(host, token);
    const child = new MarkdownRenderChild(host);
    ctx.addChild(child);
    const box = createDiv({ cls: 'tcm-cell' });
    try {
      await MarkdownRenderer.render(this.app, md, box, ctx.sourcePath, child);
    } catch (err) {
      console.error('[table-cell-markdown] render failed', err);
      return;
    }
    if (this.pending.get(host) !== token) return;
    if (stillValid && !stillValid()) return;
    host.replaceChildren(box);
    host.classList.add('tcm-host');
  }
};

module.exports.helpers = { cellToMarkdown, needsBlock, splitRow, tableRows, findLiveCell };
