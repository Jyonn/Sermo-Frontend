import { useState } from "react";
import { markLetterRead } from "../lib/letterDiscovery";
import { useI18n } from "../lib/language";
import { AnnualRecapDrawer } from "./AnnualRecapDrawer";
import "./LetterEnvelope.css";

export function LetterEnvelope({scope, unread, name, spaceName}: {
  scope: string; unread: boolean; name: string; spaceName?: string;
}) {
  const {t} = useI18n();
  const [open, setOpen] = useState(false);
  if (open) return <AnnualRecapDrawer scope={scope} name={name} spaceName={spaceName} open onClose={() => setOpen(false)} />;
  if (!unread) return null;
  return <button type="button" className="letter-envelope" onClick={() => {
    markLetterRead(scope);
    setOpen(true);
  }}>
    <svg viewBox="0 0 80 66" aria-hidden="true" fill="none" strokeLinejoin="round">
      <path fill="#ae3926" stroke="#ffe0a0" strokeWidth="2" d="M9 28 37 8q3-2 6 0l28 20v31H9Z"/>
      <g className="letter-insert">
        <rect x="16" y="13" width="48" height="39" rx="3" fill="#fff2cf" stroke="#d49d4a"/>
        <path stroke="#d1a56d" strokeWidth="2" strokeLinecap="round" d="M23 22h21m-21 6h31m-31 6h23"/>
        <path fill="#ad3726" d="M55 26c-11-7-3-11 0-7 3-4 11 0 0 7"/>
      </g>
      <path fill="#cf5337" stroke="#ffdc97" strokeWidth="2" d="m9 28 31 18 31-18v29q0 4-4 4H13q-4 0-4-4Z"/>
      <path fill="#bc3624" stroke="#ffb969" d="M11 59 40 41l29 18"/>
      <circle cx="40" cy="44" r="8" fill="#ffdc87" stroke="#99321b" strokeWidth="2"/>
      <path fill="#ac371e" d="m40 38 1.6 4.4L46 44l-4.4 1.6L40 50l-1.6-4.4L34 44l4.4-1.6Z"/>
      <path fill="#ffcf64" stroke="#fff7d8" d="m68 1 2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM9 6l1.5 5.5L16 13l-5.5 1.5L9 20l-1.5-5.5L2 13l5.5-1.5Z"/>
    </svg>
    <span>{t("recap.title")}</span>
  </button>;
}
