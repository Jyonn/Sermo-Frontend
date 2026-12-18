import type { PointerEventHandler } from 'react';
import './SelectionHandle.css';

export type SelectionSide = 'start' | 'end';
export type HandlePoint = { x:number; y:number; height:number };

export function SelectionHandle({side, point, className, ...events}: {
  side:SelectionSide;
  point:HandlePoint;
  className:string;
  onPointerDown:PointerEventHandler<HTMLSpanElement>;
  onPointerMove:PointerEventHandler<HTMLSpanElement>;
  onLostPointerCapture:PointerEventHandler<HTMLSpanElement>;
}) {
  return <span aria-hidden="true" className={`text-selection-handle ${className} is-${side}`}
    style={{left:point.x,top:point.y,height:point.height}} {...events} />;
}
