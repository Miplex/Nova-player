import en from './locales/en.json';
import ru from './locales/ru.json';
import tr from './locales/tr.json';
import {resolveLanguage, type LanguagePreference, type Language} from './config';
const catalogs: Record<Language, Record<string, string>> = {en,ru,tr};
let current: Language = resolveLanguage('system');
export function setLanguage(preference: LanguagePreference) {
 current = resolveLanguage(preference);
 document.documentElement.lang = current;
}
export function t(key: string, variables: Record<string, string | number> = {}): string {
 const template = catalogs[current][key] ?? catalogs.en[key] ?? key;
 return template.replace(/\{(\w+)\}/g, (token, name: string) => String(variables[name] ?? token));
}
// Platform failures can contain OS/browser details. Keep diagnostics out of UI text.
export function errorMessage(error: unknown, fallback = 'Playback failed. Try another file.') {
 const message = error instanceof Error ? error.message : String(error);
 return t(message in en ? message : error instanceof DOMException && error.name === 'QuotaExceededError' ? 'Storage is full or unavailable.' : fallback);
}
