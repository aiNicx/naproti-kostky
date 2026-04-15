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
        this.pollControllers = new Map();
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

        if (!this.pollControllers.has(key)) this._startPolling(key);

        this.get(key)
            .then(result => callback(this._extractMatch(result)))
            .catch(() => callback(null));

        return () => {
            const set = this.subscribers.get(key);
            if (!set) return;
            set.delete(callback);
            if (set.size === 0) {
                this.subscribers.delete(key);
                const controller = this.pollControllers.get(key);
                if (controller?.timeoutId) clearTimeout(controller.timeoutId);
                if (controller) controller.stopped = true;
                this.pollControllers.delete(key);
                this.lastSignatures.delete(key);
            }
        };
    }

    _startPolling(roomCode) {
        const controller = { stopped: false, timeoutId: null };
        this.pollControllers.set(roomCode, controller);

        const scheduleNext = (delayMs) => {
            if (controller.stopped) return;
            controller.timeoutId = setTimeout(tick, Math.max(250, Number(delayMs) || 1000));
        };

        const tick = async () => {
            if (controller.stopped) return;
            if (this.inFlight.has(roomCode)) return;
            const set = this.subscribers.get(roomCode);
            if (!set || set.size === 0) return;
            this.inFlight.add(roomCode);
            let nextDelay = 1000;
            try {
                const result = await this.get(roomCode);
                const match = this._extractMatch(result);
                this._emitIfChanged(roomCode, match);
                nextDelay = this._pollDelayForMatch(match);
            } catch {
                this._emitIfChanged(roomCode, null);
                nextDelay = 1500;
            } finally {
                this.inFlight.delete(roomCode);
                scheduleNext(nextDelay);
            }
        };

        tick();
    }

    _extractMatch(result) {
        return result?.match ? result.match : result;
    }

    _emitIfChanged(roomCode, match) {
        const set = this.subscribers.get(roomCode);
        if (!set || set.size === 0) return;

        const signature = this._buildSignature(match);

        if (this.lastSignatures.get(roomCode) === signature) return;
        this.lastSignatures.set(roomCode, signature);
        set.forEach(cb => cb(match));
    }

    _buildSignature(match) {
        if (!match) return 'null';
        const players = Array.isArray(match.players)
            ? match.players.map((p) => `${p.userId}:${p.totalScore}`).join('|')
            : '';
        return [
            match.updatedAt ?? 0,
            match.status ?? '',
            match.currentPlayerIndex ?? -1,
            match.turnState ?? '',
            match.turnScore ?? 0,
            match.rollCount ?? 0,
            match.lastEvent ?? '',
            players
        ].join('~');
    }

    _pollDelayForMatch(match) {
        if (!match) return 1500;
        if (match.status === 'finished') return 2500;
        if (match.turnState === 'rolling' || match.turnState === 'straightAttempt') return 300;
        return 700;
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
        let response = null;
        for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
                response = await fetch(`${baseUrl}${payloadPath}`, {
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
            if (!siteUrl) localStorage.removeItem(STORAGE_KEYS.CONVEX_SITE_URL);
            else localStorage.setItem(STORAGE_KEYS.CONVEX_SITE_URL, siteUrl);
        } catch {
            // Ignore storage errors for private mode.
        }
    }
}

export const convexMatchProvider = new ConvexMatchProvider();
export default ConvexMatchProvider;
