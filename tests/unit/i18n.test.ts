import { describe, expect, it } from 'vitest';
import { createTranslator, detectLocale, locales, type Locale } from '../../src/i18n';
import { formatDuration } from '../../src/i18n/translate';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('i18n', () => {
  it('keeps the same placeholders in every translation', () => {
    for (const code of Object.keys(locales) as Locale[]) {
      for (const [key, value] of Object.entries(locales.en.messages)) {
        if (typeof value !== 'string') continue;
        const translated = (locales[code].messages as unknown as Record<string, string>)[key]!;
        expect(placeholders(translated), `${code}.${key}`).toEqual(placeholders(value));
      }
    }
  });

  it('uses CLDR plural categories', () => {
    expect(createTranslator('en').count(1)).toBe('1 recording');
    expect(createTranslator('es').count(2)).toBe('2 grabaciones');
    const ar = createTranslator('ar');
    const forms = locales.ar.messages.count;
    expect(ar.count(0)).toBe(forms.zero);
    expect(ar.count(2)).toBe(forms.two);
    expect(ar.count(3)).toContain('تسجيلات');
    expect(ar.count(11)).toContain('تسجيلًا');
  });

  it('formats durations', () => {
    expect(formatDuration('en', 0)).toBe('0:00');
    expect(formatDuration('en', 65_900)).toBe('1:05');
    expect(formatDuration('en', 3_600_000)).toBe('1:00:00');
    expect(formatDuration('ar-EG', 65_000)).toBe('١:٠٥');
  });

  it('detects a supported language, falling back to English', () => {
    expect(detectLocale(['fr-FR', 'ar-SA'])).toBe('ar');
    expect(detectLocale(['constructor'])).toBe('en');
  });
});
