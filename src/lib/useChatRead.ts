import {useEffect, useRef, type RefObject} from 'react';
import {api, ApiError} from './api';
import {canReadMessage} from './chatRead';
import {isGestureAccessSuppressed} from './gestureLock';
import type {ChatSyncStateDTO} from '../types';

export function useChatRead(scroll: RefObject<HTMLDivElement>, scope: string, lock: string|null,
  chatId: number|null, through: number|null, acknowledge: (state: ChatSyncStateDTO) => void) {
  const confirmed = useRef('');
  const onAck = useRef(acknowledge);
  onAck.current = acknowledge;
  useEffect(() => {
    if (!scope || !chatId || !through) return;
    const key = scope + ':' + chatId + ':' + through;
    if (key === confirmed.current) return;
    const controller = new AbortController();
    let timer = 0;
    let attempts = 0;
    let sending = false;
    const schedule = (delay = 220) => {
      window.clearTimeout(timer);
      if (!controller.signal.aborted && !sending && confirmed.current !== key) timer = window.setTimeout(check, delay);
    };
    const check = async () => {
      const element = scroll.current;
      const row = element?.querySelector<HTMLElement>(`[data-message-id="${through}"]`);
      if (!element || !row || isGestureAccessSuppressed(lock) || !canReadMessage(element,row)) {
        schedule(1500);
        return;
      }
      sending = true;
      try {
        const state = await api.markChatRead(chatId,through,controller.signal,scope.slice(0,scope.lastIndexOf(':')));
        if (controller.signal.aborted) return;
        confirmed.current = key;
        onAck.current(state.chat_id ? state : {...state,chat_id:chatId,unread_count:0,has_unread_mention:false});
      } catch (error) {
        if (controller.signal.aborted || (error instanceof ApiError && [401,403,404].includes(error.status))) return;
        sending = false;
        schedule(Math.min(30000,1000 * 2 ** attempts++));
      }
    };
    const wake = () => schedule();
    const element = scroll.current;
    element?.addEventListener('scroll',wake,{passive:true});
    window.addEventListener('online',wake);
    schedule();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      element?.removeEventListener('scroll',wake);
      window.removeEventListener('online',wake);
    };
  },[scroll,scope,lock,chatId,through]);
}
