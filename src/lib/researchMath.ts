export type Formula = { source: string; tex: string; display: boolean };

// Mask math before Markdown splits lines, emphasis and table cells. Fenced
// code is handled by the caller. Match literal contexts before delimiters.
const tokens = new RegExp([
  /`[^`\n]+`|\]\(https?:\/\/[^\s)]+\)|\\\\|\\\$/,
  /\$\$((?:\\[\s\S]|[^\\$]|\$(?!\$))*?)\$\$/,
  /\\\[((?:\\[^\]]|[^\\])*?)\\\]/,
  /\\\(((?:\\[^)\n]|[^\\\n])*?)\\\)/,
  // Avoid swallowing prices, or the next opener after an unmatched dollar.
  /\$(?![\s$])((?:\\[^\n]|[^\\$\n])*(?:\\[^\n]|[^\\$\s]))\$(?![$\d])/,
  /\$\$/,
].map(pattern => pattern.source).join('|'), 'g');

export function extractFormulas(markdown: string) {
  const formulas: Formula[] = [];
  const source = markdown.replace(/\0/g, '\uFFFD').replace(tokens,
    (raw, dollars, brackets, parens, inline) => {
      if (raw === '\\$') return '$';
      const tex = dollars ?? brackets ?? parens ?? inline;
      if (!tex?.trim()) return raw;
      const display = dollars !== undefined || brackets !== undefined;
      const id = formulas.push({ source: raw, tex: tex.trim(), display }) - 1;
      return '\0' + id + '\0';
    },
  );
  return { source, formulas };
}
