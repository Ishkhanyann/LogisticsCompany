import { useSyncExternalStore } from 'react';
import { dictionaries } from './locales';

// Armenian is the source language: every UI string is written in Armenian and
// doubles as the lookup key for its English and Russian translation. Text
// without a translation (user-entered product names, addresses…) is shown as is.
export const languages = [
  { value: 'hy', label: 'Հայերեն', short: 'ՀԱՅ', locale: 'hy-AM' },
  { value: 'en', label: 'English', short: 'EN', locale: 'en-US' },
  { value: 'ru', label: 'Русский', short: 'RU', locale: 'ru-RU' },
];

const STORAGE_KEY = 'traceam-language';
const listeners = new Set();

function stored() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

let language = languages.some(({ value }) => value === stored()) ? stored() : 'hy';
document.documentElement.lang = language;

export function getLanguage() { return language; }
export function locale() { return languages.find(({ value }) => value === language).locale; }

export function setLanguage(next) {
  if (next === language || !languages.some(({ value }) => value === next)) return;
  language = next;
  document.documentElement.lang = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* private mode: keep it for this visit only */ }
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage);
}

export function t(text, values) {
  if (typeof text !== 'string' || !text) return text;
  let result = language === 'hy' ? text : dictionaries[language][text] ?? text;
  if (values) result = result.replace(/\{(\w+)\}/g, (match, name) => name in values ? String(values[name]) : match);
  return result;
}

export function upper(text) { return t(text).toLocaleUpperCase(locale()); }
