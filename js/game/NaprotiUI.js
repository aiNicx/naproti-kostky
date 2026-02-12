/* ========================================
   Naproti Kostky - UI Rendering Methods
   Generates HTML for game components.
   ======================================== */

import { gameHistory } from '../services/GameHistoryService.js';

export class NaprotiUI {

    /**
     * Render the players bar showing all players and scores.
     */
    static renderPlayersBar(container, players, currentPlayerIndex, finalRound) {
        container.innerHTML = players.map((p, i) => `
            <div class="player-chip ${i === currentPlayerIndex ? 'active' : ''}" style="border-left-color: ${p.color}">
                ${p.name}
                <span class="score">${p.totalScore}</span>
                ${finalRound && i === currentPlayerIndex ? '<span class="game-final-badge">ULTIMO</span>' : ''}
            </div>
        `).join('');
    }

    /**
     * Render turn info area (turn score, roll count).
     */
    static renderTurnInfo(container, { turnScore, rollCount, turnState, currentPlayer }) {
        const stateLabels = {
            rolling: 'Lancia i dadi!',
            selecting: 'Seleziona i dadi che vuoi tenere',
            confirmed: 'Banca o rilancia!',
            farkle: 'FARKLE! Nessun punto!',
            bank: 'Punti aggiunti al totale!',
            straightAttempt: 'Tentativo di scala...'
        };

        container.innerHTML = `
            <div class="game-turn-header">
                <div class="game-current-player" style="background: ${currentPlayer.color}">
                    ${currentPlayer.name}
                </div>
                <div class="game-roll-count">
                    Lancio #${rollCount}
                </div>
            </div>
            <div class="game-turn-score-area">
                <div class="game-turn-score ${turnScore > 0 ? 'has-points' : ''}">
                    ${turnScore}
                </div>
                <div class="game-turn-label">punti nel turno</div>
            </div>
            <div class="game-turn-state">${stateLabels[turnState] || ''}</div>
        `;
    }

    /**
     * Render scoring hints (available combos).
     */
    static renderScoringHints(container, combos, selectionScore) {
        if (!combos || combos.length === 0) {
            container.innerHTML = '';
            return;
        }

        let html = '<div class="game-hints-title">Combinazioni disponibili:</div><div class="game-hints-list">';
        for (const c of combos) {
            html += `<span class="game-hint-chip">${c.name} <strong>${c.score}</strong></span>`;
        }
        html += '</div>';

        if (selectionScore !== null && selectionScore > 0) {
            html += `<div class="game-selection-score">Selezione: <strong>+${selectionScore}</strong></div>`;
        }

        container.innerHTML = html;
    }

    /**
     * Render match history.
     */
    static renderMatchHistory() {
        const matches = gameHistory.getMatchHistory();

        if (matches.length === 0) {
            return `
                <div class="game-history-empty">
                    Nessuna partita completata ancora.
                </div>
            `;
        }

        let html = '<div class="game-history-list">';
        matches.slice(0, 20).forEach(match => {
            const winner = match.players.find(p => p.isWinner);
            const dateStr = gameHistory.formatDate(match.date);
            html += `
                <div class="game-history-item">
                    <div class="game-history-info">
                        <div class="game-history-date">${dateStr}</div>
                        <div class="game-history-players">${match.players.map(p => p.name).join(', ')}</div>
                    </div>
                    <div class="game-history-result">
                        <div class="game-history-winner">${winner ? '\uD83C\uDFC6 ' + winner.name : 'Pareggio'}</div>
                        <div class="game-history-score">${winner ? winner.finalScore + ' pts' : ''}</div>
                    </div>
                </div>
            `;
        });
        html += '</div>';
        return html;
    }
}

export default NaprotiUI;
