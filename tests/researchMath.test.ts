import { test } from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { extractFormulas } from '../src/lib/researchMath.ts';
import { insertFormula } from '../src/lib/researchMarkdownEdit.ts';

test('protect inline TeX from Markdown emphasis and table parsing', () => {
  const { source, formulas } = extractFormulas('| **$a*b$** | $|x|$ | \\(\\frac{1}{2}\\) |');
  assert.equal(source.split('|').length, 5);
  assert.deepEqual(formulas.map(f => f.tex), ['a*b', '|x|', '\\frac{1}{2}']);
  assert.ok(formulas.every(f => !f.display));
});

test('display formulas support multiple lines, matrix rows and both delimiters', () => {
  const sample = '$$\n\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}\n$$\n\\[\\int_0^1 x^2\\,dx\\]';
  const { source, formulas } = extractFormulas(sample);
  assert.equal(source.split('\n').length, 2);
  assert.equal(formulas.length, 2);
  for (const f of formulas) {
    assert.equal(f.display, true);
    assert.match(katex.renderToString(f.tex, { displayMode: true }), /katex-display/);
  }
});

test('code, URL targets, prices and incomplete math stay literal', () => {
  const text = '`$x$` [a](https://example.org/$a$) $5 and $10\n$$x$\n\\(open\n$x';
  assert.deepEqual(extractFormulas(text), { source: text, formulas: [] });
  const { source, formulas } = extractFormulas('\\$5 and $7 with $x$ and $a\\$b$');
  assert.ok(source.startsWith('$5 and $7 with '));
  assert.deepEqual(formulas.map(f => f.tex), ['x', 'a\\$b']);
});

test('formula tool preserves surrounding text and selects editable TeX', () => {
  const result = insertFormula('令 x 为变量', 1, 4, false);
  assert.equal(result.body, '令 $x$ 为变量');
  assert.equal(result.body.slice(result.start, result.end), 'x');
  const block = insertFormula('上下', 1, 1, true);
  assert.equal(block.body, '上\n$$\n\\sum_{i=1}^{n} x_i\n$$\n下');
  assert.equal(block.body.slice(block.start, block.end), extractFormulas(block.body).formulas[0].tex);
  assert.equal(extractFormulas(insertFormula('2',0,0,false).body).formulas[0].tex, 'x^2');
  assert.equal(insertFormula('a\nb',0,3,false).body, '$$\na\nb\n$$');
});
