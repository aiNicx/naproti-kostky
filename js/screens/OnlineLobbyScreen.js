/* ========================================
   Naproti Kostky - OnlineLobbyScreen
   Room UI for pre-game online flow.
   ======================================== */

import { t } from '../i18n/i18n.js';
import { onlineErrorToKey } from '../services/onlineErrors.js';

export class OnlineLobbyScreen {
    constructor({ container, roomCode, userId, onlineSession, onBackHome, onMatchStarted = null }) {
        this.container = container;
        this.roomCode = roomCode;
        this.userId = userId;
        this.onlineSession = onlineSession;
        this.onBackHome = onBackHome;
        this.onMatchStarted = onMatchStarted;
        this.unsubRoom = null;
        this.matchTransitioned = false;
        this.latestRoom = null;
    }

    render() {
        this.container.innerHTML = '';
        const screen = document.createElement('div');
        screen.className = 'setup-screen online-lobby-screen';
        screen.innerHTML = `
            <button class="setup-back-btn" id="leaveLobbyBtn">${t('online.leaveRoom')}</button>
            <h2 class="setup-title">${t('online.lobbyTitle')}</h2>
            <div class="online-lobby-card">
                <div class="online-room-code-wrap">
                    <span>${t('online.roomCodeLabel')}</span>
                    <strong id="roomCodeValue">${this.roomCode}</strong>
                    <button class="btn" id="copyRoomBtn">${t('online.copyCode')}</button>
                </div>
                <div id="onlineRoomStatus" class="online-status">${t('online.loadingRoom')}</div>
                <div id="onlineMembers" class="online-members"></div>
                <div class="online-lobby-actions">
                    <button class="btn btn-primary" id="readyBtn">${t('online.markReady')}</button>
                    <button class="btn" id="startBtn">${t('online.startPlaceholder')}</button>
                </div>
                <p class="online-hint">${t('online.startHint')}</p>
            </div>
        `;

        const leaveBtn = screen.querySelector('#leaveLobbyBtn');
        const copyBtn = screen.querySelector('#copyRoomBtn');
        const readyBtn = screen.querySelector('#readyBtn');
        const startBtn = screen.querySelector('#startBtn');
        const roomStatus = screen.querySelector('#onlineRoomStatus');
        const membersEl = screen.querySelector('#onlineMembers');

        leaveBtn.addEventListener('click', async () => {
            await this.onlineSession.leaveRoom(this.roomCode, this.userId);
            this.onBackHome();
        });

        copyBtn.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(this.roomCode);
                roomStatus.textContent = t('online.codeCopied');
            } catch {
                roomStatus.textContent = t('online.codeCopyFailed');
            }
        });

        readyBtn.addEventListener('click', async () => {
            const self = this.latestRoom?.members?.find(m => m.id === this.userId);
            if (!self) return;
            await this.onlineSession.setReady(this.roomCode, this.userId, !self.ready);
        });

        startBtn.addEventListener('click', async () => {
            const result = await this.onlineSession.startRoom(this.roomCode, this.userId);
            if (result?.error) {
                roomStatus.textContent = t(onlineErrorToKey(result.error));
                return;
            }
            roomStatus.textContent = t('online.gameStarted');
            if (this.onMatchStarted && !this.matchTransitioned) {
                this.matchTransitioned = true;
                this.onMatchStarted({ roomCode: this.roomCode, userId: this.userId });
            }
        });

        this.unsubRoom = this.onlineSession.subscribeRoom(this.roomCode, (room) => {
            if (!room) {
                this.latestRoom = null;
                roomStatus.textContent = t('online.roomClosed');
                return;
            }
            this.latestRoom = room;

            const members = room.members || [];
            const self = members.find(m => m.id === this.userId);
            const host = members.find(m => m.id === room.hostUserId);
            const enoughPlayers = members.length >= 2;
            const allReady = enoughPlayers && members.every(m => m.ready);
            const isHost = room.hostUserId === this.userId;

            roomStatus.textContent = room.status === 'started'
                ? t('online.gameStarted')
                : enoughPlayers
                ? t('online.readyToStart')
                : t('online.needMorePlayers');

            if (room.status === 'started' && this.onMatchStarted && !this.matchTransitioned) {
                this.matchTransitioned = true;
                this.onMatchStarted({ roomCode: this.roomCode, userId: this.userId });
            }

            readyBtn.textContent = self?.ready ? t('online.markNotReady') : t('online.markReady');
            startBtn.disabled = !isHost || !allReady || room.status === 'started';

            membersEl.innerHTML = members.map(member => `
                <div class="online-member-row">
                    <div>
                        <strong>${member.name}</strong>
                        ${member.id === this.userId ? `<span class="online-badge">${t('online.you')}</span>` : ''}
                        ${member.id === host?.id ? `<span class="online-badge host">${t('online.host')}</span>` : ''}
                    </div>
                    <span class="online-ready ${member.ready ? 'yes' : 'no'}">
                        ${member.ready ? t('online.ready') : t('online.notReady')}
                    </span>
                </div>
            `).join('');
        });

        this.container.appendChild(screen);
    }

    destroy() {
        if (this.unsubRoom) this.unsubRoom();
        this.container.innerHTML = '';
    }
}

export default OnlineLobbyScreen;
