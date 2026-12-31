const artwork = {
  explorer: {
    zh: 'https://api.sermo.jyonn.space/resources/assets/232/display/ed9389da4da4ca33f8f131d17dd359ee01d0a3a6b09dc454e249dec1a934a348',
    en: 'https://api.sermo.jyonn.space/resources/assets/233/display/ffd27ec88c7374a231dadd31f38bc0f3cd62ad1cdbfe932b5ac55d165a4c16a9',
  },
  founder: {
    'zh-CN': '/awards/founder-zh-CN-v2.webp',
    'zh-TW': '/awards/founder-zh-TW-v2.webp',
    en: '/awards/founder-en-v2.webp',
    ja: '/awards/founder-ja-v2.webp',
    ko: '/awards/founder-ko-v2.webp',
    es: '/awards/founder-es-v2.webp',
  },
} as const;

export function annualMedalArtwork(kind: keyof typeof artwork, language = 'zh-CN') {
  if (kind === 'explorer') return artwork.explorer[language.startsWith('zh') ? 'zh' : 'en'];
  const templates: Record<string, string> = artwork.founder;
  return templates[language] ?? templates[language.split('-')[0]] ?? (language.startsWith('zh') ? templates['zh-CN'] : templates.en);
}

// Bounds in the original embroidery sheet's 1774 × 887 coordinate system.
const digits = [
  [61, 64, 295, 368], [447, 68, 175, 355], [745, 63, 272, 360],
  [1083, 64, 275, 368], [1425, 66, 291, 357], [60, 485, 282, 370],
  [399, 480, 291, 375], [749, 484, 275, 364], [1071, 481, 295, 374],
  [1428, 480, 291, 375],
] as const;

export function founderYearLayout(year: number) {
  if (!Number.isInteger(year) || year < 2025 || year > 9999) return null;
  return [...String(year)].map((digit, index) => {
    const width = digit === '1' ? 58 : 89;
    return {
      x: 953 + index * 101 + (89 - width) / 2,
      y: 82,
      width,
      height: 116,
      viewBox: digits[Number(digit)].join(' '),
    };
  });
}
