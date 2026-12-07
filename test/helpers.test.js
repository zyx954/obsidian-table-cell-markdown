const Module = require('module');
const assert = require('node:assert/strict');
const { test } = require('node:test');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'obsidian') return { Plugin: class {}, MarkdownRenderer: {}, MarkdownRenderChild: class {} };
  return origLoad.apply(this, arguments);
};
const { helpers } = require('../main.js');
Module._load = origLoad;

const { cellToMarkdown, needsBlock, splitRow, tableRows } = helpers;

test('cellToMarkdown turns <br> into newlines and unescapes pipes', () => {
  assert.equal(cellToMarkdown('a<br>b<BR/>c<br />d'), 'a\nb\nc\nd');
  assert.equal(cellToMarkdown('[[note\\|alias]]'), '[[note|alias]]');
  assert.equal(cellToMarkdown('* a<br>\t* b'), '* a\n\t* b');
});

test('needsBlock detects block syntax only', () => {
  for (const md of ['### Heading', '#', '* a', '- a', '+ a', '1. a', '2) a', '> q', '```js', '~~~', '$$', '* * *', '---', '___', 'x\n\t* nested'])
    assert.equal(needsBlock(md), true, md);
  for (const md of ['plain', '**bold**', '*em*', '#tag', '-5 kg', '1.5 times', '==mark==', '📌 **x**', '[[a|b]]', ''])
    assert.equal(needsBlock(md), false, md);
});

test('splitRow respects escaped pipes and outer pipes', () => {
  assert.deepEqual(splitRow('| a | b \\| c | d |'), ['a', 'b \\| c', 'd']);
  assert.deepEqual(splitRow('a | b'), ['a', 'b']);
  assert.deepEqual(splitRow('|  | x |'), ['', 'x']);
  assert.deepEqual(splitRow('| [[n\\|al]] | `c` |'), ['[[n\\|al]]', '`c`']);
});

test('tableRows reads the table in a section, header first, delimiter dropped', () => {
  const text = ['intro', '', '| h1 | h2 |', '| --- | :-: |', '| ### t | * a<br>* b |', '| x | y |', '', 'after'].join('\n');
  assert.deepEqual(tableRows(text, 2, 5), [['h1', 'h2'], ['### t', '* a<br>* b'], ['x', 'y']]);
  assert.equal(tableRows(text, 0, 1), null);
  assert.deepEqual(tableRows(text, 2, 7), [['h1', 'h2'], ['### t', '* a<br>* b'], ['x', 'y']]);
});
