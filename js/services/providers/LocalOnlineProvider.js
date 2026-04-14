/* ========================================
   Naproti Kostky - LocalOnlineProvider
   Local mock provider for online rooms.
   ======================================== */

import { OnlineProviderContract } from './OnlineProviderContract.js';

const STORAGE_KEY = 'naprotiKostky_onlineRooms';
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class LocalOnlineProvider extends OnlineProviderContract {
    constructor() {
        super();
        this.subscribers = new Map();
    }

    createRoom(userName) {
        const roomCode = this._generateRoomCode();
        const host = this._createMember(userName);
        const room = {
            code: roomCode,
            hostUserId: host.id,
            createdAt: new Date().toISOString(),
            status: 'waiting',
            members: [{ ...host, isHost: true }]
        };
        const rooms = this._getRoomsMap();
        rooms[roomCode] = room;
        this._saveRoomsMap(rooms);
        this._emit(roomCode);
        return { room, member: host };
    }

    joinRoom(userName, roomCode) {
        const normalized = this._normalizeRoomCode(roomCode);
        const rooms = this._getRoomsMap();
        const room = rooms[normalized];
        if (!room) return { error: 'room_not_found' };

        const member = this._createMember(userName);
        room.members.push({ ...member, isHost: false });
        rooms[normalized] = room;
        this._saveRoomsMap(rooms);
        this._emit(normalized);
        return { room, member };
    }

    leaveRoom(roomCode, userId) {
        const normalized = this._normalizeRoomCode(roomCode);
        const rooms = this._getRoomsMap();
        const room = rooms[normalized];
        if (!room) return { error: 'room_not_found' };

        room.members = room.members.filter(m => m.id !== userId);
        if (room.members.length === 0) {
            delete rooms[normalized];
            this._saveRoomsMap(rooms);
            this._emit(normalized);
            return { room: null };
        }

        if (!room.members.some(m => m.id === room.hostUserId)) {
            room.hostUserId = room.members[0].id;
            room.members = room.members.map((m, i) => ({ ...m, isHost: i === 0 }));
        } else {
            room.members = room.members.map(m => ({ ...m, isHost: m.id === room.hostUserId }));
        }

        rooms[normalized] = room;
        this._saveRoomsMap(rooms);
        this._emit(normalized);
        return { room };
    }

    setReady(roomCode, userId, ready) {
        const normalized = this._normalizeRoomCode(roomCode);
        const rooms = this._getRoomsMap();
        const room = rooms[normalized];
        if (!room) return { error: 'room_not_found' };

        room.members = room.members.map(m => m.id === userId ? { ...m, ready: !!ready } : m);
        rooms[normalized] = room;
        this._saveRoomsMap(rooms);
        this._emit(normalized);
        return { room };
    }

    startRoom(roomCode, userId) {
        const normalized = this._normalizeRoomCode(roomCode);
        const rooms = this._getRoomsMap();
        const room = rooms[normalized];
        if (!room) return { error: 'room_not_found' };
        if (room.hostUserId !== userId) return { error: 'forbidden' };
        if ((room.members || []).length < 2) return { error: 'not_enough_players' };

        room.status = 'started';
        rooms[normalized] = room;
        this._saveRoomsMap(rooms);
        this._emit(normalized);
        return { room };
    }

    getRoom(roomCode) {
        const normalized = this._normalizeRoomCode(roomCode);
        const rooms = this._getRoomsMap();
        return rooms[normalized] || null;
    }

    subscribeRoom(roomCode, callback) {
        const normalized = this._normalizeRoomCode(roomCode);
        if (!this.subscribers.has(normalized)) {
            this.subscribers.set(normalized, new Set());
        }
        this.subscribers.get(normalized).add(callback);
        callback(this.getRoom(normalized));
        return () => {
            const set = this.subscribers.get(normalized);
            if (!set) return;
            set.delete(callback);
            if (set.size === 0) this.subscribers.delete(normalized);
        };
    }

    _emit(roomCode) {
        const set = this.subscribers.get(roomCode);
        if (!set || set.size === 0) return;
        const room = this.getRoom(roomCode);
        set.forEach(cb => cb(room));
    }

    _normalizeRoomCode(roomCode) {
        return (roomCode || '').toString().trim().toUpperCase();
    }

    _createMember(name) {
        const safeName = (name || '').toString().trim();
        return {
            id: this._generateId(),
            name: safeName,
            ready: false
        };
    }

    _generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
    }

    _generateRoomCode() {
        const rooms = this._getRoomsMap();
        for (let attempt = 0; attempt < 100; attempt++) {
            let code = '';
            for (let i = 0; i < 6; i++) {
                code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
            }
            if (!rooms[code]) return code;
        }
        return this._generateId().slice(-6).toUpperCase();
    }

    _getRoomsMap() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch {
            return {};
        }
    }

    _saveRoomsMap(rooms) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
        } catch {
            // localStorage can fail in private modes; ignore for mock provider.
        }
    }
}

export default LocalOnlineProvider;
