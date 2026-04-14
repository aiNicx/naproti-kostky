/* ========================================
   Naproti Kostky - OnlineEntryScreen
   Quick access to create/join online room.
   ======================================== */

import { t } from '../i18n/i18n.js';

export class OnlineEntryScreen {
    constructor({ container, onBack, onCreateRoom, onJoinRoom }) {
        this.container = container;
        this.onBack = onBack;
        this.onCreateRoom = onCreateRoom;
        this.onJoinRoom = onJoinRoom;
    }

    render() {
        this.container.innerHTML = '';
        const screen = document.createElement('div');
        screen.className = 'setup-screen online-entry-screen';
        screen.innerHTML = `
            <button class="setup-back-btn" id="onlineBackBtn">${t('setup.back')}</button>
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
        `;

        const backBtn = screen.querySelector('#onlineBackBtn');
        const nameInput = screen.querySelector('#onlineName');
        const codeInput = screen.querySelector('#onlineCode');
        const createBtn = screen.querySelector('#createRoomBtn');
        const joinBtn = screen.querySelector('#joinRoomBtn');
        const errorEl = screen.querySelector('#onlineEntryError');

        backBtn.addEventListener('click', () => this.onBack());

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

        this.container.appendChild(screen);
    }

    destroy() {
        this.container.innerHTML = '';
    }
}

export default OnlineEntryScreen;
