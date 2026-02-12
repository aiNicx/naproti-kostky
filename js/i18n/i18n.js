/* ========================================
   Naproti Kostky - i18n Core Module
   Lightweight translation system.
   ======================================== */

import { it } from './it.js';
import { cs } from './cs.js';
import { en } from './en.js';

const translations = { it, cs, en };

const locales = {
    it: 'it-IT',
    cs: 'cs-CZ',
    en: 'en-US'
};

const STORAGE_KEY = 'naprotiKostky_language';
const DEFAULT_LANG = 'it';

let currentLang = DEFAULT_LANG;
const listeners = [];

// ---- Initialize from localStorage ----

try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && translations[saved]) {
        currentLang = saved;
    }
} catch { /* localStorage unavailable */ }

// ---- Public API ----

/**
 * Translate a key, optionally interpolating {placeholder} params.
 * Fallback chain: currentLang -> 'it' -> key itself.
 */
export function t(key, params) {
    const str = translations[currentLang]?.[key]
             ?? translations[DEFAULT_LANG]?.[key]
             ?? key;

    if (!params) return str;

    return str.replace(/\{(\w+)\}/g, (_, k) =>
        params[k] !== undefined ? params[k] : `{${k}}`
    );
}

/** Get the current language code ('it', 'cs', 'en'). */
export function getLang() {
    return currentLang;
}

/** Set the active language and persist. Notifies all listeners. */
export function setLang(lang) {
    if (!translations[lang] || lang === currentLang) return;
    currentLang = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* noop */ }
    listeners.forEach(fn => fn(lang));
}

/** Get BCP-47 locale string for the current language. */
export function getLocale() {
    return locales[currentLang] || locales[DEFAULT_LANG];
}

/** Register a callback for language changes. Returns unsubscribe function. */
export function onLangChange(callback) {
    listeners.push(callback);
    return () => {
        const idx = listeners.indexOf(callback);
        if (idx >= 0) listeners.splice(idx, 1);
    };
}
