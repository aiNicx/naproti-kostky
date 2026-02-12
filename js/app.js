/* ========================================
   Naproti Kostky - App Entry Point & Router
   Manages navigation: home -> setup -> game
   Single-game app (Farkle / 10.000)
   ======================================== */

import { NaprotiGame } from './game/NaprotiGame.js';
import { HomeScreen } from './screens/HomeScreen.js';
import { SetupScreen } from './screens/SetupScreen.js';
import { gameHistory } from './services/GameHistoryService.js';
import { t, getLang, onLangChange, getLocale } from './i18n/i18n.js';

// ---- App Controller ----
class App {
    constructor() {
        this.container = document.getElementById('app');
        this.currentScreen = null;
        this.currentGame = null;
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
            onNewGame: () => this.showSetup(),
            onResumeGame: (savedState) => this.resumeGame(savedState)
        });

        this.currentScreen.render();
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
