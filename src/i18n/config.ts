export const languages = ['en', 'ru', 'tr'] as const;
export type Language = typeof languages[number];
export type LanguagePreference = Language | 'system';
export function resolveLanguage(preference: LanguagePreference, systemLanguages: readonly string[] = navigator.languages): Language {
 if (preference !== 'system') return preference;
 for (const locale of systemLanguages) {
  const language = locale.toLowerCase().split('-')[0];
  if (languages.includes(language as Language)) return language as Language;
 }
 return 'en';
}
