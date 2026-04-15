/* ========================================
   Naproti Kostky - Online Error Helpers
   Maps provider errors to i18n keys.
   ======================================== */

const ERROR_TO_I18N_KEY = {
    room_not_found: 'online.errorRoomNotFound',
    room_full: 'online.errorRoomFull',
    room_started: 'online.errorRoomStarted',
    forbidden: 'online.errorOnlyHostCanStart',
    not_enough_players: 'online.errorNotEnoughReadyPlayers',
    network_error: 'online.errorNetwork',
    convex_not_configured: 'online.errorNetwork',
    invalid_room_code: 'online.errorCodeInvalid',
    invalid_ready_value: 'online.errorGeneric',
    invalid_json: 'online.errorGeneric',
    method_not_allowed: 'online.errorGeneric',
    invalid_email: 'auth.errorInvalidEmail',
    password_too_short: 'auth.errorPasswordShort',
    email_exists: 'auth.errorEmailExists',
    invalid_credentials: 'auth.errorInvalidCredentials',
    unauthorized: 'auth.errorUnauthorized',
    match_not_found: 'online.errorMatchNotFound',
    not_your_turn: 'online.errorNotYourTurn',
    match_finished: 'online.errorMatchFinished',
    cannot_bank_yet: 'online.errorCannotBankYet',
    invalid_state: 'online.errorInvalidState',
    invalid_selection: 'online.errorInvalidSelection',
    invalid_dice_index: 'online.errorInvalidSelection',
    straight_unavailable: 'online.errorStraightUnavailable'
};

export function onlineErrorToKey(errorCode) {
    return ERROR_TO_I18N_KEY[errorCode] || 'online.errorGeneric';
}

export default onlineErrorToKey;
