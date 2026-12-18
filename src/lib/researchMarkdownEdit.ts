export function toggleFormat(body: string, start: number, end: number, mark: string, fallback = '') {
  const left = body.slice(0, start);
  const right = body.slice(end);
  const wrapped = left.endsWith(mark) && right.startsWith(mark);
  const boldOnly = mark === '*' && left.endsWith('**') && right.startsWith('**')
    && !(left.endsWith('***') && right.startsWith('***'));
  if (wrapped && !boldOnly) {
    return {
      body: left.slice(0, -mark.length) + body.slice(start, end) + right.slice(mark.length),
      start: start - mark.length, end: end - mark.length,
    };
  }
  return insertMarkdown(body, start, end, mark, mark, fallback);
}

export function insertFormula(body: string, start: number, end: number, display: boolean) {
  const selection = body.slice(start, end);
  if (!display && !selection.includes('\n')) {
    start += selection.length - selection.trimStart().length;
    end = start + selection.trim().length;
    if (/\d/.test(body[end] || '')) return insertMarkdown(body, start, end, '\\(', '\\)', 'x^2');
    return insertMarkdown(body, start, end, '$', '$', 'x^2');
  }
  const before = start && body[start - 1] !== '\n' ? '\n' : '';
  const after = end < body.length && body[end] !== '\n' ? '\n' : '';
  return insertMarkdown(body, start, end, before + '$$\n', '\n$$' + after, '\\sum_{i=1}^{n} x_i');
}

export function insertMarkdown(body: string, start: number, end: number, before: string, after: string, fallback: string) {
  const selected = body.slice(start, end) || fallback;
  return { body: body.slice(0, start) + before + selected + after + body.slice(end), start: start + before.length, end: start + before.length + selected.length };
}
export function markdownTable(columns: number, rows: number, heading: string) {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || columns > 10 || rows < 1 || rows > 10) throw new Error('Invalid table size');
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return '\n' + [line(Array.from({length:columns}, (_,i) => `${heading} ${i+1}`)), line(Array(columns).fill('---')), ...Array.from({length:rows-1},()=>line(Array(columns).fill(' ')))].join('\n') + '\n';
}
