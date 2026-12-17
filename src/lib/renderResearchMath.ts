import katex from 'katex';
import 'katex/dist/katex.min.css';
import type { Formula } from './researchMath';

export function renderResearchMath(node: HTMLElement, formula: Formula) {
  katex.render(formula.tex, node, {
    displayMode: formula.display,
    output: 'htmlAndMathml',
    trust: false,
    throwOnError: true,
    strict: 'ignore',
    maxExpand: 500,
    maxSize: 20,
  });
}
