/* ========================================
   Naproti Kostky - ConvexOnlineProvider
   HTTP-backed provider for online rooms.
   ======================================== */

import { OnlineProviderContract } from './OnlineProviderContract.js';
import { authService } from '../AuthService.js';
import { DEFAULT_CONVEX_SITE_URL, STORAGE_KEYS } from '../../utils/constants.js';

export class ConvexOnlineProvider extends OnlineProviderContract {
    constructor({ siteUrl }) {
        super();
        this.siteUrl = (siteUrl || '').replace(/\/$/, '');
        this.subscribers = new Map();
        this.pollTimers = new Map();
        this.inFlightPoll = new Set();
    }

    async createRoom(userName) {
        return this._post('/online/create-room', { userName });
    }

    async joinRoom(userName, roomCode) {
        return this._post('/online/join-room', { userName, roomCode });
    }

    async leaveRoom(roomCode, userId) {
        return this._post('/online/leave-room', { roomCode, userId });
    }

    async setReady(roomCode, userId, ready) {
        return this._post('/online/set-ready', { roomCode, userId, ready: !!ready });
    }

    async startRoom(roomCode, userId) {
        return this._post('/online/start-room', { roomCode, userId });
    }

    async getRoom(roomCode) {
        return this._post('/online/get-room', { roomCode });
    }

    async listReconnectableRooms() {
        const result = await this._post('/online/my-rooms', {});
        if (result?.error) return result;
        return Array.isArray(result?.rooms) ? result.rooms : [];
    }

    subscribeRoom(roomCode, callback) {
        const normalized = this._normalizeRoomCode(roomCode);
        if (!this.subscribers.has(normalized)) this.subscribers.set(normalized, new Set());
        this.subscribers.get(normalized).add(callback);

        if (!this.pollTimers.has(normalized)) {
            this._startPolling(normalized);
        }

        this.getRoom(normalized)
            .then(room => callback(room))
            .catch(() => callback(null));

        return () => {
            const set = this.subscribers.get(normalized);
            if (!set) return;
            set.delete(callback);
            if (set.size === 0) {
                this.subscribers.delete(normalized);
                const timerId = this.pollTimers.get(normalized);
                if (timerId) clearInterval(timerId);
                this.pollTimers.delete(normalized);
            }
        };
    }

    _startPolling(roomCode) {
        const tick = async () => {
            const set = this.subscribers.get(roomCode);
            if (!set || set.size === 0) return;
            if (this.inFlightPoll.has(roomCode)) return;

            this.inFlightPoll.add(roomCode);
            try {
                const room = await this.getRoom(roomCode);
                set.forEach(cb => cb(room));
            } catch {
                set.forEach(cb => cb(null));
            } finally {
                this.inFlightPoll.delete(roomCode);
            }
        };

        const timerId = setInterval(tick, 1000);
        this.pollTimers.set(roomCode, timerId);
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
        let response;
        try {
            const token = authService.getToken();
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
            const data = await response.json();
            if (response.ok || data?.error) return data;
            return { error: 'network_error' };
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

export default ConvexOnlineProvider;
