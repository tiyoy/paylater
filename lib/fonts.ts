export const FONT_OPTIONS = [
  { id: 'default', label: 'Default (Sistem)', family: null, google: null },
  {
    id: 'pjs',
    label: 'Plus Jakarta Sans',
    family: "'Plus Jakarta Sans', system-ui, sans-serif",
    google: 'Plus+Jakarta+Sans',
  },
  { id: 'inter', label: 'Inter', family: "'Inter', system-ui, sans-serif", google: 'Inter' },
  { id: 'poppins', label: 'Poppins', family: "'Poppins', system-ui, sans-serif", google: 'Poppins' },
  { id: 'nunito', label: 'Nunito', family: "'Nunito', system-ui, sans-serif", google: 'Nunito' },
  { id: 'roboto', label: 'Roboto', family: "'Roboto', system-ui, sans-serif", google: 'Roboto' },
  { id: 'lato', label: 'Lato', family: "'Lato', system-ui, sans-serif", google: 'Lato' },
  {
    id: 'worksans',
    label: 'Work Sans',
    family: "'Work Sans', system-ui, sans-serif",
    google: 'Work+Sans',
  },
  { id: 'outfit', label: 'Outfit', family: "'Outfit', system-ui, sans-serif", google: 'Outfit' },
  {
    id: 'quicksand',
    label: 'Quicksand',
    family: "'Quicksand', system-ui, sans-serif",
    google: 'Quicksand',
  },
  {
    id: 'spacegrotesk',
    label: 'Space Grotesk',
    family: "'Space Grotesk', system-ui, sans-serif",
    google: 'Space+Grotesk',
  },
  { id: 'fraunces', label: 'Fraunces', family: "'Fraunces', Georgia, serif", google: 'Fraunces' },
  {
    id: 'merriweather',
    label: 'Merriweather',
    family: "'Merriweather', Georgia, serif",
    google: 'Merriweather',
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    family: "'Playfair Display', Georgia, serif",
    google: 'Playfair+Display',
  },
  {
    id: 'sourceserif',
    label: 'Source Serif 4',
    family: "'Source Serif 4', Georgia, serif",
    google: 'Source+Serif+4',
  },
  {
    id: 'jetbrainsmono',
    label: 'JetBrains Mono',
    family: "'JetBrains Mono', ui-monospace, monospace",
    google: 'JetBrains+Mono',
  },
  {
    id: 'spacemono',
    label: 'Space Mono',
    family: "'Space Mono', ui-monospace, monospace",
    google: 'Space+Mono',
  },
] as const;

export const SYSTEM_FONT_FAMILY = 'ui-sans-serif, system-ui, sans-serif';

export type FontChoice = (typeof FONT_OPTIONS)[number]['id'];

export const LEGACY_FONT_CHOICES: Readonly<Record<string, FontChoice>> = {
  sans: 'default',
  mono: 'jetbrainsmono',
  handwriting: 'nunito',
  rounded: 'quicksand',
};

export function normalizeFontChoice(value: unknown): FontChoice {
  if (typeof value !== 'string') return 'default';
  if (Object.hasOwn(LEGACY_FONT_CHOICES, value)) return LEGACY_FONT_CHOICES[value];
  return FONT_OPTIONS.find((option) => option.id === value)?.id ?? 'default';
}

export function applyFontChoiceToDOM(value: unknown): void {
  if (typeof document === 'undefined') return;

  const font =
    FONT_OPTIONS.find((option) => option.id === normalizeFontChoice(value)) ?? FONT_OPTIONS[0];
  const root = document.documentElement;
  root.setAttribute('data-font', font.id);
  if (font.family) {
    root.style.setProperty('--font-sans', font.family);
  } else {
    root.style.removeProperty('--font-sans');
  }
  document.body?.setAttribute('data-font', font.id);

  const fontLink = document.querySelector<HTMLLinkElement>('#paylater-google-font');
  if (!font.google) {
    fontLink?.remove();
    return;
  }

  for (const [href, crossOrigin] of [
    ['https://fonts.googleapis.com', null],
    ['https://fonts.gstatic.com', 'anonymous'],
  ] as const) {
    if (!document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) {
      const preconnect = document.createElement('link');
      preconnect.rel = 'preconnect';
      preconnect.href = href;
      if (crossOrigin) preconnect.crossOrigin = crossOrigin;
      document.head.appendChild(preconnect);
    }
  }

  const link = fontLink ?? document.createElement('link');
  link.id = 'paylater-google-font';
  link.rel = 'stylesheet';
  const stylesheetHref = `https://fonts.googleapis.com/css2?family=${font.google}:wght@400;700&display=swap`;
  if (link.href !== stylesheetHref) link.href = stylesheetHref;
  if (!fontLink) document.head.appendChild(link);
}
