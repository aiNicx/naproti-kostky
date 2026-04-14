/* ========================================
   Naproti Kostky - App Entry Point & Router
   Manages navigation: home -> setup -> game
   Single-game app (Farkle / 10.000)
   ======================================== */

import { NaprotiGame } from './game/NaprotiGame.js';
import { HomeScreen } from './screens/HomeScreen.js';
import { SetupScreen } from './screens/SetupScreen.js';
import { OnlineEntryScreen } from './screens/OnlineEntryScreen.js';
import { OnlineLobbyScreen } from './screens/OnlineLobbyScreen.js';
import { gameHistory } from './services/GameHistoryService.js';
import { onlineSession } from './services/OnlineSessionService.js';
import { t, getLang, onLangChange, getLocale } from './i18n/i18n.js';

// ---- App Controller ----
class App {
    constructor() {
        this.container = document.getElementById('app');
        this.currentScreen = null;
        this.currentGame = null;
        this.onlineUser = null;
    }

    init() {
        // Set initial document language and title
        this._updateDocumentLang();

        // Re-apply on language change
        this._unsubLang = onLangChange(() => {
            this._updateDocumentLang();
        });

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
            onOnlineGame: () => this.showOnlineEntry(),
            onResumeGame: (savedState) => this.resumeGame(savedState)
        });

        this.currentScreen.render();
    }

    showOnlineEntry() {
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
        this.currentScreen = new OnlineEntryScreen({
            container: content,
            onBack: () => this.showHome(),
            onCreateRoom: ({ name }) => this._handleCreateRoom(name),
            onJoinRoom: ({ name, roomCode }) => this._handleJoinRoom(name, roomCode)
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
            onBackHome: () => this.showHome()
        });
        this.currentScreen.render();
    }

    async _handleCreateRoom(name) {
        const result = await onlineSession.createRoom(name);
        if (result.error) {
            alert(t('online.errorGeneric'));
            return;
        }
        this.onlineUser = { id: result.member.id, name };
        this.showOnlineLobby({ roomCode: result.room.code, userId: result.member.id });
    }

    async _handleJoinRoom(name, roomCode) {
        const result = await onlineSession.joinRoom(name, roomCode);
        if (result.error === 'room_not_found') {
            alert(t('online.errorRoomNotFound'));
            return;
        }
        if (result.error) {
            alert(t('online.errorGeneric'));
            return;
        }
        this.onlineUser = { id: result.member.id, name };
        this.showOnlineLobby({ roomCode: result.room.code, userId: result.member.id });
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
