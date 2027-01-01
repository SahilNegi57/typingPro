export const fonts: Record<string, string> = {
  Consolas: "Consolas, 'Liberation Mono', monospace",
  "Courier New": "'Courier New', 'Liberation Mono', monospace",
  monospace: "monospace",
  Serif: "Georgia, serif",
  "Sans-serif": "system-ui",
  Cambria: "Cambria, serif",
  Verdana: "Verdana, sans-serif",
};

export const typographyDefaults = {
  font: "Consolas",
  size: 30,
  responsiveSize: true,
  letter: 0,
  word: 0,
  line: 172,
  caret: "Bar",
};

type Typography = typeof typographyDefaults;

export function typographyStyle(p: Typography) {
  const spacing = (px: number) => p.responsiveSize ? px / p.size + "em" : px;
  return {
    fontFamily: fonts[p.font],
    fontSize: p.responsiveSize ? undefined : p.size,
    letterSpacing: spacing(p.letter),
    wordSpacing: spacing(p.word),
    lineHeight: p.line / 100,
  };
}

// Pages presets use a line-height multiplier and the older responsive flag.
export function presetTypography(p: Typography) {
  return {
    font: p.font, size: p.size, responsive: p.responsiveSize,
    letter: p.letter, word: p.word, line: p.line / 100, caret: p.caret,
  };
}

export function sharedTypography(r: ReturnType<typeof presetTypography>): Typography {
  return {
    font: r.font, size: r.size, responsiveSize: r.responsive,
    letter: r.letter, word: r.word, line: Math.round(r.line * 100), caret: r.caret,
  };
}
