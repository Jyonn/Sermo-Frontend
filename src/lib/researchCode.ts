import { LanguageDescription } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { classHighlighter, highlightTree } from '@lezer/highlight';

export function codeLanguage(info: string) {
  const name = info.trim().split(/\s+/)[0].toLowerCase();
  return name ? LanguageDescription.matchLanguageName(languages, name, false) : null;
}

export async function highlightResearchCode(code: string, info: string) {
  const language = codeLanguage(info);
  if (!language) return [];
  const support = await language.load();
  const ranges: {from: number; to: number; className: string}[] = [];
  highlightTree(support.language.parser.parse(code), classHighlighter, (from, to, className) => {
    ranges.push({from, to, className});
  });
  return ranges;
}
