/* ========================================
   Naproti Kostky - ConvexOnlineProvider
   HTTP-backed provider for online rooms.
   ======================================== */

import { OnlineProviderContract } from './OnlineProviderContract.js';

export class ConvexOnlineProvider extends OnlineProviderContract {
    constructor({ siteUrl }) {
        super();
        this.siteUrl = (siteUrl || '').replace(/\/$/, '');
        this.subscribers = new Map();
        this.pollTimers = new Map();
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
            try {
                const room = await this.getRoom(roomCode);
                set.forEach(cb => cb(room));
            } catch {
                set.forEach(cb => cb(null));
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

        const response = await fetch(`${this.siteUrl}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload || {})
        });

        if (!response.ok) {
            return { error: 'network_error' };
        }

        return response.json();
    }
}

export default ConvexOnlineProvider;
