/* ========================================
   Naproti Kostky - OnlineEntryScreen
   Quick access to create/join online room.
   ======================================== */

import { t } from '../i18n/i18n.js';

export class OnlineEntryScreen {
    constructor({
        container,
        onBack,
        onCreateRoom,
        onJoinRoom,
        onReconnectRoom = null,
        onLogout = null,
        reconnectRooms = [],
        initialName = ''
    }) {
        this.container = container;
        this.onBack = onBack;
        this.onCreateRoom = onCreateRoom;
        this.onJoinRoom = onJoinRoom;
        this.onReconnectRoom = onReconnectRoom;
        this.onLogout = onLogout;
        this.reconnectRooms = Array.isArray(reconnectRooms) ? reconnectRooms : [];
        this.initialName = initialName;
    }

    render() {
        this.container.innerHTML = '';
        const screen = document.createElement('div');
        screen.className = 'setup-screen online-entry-screen';
        screen.innerHTML = `
            <div class="online-actions" style="margin-bottom: 8px;">
                <button class="setup-back-btn" id="onlineBackBtn">${t('setup.back')}</button>
                <button class="btn" id="onlineLogoutBtn">${t('auth.logout')}</button>
            </div>
            <h2 class="setup-title">${t('online.entryTitle')}</h2>
            <p class="online-subtitle">${t('online.entrySubtitle')}</p>
            <div class="online-form-card">
                <label class="online-label" for="onlineName">${t('online.nameLabel')}</label>
                <input id="onlineName" type="text" maxlength="24" class="online-input" placeholder="${t('online.namePlaceholder')}">
                <label class="online-label" for="onlineCode">${t('online.roomCodeLabel')}</label>
                <input id="onlineCode" type="text" maxlength="6" class="online-input code" placeholder="${t('online.roomCodePlaceholder')}">
                <div class="online-actions">
                    <button class="btn btn-primary" id="createRoomBtn">${t('online.createRoom')}</button>
                    <button class="btn" id="joinRoomBtn">${t('online.joinRoom')}</button>
                </div>
                <p class="online-error" id="onlineEntryError"></p>
            </div>
            ${this._renderReconnectSection()}
        `;

        const backBtn = screen.querySelector('#onlineBackBtn');
        const logoutBtn = screen.querySelector('#onlineLogoutBtn');
        const nameInput = screen.querySelector('#onlineName');
        if (this.initialName) {
            nameInput.value = this.initialName;
        }

        const codeInput = screen.querySelector('#onlineCode');
        const createBtn = screen.querySelector('#createRoomBtn');
        const joinBtn = screen.querySelector('#joinRoomBtn');
        const errorEl = screen.querySelector('#onlineEntryError');

        backBtn.addEventListener('click', () => this.onBack());
        if (logoutBtn && this.onLogout) {
            logoutBtn.addEventListener('click', async () => {
                await this.onLogout();
            });
        }

        createBtn.addEventListener('click', () => {
            const name = nameInput.value.trim();
            if (!name) {
                errorEl.textContent = t('online.errorNameRequired');
                return;
            }
            errorEl.textContent = '';
            this.onCreateRoom({ name });
        });

        joinBtn.addEventListener('click', () => {
            const name = nameInput.value.trim();
            const roomCode = codeInput.value.trim().toUpperCase();
            if (!name) {
                errorEl.textContent = t('online.errorNameRequired');
                return;
            }
            if (!/^[A-Z2-9]{6}$/.test(roomCode)) {
                errorEl.textContent = t('online.errorCodeInvalid');
                return;
            }
            errorEl.textContent = '';
            this.onJoinRoom({ name, roomCode });
        });

        nameInput.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            createBtn.click();
        });

        codeInput.addEventListener('input', () => {
            codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
        });

        screen.querySelectorAll('[data-reconnect-room]').forEach(btn => {
            btn.addEventListener('click', () => {
                const roomCode = (btn.getAttribute('data-reconnect-room') || '').trim().toUpperCase();
                if (!roomCode || !this.onReconnectRoom) return;
                this.onReconnectRoom(roomCode);
            });
        });

        this.container.appendChild(screen);
    }

    _renderReconnectSection() {
        if (!this.reconnectRooms.length) return '';
        const sortedRooms = [...this.reconnectRooms].sort((a, b) => {
            const aPriority = a?.hasActiveMatch ? 0 : 1;
            const bPriority = b?.hasActiveMatch ? 0 : 1;
            return aPriority - bPriority;
        });
        const roomsHtml = sortedRooms.map(room => {
            const roomCode = (room?.roomCode || '').toUpperCase();
            const isMatch = !!room?.hasActiveMatch;
            const status = isMatch ? t('online.resumeMatch') : t('online.resumeLobby');
            const roomState = isMatch ? t('online.gameStarted') : t('online.lobbyTitle');
            const subtitle = `${t('online.roomCodeLabel')}: ${roomCode} • ${room?.membersCount || 0} ${t('online.players')}`;
            return `
                <div class="online-member-row">
                    <div>
                        <strong>${status}</strong>
                        <div>${roomState} • ${subtitle}</div>
                    </div>
                    <button class="btn btn-primary" data-reconnect-room="${roomCode}">${t('online.reconnect')}</button>
                </div>
            `;
        }).join('');

        return `
            <div class="online-form-card" style="margin-top: 14px;">
                <h3 class="online-subtitle" style="margin-top: 0;">${t('online.resumeTitle')}</h3>
                <div class="online-members">${roomsHtml}</div>
            </div>
        `;
    }

    destroy() {
        this.container.innerHTML = '';
    }
}

export default OnlineEntryScreen;
