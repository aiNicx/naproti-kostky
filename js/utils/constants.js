/* ========================================
   Naproti Kostky - Shared Constants
   Beer, absinthe & good vibes
   ======================================== */

export const PLAYER_COLORS = [
    '#D4A017', '#6ABF4B', '#C0392B',
    '#3498db', '#9b59b6', '#1abc9c'
];

export const MAX_PLAYERS = 6;
export const MIN_PLAYERS = 2;
export const ONLINE_MIN_PLAYERS = 2;
export const ONLINE_MAX_PLAYERS = 6;
export const ONLINE_ROOM_CODE_LENGTH = 6;
export const DEFAULT_CONVEX_SITE_URL = '';

function normalizeConvexUrl(rawValue) {
    const value = (rawValue || '').toString().trim();
    if (!value) return '';
    try {
        const parsed = new URL(value);
        if (!/^https?:$/.test(parsed.protocol)) return '';
        return parsed.toString().replace(/\/$/, '');
    } catch {
        return '';
    }
}

export const CONVEX_SITE_URL = (
    normalizeConvexUrl(globalThis.__NAPROTI_RUNTIME_CONFIG__?.convexSiteUrl)
    || normalizeConvexUrl(globalThis.__NAPROTI_CONVEX_SITE_URL__)
    || normalizeConvexUrl(globalThis.localStorage?.getItem('naprotiKostky_convexSiteUrl'))
    || DEFAULT_CONVEX_SITE_URL
);

export const STORAGE_KEYS = {
    ACTIVE_GAME: 'naprotiKostky_activeGame',
    ACTIVE_GAMES: 'naprotiKostky_activeGames',
    MATCH_HISTORY: 'naprotiKostky_matchHistory',
    PLAYER_PROFILES: 'naprotiKostky_playerProfiles',
    LANGUAGE: 'naprotiKostky_language',
    AUTH_TOKEN: 'naprotiKostky_authToken',
    CONVEX_SITE_URL: 'naprotiKostky_convexSiteUrl'
};

export const CONFETTI_COLORS = [
    '#D4A017', '#F0A500', '#6ABF4B',
    '#FFD54F', '#C0392B', '#B8860B',
    '#FFF8E1', '#4CAF50', '#FF8F00'
];
