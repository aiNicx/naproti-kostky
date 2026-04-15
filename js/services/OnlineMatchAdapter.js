/* ========================================
   Naproti Kostky - OnlineMatchAdapter
   Bridges NaprotiGame to online match API.
   ======================================== */

import { convexMatchProvider } from './providers/ConvexMatchProvider.js';

export class OnlineMatchAdapter {
    constructor({ roomCode, userId, matchProvider = convexMatchProvider }) {
        this.roomCode = (roomCode || '').toString().trim().toUpperCase();
        this.userId = userId;
        this.matchProvider = matchProvider;
        this.unsub = null;
        this.listeners = new Set();
        this.lastMatch = null;
    }

    async initialize() {
        const createResult = await this.matchProvider.create(this.roomCode);
        if (createResult?.error && createResult.error !== 'forbidden') return { error: createResult.error };
        if (createResult?.error === 'forbidden') {
            const existing = await this.matchProvider.get(this.roomCode);
            if (existing?.error || !existing?.match) return { error: existing?.error || 'match_not_found' };
        }

        this.unsub = this.matchProvider.subscribe(this.roomCode, (match) => {
            if (!match) return;
            this.lastMatch = match;
            this.listeners.forEach((listener) => listener(match));
        });
        return { ok: true };
    }

    onStateChange(listener) {
        this.listeners.add(listener);
        if (this.lastMatch) listener(this.lastMatch);
        return () => this.listeners.delete(listener);
    }

    getCurrentUserId() {
        return this.userId;
    }

    getRoomCode() {
        return this.roomCode;
    }

    async roll() {
        return this.matchProvider.roll(this.roomCode);
    }

    async toggleSelect(index) {
        return this.matchProvider.toggleSelect(this.roomCode, index);
    }

    async confirm() {
        return this.matchProvider.confirm(this.roomCode);
    }

    async bank() {
        return this.matchProvider.bank(this.roomCode);
    }

    async straight() {
        return this.matchProvider.straight(this.roomCode);
    }

    destroy() {
        if (this.unsub) this.unsub();
        this.unsub = null;
        this.listeners.clear();
    }
}

export default OnlineMatchAdapter;
