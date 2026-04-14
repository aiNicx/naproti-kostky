/* ========================================
   Naproti Kostky - Shared Rules Core
   Pure logic used by client and backend.
   ======================================== */

export const TARGET_SCORE = 10000;
export const MIN_SCORE_3RD_ROLL = 350;
export const STRAIGHT_SCORE = 1000;
export const THREE_PAIRS_SCORE = 1000;
export const TRIPLE_BASE = { 1: 1000, 2: 200, 3: 300, 4: 400, 5: 500, 6: 600 };
export const SINGLE_SCORES = { 1: 100, 5: 50 };

export function countFrequency(dice) {
    const freq = {};
    for (const value of dice || []) {
        freq[value] = (freq[value] || 0) + 1;
    }
    return freq;
}

export function uniqueSorted(values) {
    return Array.from(new Set(values || [])).sort((a, b) => a - b);
}

function getTwoTripletsScore(freq) {
    let score = 0;
    for (let val = 1; val <= 6; val++) {
        if (freq[val] === 3) score += TRIPLE_BASE[val];
    }
    return score;
}

export function scoreSelection(selectedDice) {
    if (!selectedDice || selectedDice.length === 0) return null;

    const freq = countFrequency(selectedDice);
    const remaining = { ...freq };
    let score = 0;

    if (selectedDice.length === 6) {
        if ([1, 2, 3, 4, 5, 6].every((v) => remaining[v] === 1)) return STRAIGHT_SCORE;
        const pairs = Object.values(remaining).filter((count) => count === 2);
        if (pairs.length === 3) return THREE_PAIRS_SCORE;
        const triplets = Object.values(remaining).filter((count) => count === 3);
        if (triplets.length === 2) return getTwoTripletsScore(remaining);
    }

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

    for (let val = 1; val <= 6; val++) {
        const count = remaining[val] || 0;
        if (count <= 0) continue;
        if (!SINGLE_SCORES[val]) return null;
        score += SINGLE_SCORES[val] * count;
    }

    return score > 0 ? score : null;
}

export function isFarkle(dice) {
    if (!dice || dice.length === 0) return true;
    if (dice.includes(1) || dice.includes(5)) return false;

    const freq = countFrequency(dice);
    if (Object.values(freq).some((count) => count >= 3)) return false;

    if (dice.length === 6 && [1, 2, 3, 4, 5, 6].every((v) => freq[v] === 1)) return false;
    if (dice.length === 6) {
        const pairs = Object.values(freq).filter((count) => count === 2);
        if (pairs.length === 3) return false;
    }
    return true;
}

export function detectStraightAttempt(dice) {
    if (dice.length !== 6) return { possible: false, missingValue: null };

    const freq = countFrequency(dice);
    const uniqueVals = uniqueSorted(dice);
    if (uniqueVals.length !== 5) return { possible: false, missingValue: null };

    const allInRange = uniqueVals.every((value) => value >= 1 && value <= 6);
    if (!allInRange) return { possible: false, missingValue: null };

    const missing = [1, 2, 3, 4, 5, 6].find((value) => !freq[value]);
    const hasDuplicate = Object.values(freq).some((count) => count === 2);
    if (!hasDuplicate || missing === undefined) return { possible: false, missingValue: null };

    return { possible: true, missingValue: missing };
}
