/* ========================================
   Naproti Kostky - OnlineSessionService
   Facade used by UI for online room flows.
   ======================================== */

import { LocalOnlineProvider } from './providers/LocalOnlineProvider.js';
import { ConvexOnlineProvider } from './providers/ConvexOnlineProvider.js';
import { CONVEX_SITE_URL } from '../utils/constants.js';

export class OnlineSessionService {
    constructor(provider = null) {
        this.provider = provider || this._createDefaultProvider();
    }

    async createRoom(userName) {
        const normalizedName = this._normalizeName(userName);
        if (!normalizedName) return { error: 'name_required' };
        return await this.provider.createRoom(normalizedName);
    }

    async joinRoom(userName, roomCode) {
        const normalizedName = this._normalizeName(userName);
        if (!normalizedName) return { error: 'name_required' };
        const normalizedCode = this._normalizeRoomCode(roomCode);
        if (!/^[A-Z2-9]{6}$/.test(normalizedCode)) return { error: 'invalid_room_code' };
        return await this.provider.joinRoom(normalizedName, normalizedCode);
    }

    async leaveRoom(roomCode, userId) {
        return await this.provider.leaveRoom(this._normalizeRoomCode(roomCode), userId);
    }

    async setReady(roomCode, userId, ready) {
        return await this.provider.setReady(this._normalizeRoomCode(roomCode), userId, ready);
    }

    async startRoom(roomCode, userId) {
        return await this.provider.startRoom(this._normalizeRoomCode(roomCode), userId);
    }

    async getRoom(roomCode) {
        return await this.provider.getRoom(this._normalizeRoomCode(roomCode));
    }

    subscribeRoom(roomCode, callback) {
        return this.provider.subscribeRoom(this._normalizeRoomCode(roomCode), callback);
    }

    _createDefaultProvider() {
        if (CONVEX_SITE_URL) {
            return new ConvexOnlineProvider({ siteUrl: CONVEX_SITE_URL });
        }
        return new LocalOnlineProvider();
    }

    _normalizeName(name) {
        return (name || '').toString().trim().slice(0, 24);
    }

    _normalizeRoomCode(roomCode) {
        return (roomCode || '').toString().trim().toUpperCase();
    }
}

export const onlineSession = new OnlineSessionService();
export default OnlineSessionService;
