import type { CSSProperties } from "react";
import type { AnonymousPersona } from "../types";
import { useI18n } from "../lib/language";

export function anonymousPersonaStyle(persona: AnonymousPersona): CSSProperties {
  return { "--anonymous-hue": persona.hue } as CSSProperties;
}

export function anonymousPersonaName(persona: AnonymousPersona, language: string) {
  return language.startsWith("zh") ? persona.nickname : persona.nickname_en;
}

export function AnonymousPersonaBadge({ persona }: { persona: AnonymousPersona }) {
  const { language } = useI18n();
  return (
    <span className="anonymous-persona-badge" style={anonymousPersonaStyle(persona)}>
      <span className="material-symbols-outlined" aria-hidden="true">person_off</span>
      {anonymousPersonaName(persona, language)}
    </span>
  );
}
