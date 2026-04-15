/* ========================================
   Naproti Kostky - App Entry Point & Router
   Manages navigation: home -> setup -> game
   Single-game app (Farkle / 10.000)
   ======================================== */

import { NaprotiGame } from './game/NaprotiGame.js';
import { HomeScreen } from './screens/HomeScreen.js';
import { SetupScreen } from './screens/SetupScreen.js';
import { AuthScreen } from './screens/AuthScreen.js';
import { OnlineEntryScreen } from './screens/OnlineEntryScreen.js';
import { OnlineLobbyScreen } from './screens/OnlineLobbyScreen.js';
import { gameHistory } from './services/GameHistoryService.js';
import { onlineSession } from './services/OnlineSessionService.js';
import { authService } from './services/AuthService.js';
import { OnlineMatchAdapter } from './services/OnlineMatchAdapter.js';
import { onlineErrorToKey } from './services/onlineErrors.js';
import { t, onLangChange, getLocale } from './i18n/i18n.js';
import { PLAYER_COLORS } from './utils/constants.js';

// ---- App Controller ----
class App {
    constructor() {
        this.container = document.getElementById('app');
        this.currentScreen = null;
        this.currentGame = null;
        this.onlineUser = null;
        this.authUser = null;
    }

    init() {
        // Set initial document language and title
        this._updateDocumentLang();

        // Re-apply on language change
        this._unsubLang = onLangChange(() => {
            this._updateDocumentLang();
        });

        this._bootstrapAuth();
    }

    async _bootstrapAuth() {
        this.authUser = await authService.getCurrentUser();
        this.showHome();
    }

    _updateDocumentLang() {
        document.documentElement.lang = getLocale().slice(0, 2);
        document.title = t('page.title');
    }

    // ---- Navigation ----

    showHome() {
        this._cleanup();

        this.container.innerHTML = `
            <div class="container">
                <div id="screenContent"></div>
            </div>
        `;

        const content = this.container.querySelector('#screenContent');

        this.currentScreen = new HomeScreen({
            container: content,
            onOfflineGame: () => this.showSetup(),
            onOnlineGame: () => this.authUser ? this.showOnlineEntry() : this.showOnlineAuth(),
            onResumeGame: (savedState) => this.resumeGame(savedState)
        });

        this.currentScreen.render();
    }

    showOnlineAuth(onSuccess = null) {
        this._cleanup();

        this.container.innerHTML = `
            <div class="container">
                <header>
                    <h1>${t('game.headerTitle')}</h1>
                </header>
                <div id="screenContent"></div>
            </div>
        `;

        const content = this.container.querySelector('#screenContent');
        this.currentScreen = new AuthScreen({
            container: content,
            onBack: () => this.showHome(),
            onSignup: async ({ email, password, displayName }) => {
                const result = await authService.signup({ email, password, displayName });
                if (result?.error || !result?.user) {
                    alert(t(onlineErrorToKey(result?.error)));
                    return;
                }
                this.authUser = result.user;
                if (onSuccess) onSuccess();
                else this.showOnlineEntry();
            },
            onLogin: async ({ email, password }) => {
                const result = await authService.login({ email, password });
                if (result?.error || !result?.user) {
                    alert(t(onlineErrorToKey(result?.error)));
                    return;
                }
                this.authUser = result.user;
                if (onSuccess) onSuccess();
                else this.showOnlineEntry();
            }
        });
        this.currentScreen.render();
    }

    async showOnlineEntry() {
        if (!this.authUser) {
            this.showOnlineAuth(() => this.showOnlineEntry());
            return;
        }
        this._cleanup();

        this.container.innerHTML = `
            <div class="container">
                <header>
                    <h1>${t('game.headerTitle')}</h1>
                </header>
                <div id="screenContent"></div>
            </div>
        `;

        const content = this.container.querySelector('#screenContent');
        const reconnectResult = await onlineSession.listReconnectableRooms();
        if (reconnectResult?.error === 'unauthorized') {
            await this._handleLogout();
            return;
        }
        const reconnectRooms = Array.isArray(reconnectResult) ? reconnectResult : [];
        this.currentScreen = new OnlineEntryScreen({
            container: content,
            onBack: () => this.showHome(),
            onCreateRoom: ({ name }) => this._handleCreateRoom(name),
            onJoinRoom: ({ name, roomCode }) => this._handleJoinRoom(name, roomCode),
            onReconnectRoom: (roomCode) => this._handleReconnectRoom(roomCode),
            onLogout: async () => this._handleLogout(),
            reconnectRooms,
            initialName: this.authUser?.displayName || ''
        });
        this.currentScreen.render();
    }

    showOnlineLobby({ roomCode, userId }) {
        this._cleanup();

        this.container.innerHTML = `
            <div class="container">
                <header>
                    <h1>${t('game.headerTitle')}</h1>
                </header>
                <div id="screenContent"></div>
            </div>
        `;

        const content = this.container.querySelector('#screenContent');
        this.currentScreen = new OnlineLobbyScreen({
            container: content,
            roomCode,
            userId,
            onlineSession,
            onBackHome: () => this.showHome(),
            onMatchStarted: ({ roomCode: startedCode, userId: startedUserId }) => this.showOnlineMatch({ roomCode: startedCode, userId: startedUserId })
        });
        this.currentScreen.render();
    }

    async showOnlineMatch({ roomCode, userId }) {
        const room = await onlineSession.getRoom(roomCode);
        if (!room || room?.error) {
            alert(t(onlineErrorToKey(room?.error || 'room_not_found')));
            this.showOnlineEntry();
            return;
        }
        const players = (room.members || []).map((member, index) => ({
            name: member.name,
            color: PLAYER_COLORS[index % PLAYER_COLORS.length],
            totalScore: 0
        }));
        const matchAdapter = new OnlineMatchAdapter({ roomCode, userId });

        this._cleanup();
        this.container.innerHTML = `
            <div class="container">
                <header>
                    <h1>${t('game.headerTitle')}</h1>
                </header>
                <div id="screenContent"></div>
            </div>
        `;

        this.currentGame = new NaprotiGame({
            container: this.container,
            players,
            onlineAdapter: matchAdapter,
            onExit: () => this.showHome()
        });
    }

    async _handleCreateRoom(name) {
        const displayName = (name || '').trim() || this.authUser?.displayName || 'Player';
        const result = await onlineSession.createRoom(displayName);
        if (result.error) {
            alert(t(onlineErrorToKey(result.error)));
            return;
        }
        this.onlineUser = { id: result.member.id, name: displayName };
        this.showOnlineLobby({ roomCode: result.room.code, userId: result.member.id });
    }

    async _handleJoinRoom(name, roomCode) {
        const displayName = (name || '').trim() || this.authUser?.displayName || 'Player';
        const result = await onlineSession.joinRoom(displayName, roomCode);
        if (result.error) {
            alert(t(onlineErrorToKey(result.error)));
            return;
        }
        this.onlineUser = { id: result.member.id, name: displayName };
        this.showOnlineLobby({ roomCode: result.room.code, userId: result.member.id });
    }

    async _handleReconnectRoom(roomCode) {
        const room = await onlineSession.getRoom(roomCode);
        if (!room || room?.error) {
            alert(t('online.errorRoomNotFound'));
            this.showOnlineEntry();
            return;
        }
        const me = (room.members || []).find(member => member.id === this.authUser?.id);
        if (!me) {
            alert(t('auth.errorUnauthorized'));
            this.showOnlineEntry();
            return;
        }
        this.onlineUser = { id: me.id, name: me.name };
        if (room.status === 'started') {
            await this.showOnlineMatch({ roomCode: room.code, userId: me.id });
            return;
        }
        this.showOnlineLobby({ roomCode: room.code, userId: me.id });
    }

    async _handleLogout() {
        await authService.logout();
        this.authUser = null;
        this.onlineUser = null;
        this.showHome();
    }

    showSetup() {
        this._cleanup();

        this.container.innerHTML = `
            <div class="container">
                <header>
                    <h1>${t('game.headerTitle')}</h1>
                </header>
                <div id="screenContent"></div>
            </div>
        `;

        const content = this.container.querySelector('#screenContent');

        this.currentScreen = new SetupScreen({
            container: content,
            onStart: (players) => this.startGame(players),
            onBack: () => this.showHome()
        });

        this.currentScreen.render();
    }

    startGame(players) {
        this._cleanup();

        this.currentGame = new NaprotiGame({
            container: this.container,
            players,
            onExit: () => this.showHome(),
            savedState: null
        });
    }

    resumeGame(savedState) {
        this._cleanup();

        // Remove from active games list (game will re-save itself via autoSave)
        gameHistory.removeActiveGame(savedState.gameId);

        this.currentGame = new NaprotiGame({
            container: this.container,
            players: savedState.players,
            onExit: () => this.showHome(),
            savedState
        });
    }

    // ---- Cleanup ----

    _cleanup() {
        if (this.currentScreen && this.currentScreen.destroy) {
            this.currentScreen.destroy();
        }
        if (this.currentGame && this.currentGame.destroy) {
            this.currentGame.destroy();
        }
        this.currentScreen = null;
        this.currentGame = null;
    }
}

// ---- Bootstrap ----
document.addEventListener('DOMContentLoaded', () => {
    const app = new App();
    app.init();
});
