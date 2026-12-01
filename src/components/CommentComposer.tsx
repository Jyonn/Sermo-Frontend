import type { FormEventHandler, ReactNode } from 'react';

export function CommentComposer({children,onSubmit}:{
  children:ReactNode;onSubmit:FormEventHandler<HTMLFormElement>;
}) {
  return <form className="square-comment-composer" onSubmit={onSubmit}>{children}</form>;
}
