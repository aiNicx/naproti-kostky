/* ========================================
   Naproti Kostky - HomeScreen
   Cover art, resume, and play button
   ======================================== */

import { gameHistory } from '../services/GameHistoryService.js';

export class HomeScreen {
    /**
     * @param {Object} options
     * @param {HTMLElement} options.container
     * @param {Function} options.onNewGame - callback()
     * @param {Function} options.onResumeGame - callback(savedState)
     */
    constructor({ container, onNewGame, onResumeGame }) {
        this.container = container;
        this.onNewGame = onNewGame;
        this.onResumeGame = onResumeGame;
    }

    render() {
        this.container.innerHTML = '';

        const screen = document.createElement('div');
        screen.className = 'home-screen';

        const activeGames = gameHistory.getActiveGames();

        // Cover art + Logo
        screen.innerHTML = `
            <div class="home-cover">
                <img src="cover.png" alt="Naproti Kostky" />
            </div>
            <div class="home-logo">
                <h2>\uD83C\uDF7A NAPROTI KOSTKY</h2>
                <p>Il gioco dei 10.000 \u2022 Birra, dadi & buona fortuna!</p>
            </div>
        `;

        // Resume banners (suspended games)
        if (activeGames.length > 0) {
            const resumeSection = document.createElement('div');
            resumeSection.className = 'resume-section';

            const resumeTitle = document.createElement('div');
            resumeTitle.className = 'games-section-title';
            resumeTitle.textContent = activeGames.length === 1 ? 'Partita in sospeso' : 'Partite in sospeso';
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
                        <h3>Continua partita</h3>
                        <p>${playerNames}${savedDate ? ' \u2022 ' + savedDate : ''}</p>
                    </div>
                    <div class="resume-banner-actions">
                        <button class="resume-btn" data-action="resume">Riprendi</button>
                        <button class="resume-btn discard" data-action="discard">\u2715</button>
                    </div>
                `;

                resumeEl.querySelector('[data-action="resume"]').addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.onResumeGame(savedGame);
                });

                resumeEl.querySelector('[data-action="discard"]').addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (confirm('Sei sicuro di voler eliminare questa partita salvata?')) {
                        gameHistory.removeActiveGame(savedGame.gameId);
                        this.render();
                    }
                });

                resumeSection.appendChild(resumeEl);
            });

            screen.appendChild(resumeSection);
        }

        // Play button
        const playBtn = document.createElement('button');
        playBtn.className = 'home-play-btn';
        playBtn.innerHTML = '\uD83C\uDFB2 NUOVA PARTITA';
        playBtn.addEventListener('click', () => this.onNewGame());
        screen.appendChild(playBtn);

        // Recent matches
        const recentMatches = gameHistory.getRecentMatches(5);
        if (recentMatches.length > 0) {
            const historySection = document.createElement('div');
            historySection.className = 'history-section';

            const historyTitle = document.createElement('div');
            historyTitle.className = 'history-section-title';
            historyTitle.textContent = 'Ultime partite';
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
                        <div class="history-item-winner-name">${winner ? '\uD83C\uDFC6 ' + winner.name : 'Pareggio'}</div>
                        <div class="history-item-winner-score">${winner ? winner.finalScore + ' pts' : ''}</div>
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
        tagline.textContent = '\uD83C\uDF7B Na zdrav\u00ED! \u2022 Birra, assenzio e buona fortuna!';
        screen.appendChild(tagline);

        this.container.appendChild(screen);
    }

    destroy() {
        this.container.innerHTML = '';
    }
}

export default HomeScreen;
