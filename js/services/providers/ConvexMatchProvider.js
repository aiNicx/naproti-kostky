/* ========================================
   Naproti Kostky - ConvexMatchProvider
   HTTP provider for online match state.
   ======================================== */

import { authService } from '../AuthService.js';
import { CONVEX_SITE_URL, DEFAULT_CONVEX_SITE_URL, STORAGE_KEYS } from '../../utils/constants.js';

export class ConvexMatchProvider {
    constructor({ siteUrl = CONVEX_SITE_URL } = {}) {
        this.siteUrl = (siteUrl || '').replace(/\/$/, '');
        this.subscribers = new Map();
        this.pollTimers = new Map();
        this.inFlight = new Set();
        this.lastSignatures = new Map();
    }

    async create(roomCode) {
        return this._post('/online/match/create', { roomCode });
    }

    async get(roomCode) {
        return this._post('/online/match/get', { roomCode });
    }

    async roll(roomCode) {
        return this._post('/online/match/roll', { roomCode });
    }

    async toggleSelect(roomCode, diceIndex) {
        return this._post('/online/match/toggle-select', { roomCode, diceIndex });
    }

    async confirm(roomCode) {
        return this._post('/online/match/confirm', { roomCode });
    }

    async straight(roomCode) {
        return this._post('/online/match/straight', { roomCode });
    }

    async bank(roomCode) {
        return this._post('/online/match/bank', { roomCode });
    }

    subscribe(roomCode, callback) {
        const key = this._normalizeRoomCode(roomCode);
        if (!this.subscribers.has(key)) this.subscribers.set(key, new Set());
        this.subscribers.get(key).add(callback);

        if (!this.pollTimers.has(key)) this._startPolling(key);

        this.get(key)
            .then(result => callback(this._extractMatch(result)))
            .catch(() => callback(null));

        return () => {
            const set = this.subscribers.get(key);
            if (!set) return;
            set.delete(callback);
            if (set.size === 0) {
                this.subscribers.delete(key);
                const timer = this.pollTimers.get(key);
                if (timer) clearInterval(timer);
                this.pollTimers.delete(key);
                this.lastSignatures.delete(key);
            }
        };
    }

    _startPolling(roomCode) {
        const tick = async () => {
            if (this.inFlight.has(roomCode)) return;
            const set = this.subscribers.get(roomCode);
            if (!set || set.size === 0) return;
            this.inFlight.add(roomCode);
            try {
                const result = await this.get(roomCode);
                const match = this._extractMatch(result);
                this._emitIfChanged(roomCode, match);
            } catch {
                this._emitIfChanged(roomCode, null);
            } finally {
                this.inFlight.delete(roomCode);
            }
        };
        const timer = setInterval(tick, 1000);
        this.pollTimers.set(roomCode, timer);
    }

    _extractMatch(result) {
        return result?.match ? result.match : result;
    }

    _emitIfChanged(roomCode, match) {
        const set = this.subscribers.get(roomCode);
        if (!set || set.size === 0) return;

        let signature = '';
        try {
            signature = JSON.stringify(match ?? null);
        } catch {
            signature = '';
        }

        if (this.lastSignatures.get(roomCode) === signature) return;
        this.lastSignatures.set(roomCode, signature);
        set.forEach(cb => cb(match));
    }

    _normalizeRoomCode(roomCode) {
        return (roomCode || '').toString().trim().toUpperCase();
    }

    async _post(path, payload) {
        if (!this.siteUrl) return { error: 'convex_not_configured' };
        const primary = await this._postToBase(this.siteUrl, path, payload);
        if (primary?.error !== 'network_error') return primary;

        const fallbackBase = (DEFAULT_CONVEX_SITE_URL || '').replace(/\/$/, '');
        if (!fallbackBase || fallbackBase === this.siteUrl) return primary;

        const fallback = await this._postToBase(fallbackBase, path, payload);
        if (fallback?.error) return fallback;

        this.siteUrl = fallbackBase;
        this._persistSiteUrl(this.siteUrl);
        return fallback;
    }

    async _postToBase(baseUrl, payloadPath, payload) {
        const token = authService.getToken();
        let response;
        try {
            response = await fetch(`${baseUrl}${payloadPath}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                },
                body: JSON.stringify(payload || {})
            });
        } catch {
            return { error: 'network_error' };
        }
        try {
            return await response.json();
        } catch {
            return { error: 'network_error' };
        }
    }

    _persistSiteUrl(siteUrl) {
        try {
            if (!siteUrl) localStorage.removeItem(STORAGE_KEYS.CONVEX_SITE_URL);
            else localStorage.setItem(STORAGE_KEYS.CONVEX_SITE_URL, siteUrl);
        } catch {
            // Ignore storage errors for private mode.
        }
    }
}

export const convexMatchProvider = new ConvexMatchProvider();
export default ConvexMatchProvider;
