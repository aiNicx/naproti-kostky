/* ========================================
   Naproti Kostky - HomeScreen
  Cover art, resume, and mode selection
   ======================================== */

import { gameHistory } from '../services/GameHistoryService.js';
import { t, getLang, setLang, onLangChange } from '../i18n/i18n.js';

const LANGUAGES = [
    { code: 'it', label: 'IT' },
    { code: 'cs', label: 'CS' },
    { code: 'en', label: 'EN' }
];

export class HomeScreen {
    /**
     * @param {Object} options
     * @param {HTMLElement} options.container
     * @param {Function} options.onOfflineGame - callback()
     * @param {Function} options.onOnlineGame - callback()
     * @param {Function} options.onResumeGame - callback(savedState)
     */
    constructor({ container, onOfflineGame, onOnlineGame, onResumeGame }) {
        this.container = container;
        this.onOfflineGame = onOfflineGame;
        this.onOnlineGame = onOnlineGame;
        this.onResumeGame = onResumeGame;

        // Re-render on language change
        this._unsubLang = onLangChange(() => this.render());
    }

    render() {
        this.container.innerHTML = '';

        const screen = document.createElement('div');
        screen.className = 'home-screen';

        const activeGames = gameHistory.getActiveGames();
        const currentLang = getLang();

        // Language selector
        const langHTML = `
            <div class="lang-selector">
                ${LANGUAGES.map(l =>
                    `<button class="lang-btn ${l.code === currentLang ? 'active' : ''}" data-lang="${l.code}">${l.label}</button>`
                ).join('')}
            </div>
        `;

        // Cover art + Logo
        screen.innerHTML = `
            ${langHTML}
            <div class="home-cover">
                <img src="cover.png" alt="Naproti Kostky" />
            </div>
            <div class="home-logo">
                <h2>${t('home.title')}</h2>
                <p>${t('home.subtitle')}</p>
            </div>
        `;

        // Language selector events
        screen.querySelectorAll('.lang-btn').forEach(btn => {
            btn.addEventListener('click', () => setLang(btn.dataset.lang));
        });

        // Resume banners (suspended games)
        if (activeGames.length > 0) {
            const resumeSection = document.createElement('div');
            resumeSection.className = 'resume-section';

            const resumeTitle = document.createElement('div');
            resumeTitle.className = 'games-section-title';
            resumeTitle.textContent = activeGames.length === 1
                ? t('home.suspendedOne')
                : t('home.suspendedMany');
            resumeSection.appendChild(resumeTitle);

            activeGames.forEach(savedGame => {
                const resumeEl = document.createElement('div');
                resumeEl.className = 'resume-banner';
                const playerNames = savedGame.players.map(p => p.name).join(', ');
                const savedDate = savedGame.savedAt
                    ? gameHistory.formatDate(savedGame.savedAt)
                    : '';

                resumeEl.innerHTML = `
                    <div class="resume-banner-icon">\u25B6\uFE0F</div>
                    <div class="resume-banner-text">
                        <h3>${t('home.continue')}</h3>
                        <p>${playerNames}${savedDate ? ' \u2022 ' + savedDate : ''}</p>
                    </div>
                    <div class="resume-banner-actions">
                        <button class="resume-btn" data-action="resume">${t('home.resume')}</button>
                        <button class="resume-btn discard" data-action="discard">\u2715</button>
                    </div>
                `;

                resumeEl.querySelector('[data-action="resume"]').addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.onResumeGame(savedGame);
                });

                resumeEl.querySelector('[data-action="discard"]').addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (confirm(t('home.confirmDelete'))) {
                        gameHistory.removeActiveGame(savedGame.gameId);
                        this.render();
                    }
                });

                resumeSection.appendChild(resumeEl);
            });

            screen.appendChild(resumeSection);
        }

        // Mode buttons
        const modeWrap = document.createElement('div');
        modeWrap.className = 'home-mode-buttons';
        modeWrap.innerHTML = `
            <button class="home-play-btn" id="offlineBtn">${t('home.playOffline')}</button>
            <button class="home-online-btn" id="onlineBtn">${t('home.playOnline')}</button>
        `;
        modeWrap.querySelector('#offlineBtn').addEventListener('click', () => this.onOfflineGame());
        modeWrap.querySelector('#onlineBtn').addEventListener('click', () => this.onOnlineGame());
        screen.appendChild(modeWrap);

        // Recent matches
        const recentMatches = gameHistory.getRecentMatches(5);
        if (recentMatches.length > 0) {
            const historySection = document.createElement('div');
            historySection.className = 'history-section';

            const historyTitle = document.createElement('div');
            historyTitle.className = 'history-section-title';
            historyTitle.textContent = t('home.recentMatches');
            historySection.appendChild(historyTitle);

            const historyList = document.createElement('div');
            historyList.className = 'history-list';

            recentMatches.forEach(match => {
                const winner = match.players.find(p => p.isWinner);
                const item = document.createElement('div');
                item.className = 'history-item';
                item.innerHTML = `
                    <div class="history-item-info">
                        <div class="history-item-date">${gameHistory.formatDate(match.date)}</div>
                        <div class="history-item-players">${match.players.map(p => p.name).join(', ')}</div>
                    </div>
                    <div class="history-item-winner">
                        <div class="history-item-winner-name">${winner ? '\uD83C\uDFC6 ' + winner.name : t('common.draw')}</div>
                        <div class="history-item-winner-score">${winner ? winner.finalScore + ' ' + t('common.pts') : ''}</div>
                    </div>
                `;
                historyList.appendChild(item);
            });

            historySection.appendChild(historyList);
            screen.appendChild(historySection);
        }

        // Tagline
        const tagline = document.createElement('div');
        tagline.className = 'home-tagline';
        tagline.textContent = t('home.tagline');
        screen.appendChild(tagline);

        this.container.appendChild(screen);
    }

    destroy() {
        if (this._unsubLang) this._unsubLang();
        this.container.innerHTML = '';
    }
}

export default HomeScreen;
