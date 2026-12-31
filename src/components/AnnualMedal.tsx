import { useI18n } from "../lib/language";
import {annualMedalArtwork, founderYearLayout} from '../lib/annualMedalArtwork';
import "./FounderMedals.css";

export const FOUNDER_MEDAL_SRC = "/awards/founder-medal-v1.webp";

export function FounderMedalArtwork() {
  return <img src={FOUNDER_MEDAL_SRC} alt="" width="58" height="58" decoding="async" draggable={false} />;
}

export function AnnualMedal({ kind, year, name, label }: { kind: "founder" | "explorer"; year: number; name: string; label?: string }) {
  const { language } = useI18n();
  const source = annualMedalArtwork(kind, language);
  const alt = label ?? `${year} ${name}`;
  const layout = kind === "founder" && founderYearLayout(year);
  if (layout) {
    return <svg className="annual-medal-woven" viewBox="0 0 2172 724" role="img" aria-label={alt}>
      <image href={source} width="2172" height="724" />
      <g style={{filter: "drop-shadow(0 3px 2px #3e261e55)"}}>
        {layout.map(letter => (
          <svg key={letter.x} {...letter} preserveAspectRatio="none" overflow="hidden">
            <image href="/awards/founder-digits-v1.webp" width="1774" height="887" preserveAspectRatio="none" />
          </svg>
        ))}
      </g>
    </svg>;
  }
  if (kind === "explorer" && year === 2026) {
    return <img className="annual-medal-woven" src={source} alt={alt} width="1086" height="362" decoding="async" draggable={false} />;
  }

  return <div className={`annual-medal ${kind === "founder" ? "founder-medal" : "explorer-profile-medal"}`} aria-label={label}>
    <FounderMedalArtwork />
    <span className="annual-medal-copy"><small>{year}</small><strong>{name}</strong></span>
  </div>;
}
