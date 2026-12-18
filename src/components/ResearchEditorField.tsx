import { lazy, Suspense, type ComponentProps } from 'react';
import { useI18n } from '../lib/language';
import { ContentLoader } from './BoundaryState';

const Editor = lazy(async () => ({default: (await import('./ResearchMarkdownInput')).MarkdownInput}));

export function MarkdownInput(props:ComponentProps<typeof Editor>) {
  const {t} = useI18n();
  return <Suspense fallback={<ContentLoader variant="compact" label={t('common.loading')}/>}>
    <Editor {...props} />
  </Suspense>;
}
