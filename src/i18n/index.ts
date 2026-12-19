import { createContext, useContext } from 'react';
import { ar } from './ar';
import { en, type Messages } from './en';
import { es } from './es';
import { fill, formatDuration, plural } from './translate';

export const locales = {
  en: { label: 'English', dir: 'ltr', tag: 'en', messages: en },
  es: { label: 'Español', dir: 'ltr', tag: 'es', messages: es },
  // `ar-EG` so Intl renders Arabic-Indic digits, matching the surrounding text.
  ar: { label: 'العربية', dir: 'rtl', tag: 'ar-EG', messages: ar },
} as const;

export type Locale = keyof typeof locales;

export function createTranslator(locale: Locale) {
  const { dir, tag, messages } = locales[locale];
  const m: Messages = messages;
  const dateFormat = new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeStyle: 'short' });
  return {
    locale,
    dir,
    m,
    fill,
    count: (n: number) => plural(tag, m.count, n),
    duration: (ms: number) => formatDuration(tag, ms),
    date: (at: number) => dateFormat.format(at),
    number: (n: number) => new Intl.NumberFormat(tag).format(n),
  };
}

export type Translator = ReturnType<typeof createTranslator>;

export const I18nContext = createContext<Translator>(createTranslator('en'));
export const useI18n = () => useContext(I18nContext);

export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const base = tag.split('-')[0]!;
    if (Object.hasOwn(locales, base)) return base as Locale;
  }
  return 'en';
}
