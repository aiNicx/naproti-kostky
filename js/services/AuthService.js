/* ========================================
   Naproti Kostky - AuthService
   Handles signup/login session for Convex.
   ======================================== */

import { CONVEX_SITE_URL, DEFAULT_CONVEX_SITE_URL, STORAGE_KEYS } from '../utils/constants.js';

export class AuthService {
    constructor({ siteUrl = CONVEX_SITE_URL } = {}) {
        this.siteUrl = (siteUrl || '').replace(/\/$/, '');
        this.tokenKey = STORAGE_KEYS.AUTH_TOKEN;
        this.siteUrlKey = STORAGE_KEYS.CONVEX_SITE_URL;
    }

    getToken() {
        try {
            return localStorage.getItem(this.tokenKey) || '';
        } catch {
            return '';
        }
    }

    _saveToken(token) {
        try {
            if (!token) {
                localStorage.removeItem(this.tokenKey);
                return;
            }
            localStorage.setItem(this.tokenKey, token);
        } catch {
            // Ignore storage errors for private mode.
        }
    }

    async signup({ email, password, displayName }) {
        const result = await this._post('/auth/signup', { email, password, displayName });
        if (result?.token) this._saveToken(result.token);
        return result;
    }

    async login({ email, password }) {
        const result = await this._post('/auth/login', { email, password });
        if (result?.token) this._saveToken(result.token);
        return result;
    }

    async logout() {
        const token = this.getToken();
        await this._post('/auth/logout', { token }, token);
        this._saveToken('');
    }

    async getCurrentUser() {
        const token = this.getToken();
        if (!token) return null;
        const result = await this._post('/auth/me', { token }, token);
        if (result?.error) {
            this._saveToken('');
            return null;
        }
        return result?.user || null;
    }

    async isAuthenticated() {
        const user = await this.getCurrentUser();
        return !!user;
    }

    async _post(path, payload, token = '') {
        if (!this.siteUrl) return { error: 'convex_not_configured' };
        const primary = await this._postToBase(this.siteUrl, path, payload, token);
        if (primary?.error !== 'network_error') return primary;

        const fallbackBase = (DEFAULT_CONVEX_SITE_URL || '').replace(/\/$/, '');
        if (!fallbackBase || fallbackBase === this.siteUrl) return primary;

        const fallback = await this._postToBase(fallbackBase, path, payload, token);
        if (fallback?.error) return fallback;

        this.siteUrl = fallbackBase;
        this._persistSiteUrl(this.siteUrl);
        return fallback;
    }

    async _postToBase(baseUrl, path, payload, token = '') {
        let response = null;
        for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
                response = await fetch(`${baseUrl}${path}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { Authorization: `Bearer ${token}` } : {})
                    },
                    body: JSON.stringify(payload || {})
                });
                break;
            } catch {
                if (attempt === 1) return { error: 'network_error' };
                await new Promise((resolve) => setTimeout(resolve, 250));
            }
        }
        if (!response) return { error: 'network_error' };

        try {
            return await response.json();
        } catch {
            return { error: 'network_error' };
        }
    }

    _persistSiteUrl(siteUrl) {
        try {
            if (!siteUrl) localStorage.removeItem(this.siteUrlKey);
            else localStorage.setItem(this.siteUrlKey, siteUrl);
        } catch {
            // Ignore storage errors for private mode.
        }
    }
}

export const authService = new AuthService();
export default AuthService;
