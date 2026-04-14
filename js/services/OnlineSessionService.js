/* ========================================
   Naproti Kostky - OnlineSessionService
   Facade used by UI for online room flows.
   ======================================== */

import { LocalOnlineProvider } from './providers/LocalOnlineProvider.js';

export class OnlineSessionService {
    constructor(provider = new LocalOnlineProvider()) {
        // Swap LocalOnlineProvider with a Convex-backed provider later.
        this.provider = provider;
    }

    createRoom(userName) {
        const normalizedName = this._normalizeName(userName);
        if (!normalizedName) return { error: 'name_required' };
        return this.provider.createRoom(normalizedName);
    }

    joinRoom(userName, roomCode) {
        const normalizedName = this._normalizeName(userName);
        if (!normalizedName) return { error: 'name_required' };
        const normalizedCode = this._normalizeRoomCode(roomCode);
        if (!/^[A-Z2-9]{6}$/.test(normalizedCode)) return { error: 'invalid_room_code' };
        return this.provider.joinRoom(normalizedName, normalizedCode);
    }

    leaveRoom(roomCode, userId) {
        return this.provider.leaveRoom(this._normalizeRoomCode(roomCode), userId);
    }

    setReady(roomCode, userId, ready) {
        return this.provider.setReady(this._normalizeRoomCode(roomCode), userId, ready);
    }

    getRoom(roomCode) {
        return this.provider.getRoom(this._normalizeRoomCode(roomCode));
    }

    subscribeRoom(roomCode, callback) {
        return this.provider.subscribeRoom(this._normalizeRoomCode(roomCode), callback);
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
