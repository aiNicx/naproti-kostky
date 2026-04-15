/* ========================================
   Naproti Kostky - Game Controller
   State machine managing turns, scoring, game flow.
   Target: 10,000 points.
   ======================================== */

import { DiceEngine } from '../components/dice/DiceEngine.js';
import { DiceRenderer } from '../components/dice/DiceRenderer.js';
import {
    scoreSelection, isFarkle, findScorableDiceIndices,
    detectStraightAttempt, getAvailableCombinations
} from './NaprotiScoring.js';
import { NaprotiUI } from './NaprotiUI.js';
import { gameHistory } from '../services/GameHistoryService.js';
import { ConfettiEffect } from '../components/ConfettiEffect.js';
import { Modal } from '../components/Modal.js';
import { Menu } from '../components/Menu.js';
import { t, getLang, setLang, onLangChange } from '../i18n/i18n.js';
import { onlineErrorToKey } from '../services/onlineErrors.js';
import { PLAYER_COLORS } from '../utils/constants.js';
import {
    TARGET_SCORE,
    MIN_SCORE_3RD_ROLL,
    STRAIGHT_SCORE
} from '../../shared/naprotiRules.js';

const LANGUAGES = [
    { code: 'it', label: 'IT' },
    { code: 'cs', label: 'CS' },
    { code: 'en', label: 'EN' }
];

export class NaprotiGame {
    constructor({ container, players, onExit, savedState = null, onlineAdapter = null }) {
        this.container = container;
        this.onExit = onExit;
        this.gameStartTime = Date.now();
        this.gameId = savedState?.gameId || this._generateGameId();
        this.confetti = new ConfettiEffect();
        this.onlineAdapter = onlineAdapter;
        this.onlineUserId = this.onlineAdapter ? this.onlineAdapter.getCurrentUserId() : null;
        this.onlineRoomCode = this.onlineAdapter ? this.onlineAdapter.getRoomCode() : null;
        this.onlineMatchState = null;
        this.onlineUnsubState = null;
        this.lastOnlineEvent = null;
        this.didShowOnlineWinner = false;
        this._isDestroyed = false;
        this.onlinePendingActions = 0;
        this.onlineActionQueue = Promise.resolve();
        this.onlineNetworkDegraded = false;

        // Players
        this.players = players.map((p, i) => ({
            id: i,
            name: p.name,
            color: p.color,
            totalScore: p.totalScore || 0
        }));

        this.currentPlayerIndex = 0;

        // Turn state
        this.turnScore = 0;
        this.rollCount = 0;
        this.setAsideDice = new Set();
        this.selectedDice = new Set();
        this.turnState = 'idle';
        this.straightAttemptData = null;

        // Final round
        this.finalRound = false;
        this.finalRoundTriggerPlayer = -1;
        this.playersHadFinalTurn = new Set();

        // Dice engine (6 dice, high maxRolls for unlimited rolling)
        this.diceEngine = new DiceEngine({ count: 6, sides: 6, maxRolls: 999 });

        // Build UI
        this._buildUI();

        // Dice renderer
        this.diceRenderer = new DiceRenderer({
            container: this.ui.diceContainer,
            engine: this.diceEngine,
            size: 55,
            animationDuration: 900
        });

        // Wire engine events
        this.diceEngine.on('roll-start', () => this._onRollStart());
        this.diceEngine.on('roll-end', () => this._onRollEnd());

        // Override dice clicks for selection mode
        this._bindDiceClicks();

        // Restore or start fresh
        if (savedState) {
            this._restoreState(savedState);
        } else if (this._isOnlineMode()) {
            this._initOnlineMatch();
        } else {
            this._startTurn();
        }
    }

    _isOnlineMode() {
        return !!this.onlineAdapter;
    }

    _isMyOnlineTurn() {
        if (!this._isOnlineMode()) return true;
        if (!this.onlineMatchState) return false;
        const current = this.onlineMatchState.players?.[this.onlineMatchState.currentPlayerIndex];
        return current?.userId === this.onlineUserId;
    }

    _getPlayerColor(index) {
        return this.players[index]?.color || PLAYER_COLORS[index % PLAYER_COLORS.length];
    }

    _initOnlineMatch() {
        this.turnState = 'rolling';
        this._setHint(t('online.loadingRoom'));
        this.onlineUnsubState = this.onlineAdapter.onStateChange((match) => {
            this._applyOnlineState(match);
        });
        this.onlineAdapter.initialize().then((result) => {
            if (this._isDestroyed) return;
            if (result?.error) {
                this._setHint(t(onlineErrorToKey(result.error)));
            }
        });
    }

    _queueOnlineAction(action, { showError = true } = {}) {
        if (!this._isOnlineMode()) return Promise.resolve(null);

        this.onlineActionQueue = this.onlineActionQueue
            .catch(() => null)
            .then(async () => {
                if (this._isDestroyed) return null;
                this.onlinePendingActions += 1;
                this._updateActionButtons();
                this._setHint(t('online.loadingRoom'));
                try {
                    const result = await action();
                    if (showError && result?.error) {
                        this._setHint(t(onlineErrorToKey(result.error)));
                    }
                    if (!result?.error) {
                        this.onlineNetworkDegraded = false;
                    }
                    // Apply server-confirmed state immediately to avoid waiting for next poll tick.
                    if (!result?.error && result?.match) {
                        this._applyOnlineState(result.match);
                    }
                    return result;
                } catch {
                    this.onlineNetworkDegraded = true;
                    if (showError) {
                        this._setHint(t('online.errorNetwork'));
                    }
                    return { error: 'network_error' };
                } finally {
                    this.onlinePendingActions = Math.max(0, this.onlinePendingActions - 1);
                    if (!this._isDestroyed) {
                        this._updateActionButtons();
                    }
                }
            });

        return this.onlineActionQueue;
    }

    _applyOnlineState(match) {
        if (!match) return;
        this.onlineNetworkDegraded = false;
        this.onlineMatchState = match;
        this.players = (match.players || []).map((player, index) => ({
            id: index,
            userId: player.userId,
            name: player.name,
            color: this._getPlayerColor(index),
            totalScore: player.totalScore || 0
        }));
        this.currentPlayerIndex = match.currentPlayerIndex || 0;
        this.turnScore = match.turnScore || 0;
        this.rollCount = match.rollCount || 0;
        this.setAsideDice = new Set(match.setAsideIndices || []);
        this.selectedDice = new Set(match.selectedIndices || []);
        this.turnState = match.turnState || 'idle';
        this.straightAttemptData = typeof match.straightAttemptMissing === 'number'
            ? { possible: true, missingValue: match.straightAttemptMissing }
            : null;
        this.finalRound = !!match.finalRound;
        this.finalRoundTriggerPlayer = match.finalRoundTriggerPlayer ?? -1;
        this.playersHadFinalTurn = new Set(match.playersHadFinalTurn || []);
        this.diceEngine.values = [...(match.diceValues || [1, 1, 1, 1, 1, 1])];
        this.diceEngine.held = new Array(6).fill(false);
        this.diceEngine.emit('reset', {});

        if (match.lastEvent !== this.lastOnlineEvent) {
            this.lastOnlineEvent = match.lastEvent;
            if (match.lastEvent === 'hot_dice') {
                this._showEventOverlay('game-hotdice-overlay', t('game.hotDiceTitle'), t('game.hotDiceSub'));
            } else if (match.lastEvent === 'farkle') {
                this._showEventOverlay('game-farkle-overlay', t('game.farkleTitle'), t('game.farkleSub'));
            } else if (match.lastEvent === 'forced_farkle') {
                this._showEventOverlay('game-farkle-overlay', t('game.farkleTitle'), t('game.farkle350Sub'));
            }
        }

        this._updateUI();
        this._setHint(this._hintForCurrentState());

        if (match.status === 'finished' && !this.didShowOnlineWinner) {
            this.didShowOnlineWinner = true;
            this._renderOnlineWinner(match);
        }
    }

    _hintForCurrentState() {
        if (this.onlineNetworkDegraded) {
            return t('online.errorNetwork');
        }
        if (this._isOnlineMode() && !this._isMyOnlineTurn()) {
            const current = this.players[this.currentPlayerIndex];
            return `${t('online.currentTurn')}: ${current?.name || '-'}`;
        }
        const hints = {
            idle: t('game.hintStart'),
            selecting: t('game.hintSelect'),
            confirmed: t('game.hintBankOrRoll'),
            farkle: t('game.farkleTitle'),
            rolling: t('game.hintRolling'),
            straightAttempt: t('game.hintRolling')
        };
        return hints[this.turnState] || '';
    }

    _showEventOverlay(className, title, subtitle) {
        if (!this.container) return;
        const isHotDice = className === 'game-hotdice-overlay';
        const titleClass = isHotDice ? 'game-hotdice-text' : 'game-farkle-text';
        const subtitleClass = isHotDice ? 'game-hotdice-sub' : 'game-farkle-sub';
        const overlay = document.createElement('div');
        overlay.className = className;
        overlay.innerHTML = `
            <div class="${titleClass}">${title}</div>
            <div class="${subtitleClass}">${subtitle}</div>
        `;
        this.container.appendChild(overlay);
        setTimeout(() => overlay.remove(), 1600);
    }

    _renderOnlineWinner(match) {
        const players = this.players;
        const winnerIds = match.winnerUserIds || (match.winnerUserId ? [match.winnerUserId] : []);
        const winners = players.filter((player) => winnerIds.includes(player.userId));
        const maxScore = Math.max(...players.map((player) => player.totalScore), 0);
        const winnerName = winners.length > 1 ? `${t('common.draw')}!` : (winners[0]?.name || '-');
        const winnerColor = winners.length === 1 ? winners[0].color : 'var(--primary)';

        this.winnerModal.setContent(`
            <div class="winner-title">${t('game.winnerTitle')}</div>
            <div class="winner-name" style="color: ${winnerColor}">${winnerName}</div>
            <div class="winner-score">${maxScore}</div>
            <div style="font-size: 0.85rem; color: rgba(255,248,225,0.5); margin-bottom: 15px;">${t('common.points')}</div>
            <button class="btn btn-secondary" id="goHomeBtn" style="margin-top:8px;">${t('game.goHome')}</button>
        `);
        this.winnerModal.show();
        this.winnerModal.contentEl.querySelector('#goHomeBtn').addEventListener('click', () => {
            this.winnerModal.hide();
            this.destroy();
            this.onExit();
        });
        this.confetti.fire();
    }

    // ---- Build UI ----

    _buildUI() {
        this.container.innerHTML = '';

        const wrapper = document.createElement('div');
        wrapper.className = 'container';

        wrapper.innerHTML = `
            <header>
                <h1>${t('game.headerTitle')}</h1>
                <button class="menu-btn" id="menuBtn">\u2630</button>
            </header>
        `;

        const gameScreen = document.createElement('div');
        gameScreen.className = 'game-screen';

        gameScreen.innerHTML = `
            <div class="game-layout">
                <div class="players-bar" id="playersBar"></div>
                <div class="game-turn-info" id="turnInfo"></div>
                <div class="game-dice-area">
                    <div id="diceContainer"></div>
                    <div class="game-dice-hint" id="diceHint">${t('game.hintStart')}</div>
                </div>
                <div class="game-scoring-hints" id="scoringHints"></div>
            </div>
            <div class="fixed-action game-actions" id="actionBar">
                <button class="btn btn-action btn-roll" id="rollBtn">${t('game.rollBtn')}</button>
            </div>
        `;

        wrapper.appendChild(gameScreen);
        this.container.appendChild(wrapper);

        // Menu
        this._buildMenu();

        // Rules Modal
        this.rulesModal = new Modal({ id: 'rulesModal' });
        this.rulesModal.render(this.container);
        this.rulesModal.setContent(`
            <div class="winner-title" style="font-size: 1.5rem;">${t('game.rulesTitle')}</div>
            <div style="text-align: left; font-size: 0.85rem; line-height: 1.6; margin: 20px 0; max-height: 55vh; overflow-y: auto; color: var(--light-mid);">
                <strong style="color: var(--primary);">${t('game.rulesObjectiveTitle')}</strong><br>
                ${t('game.rulesObjective')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesTurnTitle')}</strong><br>
                ${t('game.rulesTurn1')}<br>
                ${t('game.rulesTurn2')}<br>
                ${t('game.rulesTurn3')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesFarkleTitle')}</strong><br>
                ${t('game.rulesFarkle')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesHotDiceTitle')}</strong><br>
                ${t('game.rulesHotDice')}<br><br>
                <strong style="color: var(--primary);">${t('game.rules350Title')}</strong><br>
                ${t('game.rules350')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesScoringTitle')}</strong><br>
                ${t('game.rulesScoring')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesPartialTitle')}</strong><br>
                ${t('game.rulesPartial')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesEndTitle')}</strong><br>
                ${t('game.rulesEnd')}
            </div>
            <button class="btn btn-primary" id="closeRulesBtn">${t('game.rulesClose')}</button>
        `);

        // History Modal
        this.historyModal = new Modal({ id: 'historyModal' });
        this.historyModal.render(this.container);

        // Winner Modal
        this.winnerModal = new Modal({ id: 'winnerModal', closeOnOverlayClick: false });
        this.winnerModal.render(this.container);

        // Cache UI refs
        this.ui = {
            diceContainer: gameScreen.querySelector('#diceContainer'),
            diceHint: gameScreen.querySelector('#diceHint'),
            rollBtn: gameScreen.querySelector('#rollBtn'),
            actionBar: gameScreen.querySelector('#actionBar'),
            playersBar: gameScreen.querySelector('#playersBar'),
            turnInfo: gameScreen.querySelector('#turnInfo'),
            scoringHints: gameScreen.querySelector('#scoringHints')
        };

        // Button events
        wrapper.querySelector('#menuBtn').addEventListener('click', () => this.menu.toggle());
        this.ui.actionBar.addEventListener('click', (e) => this._handleActionClick(e));

        // Rules close
        this.rulesModal.contentEl.addEventListener('click', (e) => {
            if (e.target.id === 'closeRulesBtn') this.rulesModal.hide();
        });

        // Language change listener
        this._unsubLang = onLangChange(() => this._refreshLanguage());
    }

    // ---- Menu Builder ----

    _buildMenu() {
        if (this.menu) this.menu.destroy();

        this.menu = new Menu({
            items: [
                { id: 'rules', label: t('game.menuRules') },
                { id: 'history', label: t('game.menuHistory') },
                ...(!this._isOnlineMode() ? [{ id: 'newGame', label: t('game.menuNewGame') }] : []),
                { id: 'home', label: t('game.menuHome'), danger: true }
            ],
            footerHTML: this._buildLangFooterHTML(),
            onItemClick: (id) => this._handleMenuAction(id)
        });
        this.menu.render(this.container);

        // Wire language buttons inside the menu footer
        this.menu.el.querySelectorAll('.lang-btn').forEach(btn => {
            btn.addEventListener('click', () => setLang(btn.dataset.lang));
        });
    }

    _buildLangFooterHTML() {
        const currentLang = getLang();
        return `
            <div class="lang-selector">
                ${LANGUAGES.map(l =>
                    `<button class="lang-btn ${l.code === currentLang ? 'active' : ''}" data-lang="${l.code}">${l.label}</button>`
                ).join('')}
            </div>
        `;
    }

    // ---- Language Refresh ----

    _refreshLanguage() {
        // Rebuild menu with updated labels and lang selector
        this._buildMenu();

        // Update header title
        const h1 = this.container.querySelector('h1');
        if (h1) h1.textContent = t('game.headerTitle');

        // Update rules modal content
        this._refreshRulesModal();

        // Update dynamic UI parts
        this._updateActionButtons();
        this._updateTurnInfo();
        this._updateScoringHints();

        // Re-set hint based on current turn state
        this._setHint(this._hintForCurrentState());
    }

    _refreshRulesModal() {
        this.rulesModal.setContent(`
            <div class="winner-title" style="font-size: 1.5rem;">${t('game.rulesTitle')}</div>
            <div style="text-align: left; font-size: 0.85rem; line-height: 1.6; margin: 20px 0; max-height: 55vh; overflow-y: auto; color: var(--light-mid);">
                <strong style="color: var(--primary);">${t('game.rulesObjectiveTitle')}</strong><br>
                ${t('game.rulesObjective')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesTurnTitle')}</strong><br>
                ${t('game.rulesTurn1')}<br>
                ${t('game.rulesTurn2')}<br>
                ${t('game.rulesTurn3')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesFarkleTitle')}</strong><br>
                ${t('game.rulesFarkle')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesHotDiceTitle')}</strong><br>
                ${t('game.rulesHotDice')}<br><br>
                <strong style="color: var(--primary);">${t('game.rules350Title')}</strong><br>
                ${t('game.rules350')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesScoringTitle')}</strong><br>
                ${t('game.rulesScoring')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesPartialTitle')}</strong><br>
                ${t('game.rulesPartial')}<br><br>
                <strong style="color: var(--primary);">${t('game.rulesEndTitle')}</strong><br>
                ${t('game.rulesEnd')}
            </div>
            <button class="btn btn-primary" id="closeRulesBtn">${t('game.rulesClose')}</button>
        `);
    }

    // ---- Dice Click Override ----

    _bindDiceClicks() {
        this.diceRenderer.scenes.forEach(({ scene }, i) => {
            scene.addEventListener('click', (e) => {
                e.stopImmediatePropagation();
                this._onDiceClick(i);
            }, true);
        });
    }

    _onDiceClick(index) {
        if (this._isOnlineMode()) {
            if (!this._isMyOnlineTurn() || this.turnState !== 'selecting' || this.setAsideDice.has(index)) return;
            this._queueOnlineAction(() => this.onlineAdapter.toggleSelect(index), { showError: false });
            return;
        }
        if (this.turnState !== 'selecting') return;
        if (this.setAsideDice.has(index)) return;

        if (this.selectedDice.has(index)) {
            this.selectedDice.delete(index);
        } else {
            this.selectedDice.add(index);
        }

        this._updateDiceVisuals();
        this._updateSelectionScore();
        this._updateActionButtons();
    }

    // ---- Game Flow ----

    _startTurn() {
        this.turnScore = 0;
        this.rollCount = 0;
        this.setAsideDice = new Set();
        this.selectedDice = new Set();
        this.turnState = 'idle';
        this.straightAttemptData = null;

        this.diceEngine.values = new Array(6).fill(1);
        this.diceEngine.held = new Array(6).fill(false);
        this.diceEngine.rollsLeft = 1;
        this.diceEngine.hasRolled = false;
        this.diceEngine.isRolling = false;
        this.diceEngine.emit('reset', {});

        this._updateUI();
        this._setHint(t('game.hintStart'));
    }

    _rollDice() {
        if (this._isOnlineMode()) {
            if (!this._isMyOnlineTurn()) return;
            this._queueOnlineAction(() => this.onlineAdapter.roll());
            return;
        }
        if (this.diceEngine.isRolling) return;
        if (this.turnState !== 'idle' && this.turnState !== 'confirmed') return;

        this.diceEngine.rollsLeft = 1;
        for (let i = 0; i < 6; i++) {
            this.diceEngine.held[i] = this.setAsideDice.has(i);
        }

        this.selectedDice = new Set();
        this.rollCount++;
        this.turnState = 'rolling';

        this.diceEngine.roll();
    }

    _onRollStart() {
        this._updateActionButtons();
        this._setHint(t('game.hintRolling'));
    }

    _onRollEnd() {
        this.diceEngine.rollsLeft = 0;

        const availableDice = [];
        const availableIndices = [];
        for (let i = 0; i < 6; i++) {
            if (!this.setAsideDice.has(i)) {
                availableDice.push(this.diceEngine.values[i]);
                availableIndices.push(i);
            }
        }

        if (isFarkle(availableDice)) {
            this._handleFarkle();
            return;
        }

        if (availableDice.length === 6) {
            const sa = detectStraightAttempt(availableDice);
            if (sa.possible) {
                this.straightAttemptData = sa;
            } else {
                this.straightAttemptData = null;
            }
        } else {
            this.straightAttemptData = null;
        }

        this.turnState = 'selecting';
        this._updateUI();
        this._setHint(t('game.hintSelect'));
        this._autoSave();
    }

    _handleFarkle() {
        this.turnState = 'farkle';
        this.turnScore = 0;

        const overlay = document.createElement('div');
        overlay.className = 'game-farkle-overlay';
        overlay.innerHTML = `
            <div class="game-farkle-text">${t('game.farkleTitle')}</div>
            <div class="game-farkle-sub">${t('game.farkleSub')}</div>
        `;
        this.container.appendChild(overlay);

        setTimeout(() => {
            overlay.remove();
            this._nextPlayer();
        }, 2000);
    }

    _handleForcedFarkle() {
        this.turnState = 'farkle';
        this.turnScore = 0;

        const overlay = document.createElement('div');
        overlay.className = 'game-farkle-overlay';
        overlay.innerHTML = `
            <div class="game-farkle-text">${t('game.farkleTitle')}</div>
            <div class="game-farkle-sub">${t('game.farkle350Sub')}</div>
        `;
        this.container.appendChild(overlay);

        setTimeout(() => {
            overlay.remove();
            this._nextPlayer();
        }, 2000);
    }

    _confirmSelection() {
        if (this._isOnlineMode()) {
            if (!this._isMyOnlineTurn()) return;
            this._queueOnlineAction(() => this.onlineAdapter.confirm());
            return;
        }
        if (this.turnState !== 'selecting') return;
        if (this.selectedDice.size === 0) return;

        const selectedValues = [];
        for (const idx of this.selectedDice) {
            selectedValues.push(this.diceEngine.values[idx]);
        }

        const score = scoreSelection(selectedValues);
        if (score === null) return;

        this.turnScore += score;

        for (const idx of this.selectedDice) {
            this.setAsideDice.add(idx);
        }
        this.selectedDice = new Set();

        if (this.setAsideDice.size >= 6) {
            this._handleHotDice();
            return;
        }

        if (this.rollCount >= 3 && this.turnScore < MIN_SCORE_3RD_ROLL) {
            this._handleForcedFarkle();
            return;
        }

        this.turnState = 'confirmed';
        this._updateUI();
        this._setHint(t('game.hintBankOrRoll'));
        this._autoSave();
    }

    _handleHotDice() {
        const overlay = document.createElement('div');
        overlay.className = 'game-hotdice-overlay';
        overlay.innerHTML = `
            <div class="game-hotdice-text">${t('game.hotDiceTitle')}</div>
            <div class="game-hotdice-sub">${t('game.hotDiceSub')}</div>
        `;
        this.container.appendChild(overlay);

        this.setAsideDice = new Set();

        setTimeout(() => {
            overlay.remove();
            this.diceEngine.values = new Array(6).fill(1);
            this.diceEngine.held = new Array(6).fill(false);
            this.diceEngine.rollsLeft = 1;
            this.diceEngine.hasRolled = false;
            this.diceEngine.emit('reset', {});

            this.turnState = 'confirmed';
            this._updateUI();
            this._setHint(t('game.hintHotDice'));
            this._autoSave();
        }, 1800);
    }

    _bank() {
        if (this._isOnlineMode()) {
            if (!this._isMyOnlineTurn()) return;
            this._queueOnlineAction(() => this.onlineAdapter.bank());
            return;
        }
        if (this.turnState !== 'confirmed') return;
        if (this.turnScore < MIN_SCORE_3RD_ROLL) return;

        const p = this.players[this.currentPlayerIndex];
        p.totalScore += this.turnScore;

        if (p.totalScore >= TARGET_SCORE && !this.finalRound) {
            this.finalRound = true;
            this.finalRoundTriggerPlayer = this.currentPlayerIndex;
        }

        this._autoSave();
        this._nextPlayer();
    }

    _attemptStraight() {
        if (this._isOnlineMode()) {
            if (!this._isMyOnlineTurn()) return;
            this._queueOnlineAction(() => this.onlineAdapter.straight());
            return;
        }
        if (!this.straightAttemptData || this.turnState !== 'selecting') return;

        this.turnState = 'straightAttempt';

        const missingVal = this.straightAttemptData.missingValue;
        const values = this.diceEngine.getValues();

        const freq = {};
        for (const v of values) freq[v] = (freq[v] || 0) + 1;
        const dupVal = Object.keys(freq).map(Number).find(v => freq[v] === 2);

        let keptDupIdx = -1;
        for (let i = 0; i < 6; i++) {
            if (values[i] === dupVal && keptDupIdx === -1) {
                keptDupIdx = i;
            } else {
                this.setAsideDice.add(i);
            }
        }

        this.selectedDice = new Set();
        this._updateDiceVisuals();

        this.diceEngine.held = new Array(6).fill(false);
        for (let i = 0; i < 6; i++) {
            this.diceEngine.held[i] = this.setAsideDice.has(i);
        }
        this.diceEngine.rollsLeft = 1;
        this.rollCount++;

        const straightHandler = () => {
            this.diceEngine.off('roll-end', straightHandler);
            this.diceEngine.rollsLeft = 0;

            const newVal = this.diceEngine.values[keptDupIdx];
            if (newVal === missingVal) {
                this.turnScore += STRAIGHT_SCORE;
                this.setAsideDice = new Set([0, 1, 2, 3, 4, 5]);
                this.straightAttemptData = null;
                this._handleHotDice();
            } else {
                this.straightAttemptData = null;
                this._handleFarkle();
            }
        };

        this.diceEngine.on('roll-end', straightHandler);
        this.diceEngine.roll();

        this._setHint(t('game.hintStraight', { val: missingVal }));
    }

    _nextPlayer() {
        if (this.finalRound) {
            this.playersHadFinalTurn.add(this.currentPlayerIndex);

            const allDone = this.players.every((_, i) =>
                i === this.finalRoundTriggerPlayer || this.playersHadFinalTurn.has(i)
            );

            if (allDone) {
                this._endGame();
                return;
            }
        }

        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;

        if (this.finalRound && this.currentPlayerIndex === this.finalRoundTriggerPlayer) {
            this.playersHadFinalTurn.add(this.currentPlayerIndex);
            this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;

            const allDone = this.players.every((_, i) =>
                i === this.finalRoundTriggerPlayer || this.playersHadFinalTurn.has(i)
            );
            if (allDone) {
                this._endGame();
                return;
            }
        }

        this._startTurn();
        this._autoSave();
    }

    _endGame() {
        let maxScore = -1;
        let winners = [];

        this.players.forEach(p => {
            if (p.totalScore > maxScore) {
                maxScore = p.totalScore;
                winners = [p];
            } else if (p.totalScore === maxScore) {
                winners.push(p);
            }
        });

        const duration = Math.round((Date.now() - this.gameStartTime) / 1000);
        gameHistory.addMatchToHistory({
            gameType: 'naproti-kostky',
            players: this.players.map(p => ({
                name: p.name,
                finalScore: p.totalScore,
                isWinner: winners.includes(p)
            })),
            duration
        });

        this.players.forEach(p => {
            gameHistory.updatePlayerProfile(p.name, p.color, {
                score: p.totalScore,
                isWinner: winners.includes(p)
            });
        });

        gameHistory.removeActiveGame(this.gameId);

        const winnerName = winners.length > 1 ? (t('common.draw') + '!') : winners[0].name;
        const winnerColor = winners.length === 1 ? winners[0].color : 'var(--primary)';

        this.winnerModal.setContent(`
            <div class="winner-title">${t('game.winnerTitle')}</div>
            <div class="winner-name" style="color: ${winnerColor}">${winnerName}</div>
            <div class="winner-score">${maxScore}</div>
            <div style="font-size: 0.85rem; color: rgba(255,248,225,0.5); margin-bottom: 15px;">${t('common.points')}</div>
            <button class="btn btn-primary" id="playAgainBtn">${t('game.playAgain')}</button>
            <button class="btn btn-secondary" id="goHomeBtn" style="margin-top:8px;">${t('game.goHome')}</button>
        `);
        this.winnerModal.show();

        this.winnerModal.contentEl.querySelector('#playAgainBtn').addEventListener('click', () => {
            this.winnerModal.hide();
            this._restartGame();
        });
        this.winnerModal.contentEl.querySelector('#goHomeBtn').addEventListener('click', () => {
            this.winnerModal.hide();
            this.destroy();
            this.onExit();
        });

        this.confetti.fire();
    }

    _restartGame() {
        this.gameId = this._generateGameId();
        this.players.forEach(p => { p.totalScore = 0; });
        this.currentPlayerIndex = 0;
        this.gameStartTime = Date.now();
        this.finalRound = false;
        this.finalRoundTriggerPlayer = -1;
        this.playersHadFinalTurn = new Set();
        this._startTurn();
    }

    // ---- UI Updates ----

    _updateUI() {
        this._updatePlayersBar();
        this._updateTurnInfo();
        this._updateDiceVisuals();
        this._updateScoringHints();
        this._updateActionButtons();
    }

    _updatePlayersBar() {
        NaprotiUI.renderPlayersBar(
            this.ui.playersBar,
            this.players,
            this.currentPlayerIndex,
            this.finalRound
        );
    }

    _updateTurnInfo() {
        NaprotiUI.renderTurnInfo(this.ui.turnInfo, {
            turnScore: this.turnScore,
            rollCount: this.rollCount,
            turnState: this.turnState,
            currentPlayer: this.players[this.currentPlayerIndex]
        });
    }

    _updateDiceVisuals() {
        this.diceRenderer.scenes.forEach(({ scene }, i) => {
            scene.classList.remove('game-selected', 'game-aside', 'game-scorable', 'game-not-scorable');

            if (this.setAsideDice.has(i)) {
                scene.classList.add('game-aside');
            } else if (this.selectedDice.has(i)) {
                scene.classList.add('game-selected');
            } else if (this.turnState === 'selecting') {
                const availableDice = [];
                const availableIndices = [];
                for (let j = 0; j < 6; j++) {
                    if (!this.setAsideDice.has(j)) {
                        availableDice.push(this.diceEngine.values[j]);
                        availableIndices.push(j);
                    }
                }
                const scorable = findScorableDiceIndices(availableDice, availableIndices);
                if (scorable.has(i)) {
                    scene.classList.add('game-scorable');
                } else {
                    scene.classList.add('game-not-scorable');
                }
            }
        });
    }

    _updateScoringHints() {
        if (this.turnState !== 'selecting') {
            this.ui.scoringHints.innerHTML = '';

            if (this.turnState === 'confirmed' && this.rollCount >= 2 && this.turnScore < MIN_SCORE_3RD_ROLL) {
                this.ui.scoringHints.innerHTML = `
                    <div class="game-warning-350">
                        ${t('game.warning350')}
                        ${t('game.warning350current', { score: this.turnScore })}
                    </div>
                `;
            }
            return;
        }

        const availableDice = [];
        for (let i = 0; i < 6; i++) {
            if (!this.setAsideDice.has(i)) {
                availableDice.push(this.diceEngine.values[i]);
            }
        }

        const combos = getAvailableCombinations(availableDice);
        const selScore = this._getSelectionScore();

        NaprotiUI.renderScoringHints(this.ui.scoringHints, combos, selScore);
    }

    _updateSelectionScore() {
        this._updateScoringHints();
    }

    _getSelectionScore() {
        if (this.selectedDice.size === 0) return null;
        const selectedValues = [];
        for (const idx of this.selectedDice) {
            selectedValues.push(this.diceEngine.values[idx]);
        }
        return scoreSelection(selectedValues);
    }

    _updateActionButtons() {
        const bar = this.ui.actionBar;
        const onlineLocked = this._isOnlineMode() && !this._isMyOnlineTurn();
        const finishedOnline = this._isOnlineMode() && this.onlineMatchState?.status === 'finished';
        const onlineBusy = this._isOnlineMode() && this.onlinePendingActions > 0;
        const disabledAttr = onlineLocked || finishedOnline || onlineBusy ? 'disabled' : '';

        if (onlineLocked) {
            bar.innerHTML = `<button class="btn btn-action btn-roll" disabled>${t('online.currentTurn')}: ${this.players[this.currentPlayerIndex]?.name || '-'}</button>`;
            return;
        }
        if (finishedOnline) {
            bar.innerHTML = `<button class="btn btn-action" disabled>${t('game.winnerTitle')}</button>`;
            return;
        }

        switch (this.turnState) {
            case 'idle':
                bar.innerHTML = `<button class="btn btn-action btn-roll" data-action="roll" ${disabledAttr}>${t('game.rollBtn')}</button>`;
                break;

            case 'rolling':
            case 'straightAttempt':
                bar.innerHTML = `<button class="btn btn-action btn-roll" disabled>${t('game.rollingBtn')}</button>`;
                break;

            case 'selecting': {
                const selScore = this._getSelectionScore();
                const isValid = selScore !== null && selScore > 0;
                let html = `<button class="btn btn-confirm" data-action="confirm" ${isValid ? disabledAttr : 'disabled'}>
                    ${selScore ? t('game.confirmBtn', { score: selScore }) : t('game.confirmBtnBase')}
                </button>`;

                if (this.straightAttemptData) {
                    html += `<button class="btn game-straight-btn" data-action="straight" ${disabledAttr}>
                        ${t('game.straightBtn', { val: this.straightAttemptData.missingValue })}
                    </button>`;
                }
                bar.innerHTML = html;
                break;
            }

            case 'confirmed': {
                const remaining = 6 - this.setAsideDice.size;
                const canBank = this.turnScore >= MIN_SCORE_3RD_ROLL;
                bar.innerHTML = `
                    <button class="btn btn-bank" data-action="bank" ${canBank ? disabledAttr : 'disabled'}>${t('game.bankBtn', { score: this.turnScore })}</button>
                    <button class="btn btn-roll" data-action="roll" ${disabledAttr}>${t('game.rerollBtn', { n: remaining })}</button>
                `;
                break;
            }

            case 'farkle':
                bar.innerHTML = `<button class="btn btn-action" disabled>${t('game.farkleBtn')}</button>`;
                break;

            default:
                bar.innerHTML = '';
        }
    }

    _setHint(text) {
        if (this.ui.diceHint) {
            this.ui.diceHint.textContent = text;
        }
    }

    _handleActionClick(e) {
        const btn = e.target.closest('[data-action]');
        if (!btn || btn.disabled) return;
        if (this._isOnlineMode() && (!this._isMyOnlineTurn() || this.onlinePendingActions > 0)) return;

        const action = btn.dataset.action;
        switch (action) {
            case 'roll': this._rollDice(); break;
            case 'confirm': this._confirmSelection(); break;
            case 'bank': this._bank(); break;
            case 'straight': this._attemptStraight(); break;
        }
    }

    // ---- Menu Actions ----

    _handleMenuAction(id) {
        switch (id) {
            case 'rules':
                this.rulesModal.show();
                break;
            case 'history':
                this.historyModal.setContent(`
                    <div class="winner-title" style="font-size: 1.5rem;">${t('game.historyTitle')}</div>
                    <div style="margin: 15px 0;">
                        ${NaprotiUI.renderMatchHistory()}
                    </div>
                    <button class="btn btn-primary" id="closeHistoryBtn">${t('common.close')}</button>
                `);
                this.historyModal.show();
                this.historyModal.contentEl.querySelector('#closeHistoryBtn')
                    .addEventListener('click', () => this.historyModal.hide());
                break;
            case 'newGame':
                if (this._isOnlineMode()) {
                    return;
                }
                if (confirm(t('game.confirmNewGame'))) {
                    gameHistory.removeActiveGame(this.gameId);
                    this._restartGame();
                }
                break;
            case 'home':
                if (confirm(t('game.confirmGoHome'))) {
                    this._autoSave();
                    this.destroy();
                    this.onExit();
                }
                break;
        }
    }

    // ---- Save/Restore ----

    _autoSave() {
        if (this._isOnlineMode()) return;
        gameHistory.saveActiveGame({
            gameId: this.gameId,
            gameType: 'naproti-kostky',
            players: this.players.map(p => ({
                name: p.name,
                color: p.color,
                totalScore: p.totalScore
            })),
            currentPlayerIndex: this.currentPlayerIndex,
            turnScore: this.turnScore,
            rollCount: this.rollCount,
            setAsideDice: [...this.setAsideDice],
            selectedDice: [...this.selectedDice],
            turnState: this.turnState,
            finalRound: this.finalRound,
            finalRoundTriggerPlayer: this.finalRoundTriggerPlayer,
            playersHadFinalTurn: [...this.playersHadFinalTurn],
            dice: this.diceEngine.getState(),
            gameStartTime: this.gameStartTime
        });
    }

    _generateGameId() {
        return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
    }

    _restoreState(state) {
        this.players = state.players.map((p, i) => ({
            id: i,
            name: p.name,
            color: p.color,
            totalScore: p.totalScore || 0
        }));
        this.currentPlayerIndex = state.currentPlayerIndex;
        this.gameStartTime = state.gameStartTime || Date.now();

        this.turnScore = state.turnScore || 0;
        this.rollCount = state.rollCount || 0;
        this.setAsideDice = new Set(state.setAsideDice || []);
        this.selectedDice = new Set(state.selectedDice || []);
        this.turnState = state.turnState || 'idle';

        this.finalRound = state.finalRound || false;
        this.finalRoundTriggerPlayer = state.finalRoundTriggerPlayer ?? -1;
        this.playersHadFinalTurn = new Set(state.playersHadFinalTurn || []);

        if (state.dice) {
            this.diceEngine.restoreState(state.dice);
        }
        this.diceEngine.rollsLeft = 0;

        this._updateUI();

        const hints = {
            idle: t('game.hintStart'),
            selecting: t('game.hintSelect'),
            confirmed: t('game.hintBankOrRoll'),
            farkle: t('game.farkleTitle')
        };
        this._setHint(hints[this.turnState] || '');
    }

    // ---- Cleanup ----

    destroy() {
        this._isDestroyed = true;
        if (this._unsubLang) this._unsubLang();
        if (this.onlineUnsubState) this.onlineUnsubState();
        if (this.onlineAdapter) this.onlineAdapter.destroy();
        if (this.diceRenderer) this.diceRenderer.destroy();
        if (this.menu) this.menu.destroy();
        if (this.rulesModal) this.rulesModal.destroy();
        if (this.historyModal) this.historyModal.destroy();
        if (this.winnerModal) this.winnerModal.destroy();
        this.container.innerHTML = '';
    }
}

export default NaprotiGame;
