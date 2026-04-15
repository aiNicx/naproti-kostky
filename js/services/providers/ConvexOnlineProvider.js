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
        this.pollControllers = new Map();
        this.inFlightPoll = new Set();
        this.lastSignatures = new Map();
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

        if (!this.pollControllers.has(normalized)) {
            this._startPolling(normalized);
        }

        this.getRoom(normalized)
            .then(room => this._emitIfChanged(normalized, room))
            .catch(() => this._emitIfChanged(normalized, null));

        return () => {
            const set = this.subscribers.get(normalized);
            if (!set) return;
            set.delete(callback);
            if (set.size === 0) {
                this.subscribers.delete(normalized);
                const controller = this.pollControllers.get(normalized);
                if (controller?.timeoutId) clearTimeout(controller.timeoutId);
                if (controller) controller.stopped = true;
                this.pollControllers.delete(normalized);
                this.lastSignatures.delete(normalized);
            }
        };
    }

    _startPolling(roomCode) {
        const controller = { stopped: false, timeoutId: null };
        this.pollControllers.set(roomCode, controller);

        const scheduleNext = (delayMs) => {
            if (controller.stopped) return;
            controller.timeoutId = setTimeout(tick, Math.max(300, Number(delayMs) || 1000));
        };

        const tick = async () => {
            if (controller.stopped) return;
            const set = this.subscribers.get(roomCode);
            if (!set || set.size === 0) return;
            if (this.inFlightPoll.has(roomCode)) return;

            this.inFlightPoll.add(roomCode);
            let nextDelay = 1000;
            try {
                const room = await this.getRoom(roomCode);
                this._emitIfChanged(roomCode, room);
                nextDelay = this._pollDelayForRoom(room);
            } catch {
                this._emitIfChanged(roomCode, null);
                nextDelay = 1800;
            } finally {
                this.inFlightPoll.delete(roomCode);
                scheduleNext(nextDelay);
            }
        };

        tick();
    }

    _normalizeRoomCode(roomCode) {
        return (roomCode || '').toString().trim().toUpperCase();
    }

    _emitIfChanged(roomCode, room) {
        const set = this.subscribers.get(roomCode);
        if (!set || set.size === 0) return;
        const signature = this._buildSignature(room);
        if (this.lastSignatures.get(roomCode) === signature) return;
        this.lastSignatures.set(roomCode, signature);
        set.forEach((cb) => cb(room));
    }

    _buildSignature(room) {
        if (!room) return 'null';
        const members = Array.isArray(room.members)
            ? room.members.map((m) => `${m.id}:${m.ready ? 1 : 0}:${m.isHost ? 1 : 0}`).join('|')
            : '';
        return [
            room.updatedAt ?? 0,
            room.status ?? '',
            room.hostUserId ?? '',
            room.code ?? '',
            members
        ].join('~');
    }

    _pollDelayForRoom(room) {
        if (!room) return 1800;
        if (room.status === 'started') return 600;
        if ((room.members || []).length < 2) return 1500;
        return 900;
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
        let response = null;
        const token = authService.getToken();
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
