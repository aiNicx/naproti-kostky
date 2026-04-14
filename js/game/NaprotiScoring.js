/* ========================================
   Naproti Kostky - Pure Scoring Logic
   No DOM dependencies. All functions are pure.
   ======================================== */

import { t } from '../i18n/i18n.js';

/**
 * Scoring constants for Naproti Kostky (Farkle rules).
 * Three-of-a-kind base values: 1s = 1000, others = value * 100.
 * Multiples scale: 4-of-a-kind = 2x, 5-of-a-kind = 4x, 6-of-a-kind = 8x.
 */
const TRIPLE_BASE = { 1: 1000, 2: 200, 3: 300, 4: 400, 5: 500, 6: 600 };
const SINGLE_SCORES = { 1: 100, 5: 50 };
const STRAIGHT_SCORE = 1000;
const THREE_PAIRS_SCORE = 1000;

function getTwoTripletsScore(freq) {
    let score = 0;
    for (let val = 1; val <= 6; val++) {
        if (freq[val] === 3) {
            score += TRIPLE_BASE[val];
        }
    }
    return score;
}

// ---- Utility ----

function countFrequency(dice) {
    const freq = {};
    for (const v of dice) {
        freq[v] = (freq[v] || 0) + 1;
    }
    return freq;
}

// ---- Scoring ----

export function scoreSelection(selectedDice) {
    if (!selectedDice || selectedDice.length === 0) return null;

    const freq = countFrequency(selectedDice);
    let score = 0;
    const remaining = { ...freq };

    // --- Check special 6-dice combos first ---
    if (selectedDice.length === 6) {
        if ([1, 2, 3, 4, 5, 6].every(v => remaining[v] === 1)) {
            return STRAIGHT_SCORE;
        }
        const pairs = Object.values(remaining).filter(c => c === 2);
        if (pairs.length === 3) {
            return THREE_PAIRS_SCORE;
        }
        const triplets = Object.values(remaining).filter(c => c === 3);
        if (triplets.length === 2) {
            return getTwoTripletsScore(remaining);
        }
    }

    // --- Extract multiples (6, 5, 4, 3 of a kind) ---
    for (let val = 1; val <= 6; val++) {
        const count = remaining[val] || 0;
        if (count >= 6) {
            score += TRIPLE_BASE[val] * 8;
            remaining[val] -= 6;
        } else if (count >= 5) {
            score += TRIPLE_BASE[val] * 4;
            remaining[val] -= 5;
        } else if (count >= 4) {
            score += TRIPLE_BASE[val] * 2;
            remaining[val] -= 4;
        } else if (count >= 3) {
            score += TRIPLE_BASE[val];
            remaining[val] -= 3;
        }
    }

    // --- Remaining dice: only 1s and 5s are valid ---
    for (let val = 1; val <= 6; val++) {
        const count = remaining[val] || 0;
        if (count > 0) {
            if (SINGLE_SCORES[val]) {
                score += SINGLE_SCORES[val] * count;
                remaining[val] = 0;
            } else {
                return null;
            }
        }
    }

    return score > 0 ? score : null;
}

export function isFarkle(dice) {
    if (!dice || dice.length === 0) return true;

    if (dice.includes(1) || dice.includes(5)) return false;

    const freq = countFrequency(dice);

    for (const count of Object.values(freq)) {
        if (count >= 3) return false;
    }

    if (dice.length === 6 && [1, 2, 3, 4, 5, 6].every(v => freq[v] === 1)) {
        return false;
    }

    if (dice.length === 6) {
        const pairs = Object.values(freq).filter(c => c === 2);
        if (pairs.length === 3) return false;
    }

    return true;
}

export function findScorableDiceIndices(dice, indices) {
    const scorable = new Set();
    const freq = countFrequency(dice);

    for (let i = 0; i < dice.length; i++) {
        if (dice[i] === 1 || dice[i] === 5) {
            scorable.add(indices[i]);
        }
    }

    for (let val = 1; val <= 6; val++) {
        if ((freq[val] || 0) >= 3) {
            for (let i = 0; i < dice.length; i++) {
                if (dice[i] === val) scorable.add(indices[i]);
            }
        }
    }

    if (dice.length === 6) {
        if ([1, 2, 3, 4, 5, 6].every(v => freq[v] === 1)) {
            indices.forEach(idx => scorable.add(idx));
        }
        const pairs = Object.values(freq).filter(c => c === 2);
        if (pairs.length === 3) {
            indices.forEach(idx => scorable.add(idx));
        }
        const triplets = Object.values(freq).filter(c => c === 3);
        if (triplets.length === 2) {
            indices.forEach(idx => scorable.add(idx));
        }
    }

    return scorable;
}

export function describeSelection(selectedDice) {
    if (!selectedDice || selectedDice.length === 0) return [];

    const freq = countFrequency(selectedDice);
    const breakdown = [];
    const remaining = { ...freq };

    if (selectedDice.length === 6) {
        if ([1, 2, 3, 4, 5, 6].every(v => remaining[v] === 1)) {
            return [{ name: t('scoring.straight'), score: STRAIGHT_SCORE }];
        }
        const pairs = Object.values(remaining).filter(c => c === 2);
        if (pairs.length === 3) {
            return [{ name: t('scoring.threePairs'), score: THREE_PAIRS_SCORE }];
        }
        const triplets = Object.values(remaining).filter(c => c === 3);
        if (triplets.length === 2) {
            const vals = Object.keys(remaining).filter(v => remaining[v] === 3);
            return [{
                name: t('scoring.twoTriples', { vals: vals.join(' ' + t('common.and') + ' ') }),
                score: getTwoTripletsScore(remaining)
            }];
        }
    }

    for (let val = 1; val <= 6; val++) {
        const count = remaining[val] || 0;
        if (count >= 6) {
            breakdown.push({ name: t('scoring.sixOfKind', { val }), score: TRIPLE_BASE[val] * 8 });
            remaining[val] -= 6;
        } else if (count >= 5) {
            breakdown.push({ name: t('scoring.fiveOfKind', { val }), score: TRIPLE_BASE[val] * 4 });
            remaining[val] -= 5;
        } else if (count >= 4) {
            breakdown.push({ name: t('scoring.fourOfKind', { val }), score: TRIPLE_BASE[val] * 2 });
            remaining[val] -= 4;
        } else if (count >= 3) {
            breakdown.push({ name: t('scoring.triple', { val }), score: TRIPLE_BASE[val] });
            remaining[val] -= 3;
        }
    }

    for (let val = 1; val <= 6; val++) {
        const count = remaining[val] || 0;
        if (count > 0) {
            if (SINGLE_SCORES[val]) {
                for (let i = 0; i < count; i++) {
                    breakdown.push({
                        name: val === 1 ? t('scoring.single1') : t('scoring.single5'),
                        score: SINGLE_SCORES[val]
                    });
                }
                remaining[val] = 0;
            }
        }
    }

    return breakdown;
}

export function detectStraightAttempt(dice) {
    if (dice.length !== 6) return { possible: false, missingValue: null };

    const freq = countFrequency(dice);
    const uniqueVals = Object.keys(freq).map(Number);

    if (uniqueVals.length !== 5) return { possible: false, missingValue: null };

    const allInRange = uniqueVals.every(v => v >= 1 && v <= 6);
    if (!allInRange) return { possible: false, missingValue: null };

    const missing = [1, 2, 3, 4, 5, 6].find(v => !freq[v]);
    const hasDuplicate = Object.values(freq).some(c => c === 2);

    if (missing !== undefined && hasDuplicate) {
        return { possible: true, missingValue: missing };
    }

    return { possible: false, missingValue: null };
}

export function getAvailableCombinations(dice) {
    if (!dice || dice.length === 0) return [];

    const freq = countFrequency(dice);
    const combos = [];

    if (dice.length === 6) {
        if ([1, 2, 3, 4, 5, 6].every(v => freq[v] === 1)) {
            combos.push({ name: t('scoring.straight'), score: STRAIGHT_SCORE, diceCount: 6 });
        }
        const pairs = Object.values(freq).filter(c => c === 2);
        if (pairs.length === 3) {
            combos.push({ name: t('scoring.threePairs'), score: THREE_PAIRS_SCORE, diceCount: 6 });
        }
        const triplets = Object.values(freq).filter(c => c === 3);
        if (triplets.length === 2) {
            combos.push({ name: t('scoring.twoTriplesShort'), score: getTwoTripletsScore(freq), diceCount: 6 });
        }
    }

    for (let val = 1; val <= 6; val++) {
        const count = freq[val] || 0;
        if (count >= 6) {
            combos.push({ name: t('scoring.sixOfKind', { val }), score: TRIPLE_BASE[val] * 8, diceCount: 6 });
        }
        if (count >= 5) {
            combos.push({ name: t('scoring.fiveOfKind', { val }), score: TRIPLE_BASE[val] * 4, diceCount: 5 });
        }
        if (count >= 4) {
            combos.push({ name: t('scoring.fourOfKind', { val }), score: TRIPLE_BASE[val] * 2, diceCount: 4 });
        }
        if (count >= 3) {
            combos.push({ name: t('scoring.triple', { val }), score: TRIPLE_BASE[val], diceCount: 3 });
        }
    }

    if (freq[1]) combos.push({ name: t('scoring.single1'), score: 100, diceCount: 1 });
    if (freq[5]) combos.push({ name: t('scoring.single5'), score: 50, diceCount: 1 });

    return combos;
}

export default {
    scoreSelection,
    isFarkle,
    findScorableDiceIndices,
    describeSelection,
    detectStraightAttempt,
    getAvailableCombinations
};
