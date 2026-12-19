export type Plural = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);

export function plural(locale: string, forms: Plural, n: number): string {
  const form = forms[new Intl.PluralRules(locale).select(n)] ?? forms.other;
  return fill(form, { n: new Intl.NumberFormat(locale).format(n) });
}

/** m:ss, or h:mm:ss, in the locale's digits. */
export function formatDuration(locale: string, ms: number): string {
  const total = Math.floor(ms / 1000);
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const padded = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = padded.format(total % 60);
  return h > 0 ? `${plain.format(h)}:${padded.format(m)}:${s}` : `${plain.format(m)}:${s}`;
}
