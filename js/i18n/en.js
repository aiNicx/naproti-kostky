/* ========================================
   Naproti Kostky - English Translations
   ======================================== */

export const en = {
    // ---- Common ----
    'common.pts': 'pts',
    'common.points': 'points',
    'common.close': 'Close',
    'common.draw': 'Draw',
    'common.and': 'and',

    // ---- Home Screen ----
    'home.title': '\uD83C\uDF7A NAPROTI KOSTKY',
    'home.subtitle': 'The 10,000 Game \u2022 Beer, dice & good luck!',
    'home.suspendedOne': 'Suspended game',
    'home.suspendedMany': 'Suspended games',
    'home.continue': 'Continue game',
    'home.resume': 'Resume',
    'home.confirmDelete': 'Are you sure you want to delete this saved game?',
    'home.newGame': '\uD83C\uDFB2 NEW GAME',
    'home.playOffline': '\uD83C\uDFB2 PLAY OFFLINE',
    'home.playOnline': '\uD83C\uDF10 PLAY ONLINE',
    'home.recentMatches': 'Recent matches',
    'home.tagline': '\uD83C\uDF7B Na zdrav\u00ED! \u2022 Beer, absinthe & good luck!',

    // ---- Online Flow ----
    'online.entryTitle': '\uD83C\uDF10 Online Mode',
    'online.entrySubtitle': 'Create a room or join with code. Realtime match coming soon.',
    'online.nameLabel': 'Your name',
    'online.namePlaceholder': 'Enter name',
    'online.roomCodeLabel': 'Room code',
    'online.roomCodePlaceholder': 'e.g. AB12CD',
    'online.createRoom': 'Create room',
    'online.joinRoom': 'Join room',
    'online.errorNameRequired': 'Please enter your name first.',
    'online.errorCodeInvalid': 'Room code must be 6 valid characters.',
    'online.errorRoomNotFound': 'Room not found.',
    'online.errorGeneric': 'Something went wrong, please try again.',
    'online.lobbyTitle': '\uD83E\uDD69 Online Lobby',
    'online.leaveRoom': '\u2190 Leave room',
    'online.copyCode': 'Copy code',
    'online.loadingRoom': 'Loading room...',
    'online.codeCopied': 'Code copied.',
    'online.codeCopyFailed': 'Clipboard is not available in this browser.',
    'online.markReady': 'I am ready',
    'online.markNotReady': 'Not ready',
    'online.startPlaceholder': 'Start game',
    'online.startHint': 'At least 2 users are required to start.',
    'online.startSoon': 'Realtime start will arrive with backend integration.',
    'online.roomClosed': 'Room is no longer available.',
    'online.readyToStart': 'Lobby is ready.',
    'online.needMorePlayers': 'Need at least one more player.',
    'online.you': 'you',
    'online.host': 'host',
    'online.ready': 'ready',
    'online.notReady': 'not ready',

    // ---- Setup Screen ----
    'setup.back': '\u2190 Back',
    'setup.title': '\uD83C\uDF7A Naproti Kostky - Players',
    'setup.playerPlaceholder': 'Player name',
    'setup.defaultPlayer': 'Player {n}',
    'setup.addPlayer': '+ Add Player',
    'setup.startGame': '\uD83C\uDFB2 Start Game',
    'setup.howToPlay': 'How to play:',
    'setup.rule1': 'Roll all dice, select valid scoring combinations',
    'setup.rule2': 'Bank your points or risk rolling again',
    'setup.rule3': 'Watch out for Farkle: 0 points if no combos!',
    'setup.rule4': 'First to 10,000 points triggers the final round!',
    'setup.minPlayers': 'You need at least {n} players!',

    // ---- Game - Header & Menu ----
    'game.headerTitle': '\uD83C\uDF7A NAPROTI KOSTKY',
    'game.menuRules': '\uD83D\uDCDC Rules',
    'game.menuHistory': '\uD83D\uDCCA Match History',
    'game.menuNewGame': '\uD83D\uDD04 New Game',
    'game.menuHome': '\u26A0\uFE0F Back to Home',

    // ---- Game - Hints ----
    'game.hintStart': 'Tap "Roll Dice" to begin',
    'game.hintRolling': 'Rolling...',
    'game.hintSelect': 'Select the dice you want to keep',
    'game.hintBankOrRoll': 'Bank or roll again!',
    'game.hintHotDice': '\uD83D\uDD25 Hot Dice! Roll all 6 dice again!',
    'game.hintStraight': 'Straight attempt... need a {val}!',

    // ---- Game - Overlays ----
    'game.farkleTitle': 'FARKLE!',
    'game.farkleSub': 'No valid combination \u2013 0 points!',
    'game.farkle350Sub': '3rd roll with less than 350 points!',
    'game.hotDiceTitle': '\uD83D\uDD25 HOT DICE! \uD83D\uDD25',
    'game.hotDiceSub': 'All dice used! Roll all 6 again!',

    // ---- Game - Action Buttons ----
    'game.rollBtn': '\uD83C\uDFB2 ROLL DICE',
    'game.rollingBtn': '\uD83C\uDFB2 ROLLING...',
    'game.confirmBtn': '\u2705 CONFIRM (+{score})',
    'game.confirmBtnBase': '\u2705 CONFIRM',
    'game.straightBtn': '\uD83C\uDFAF Try Straight (need {val})',
    'game.bankBtn': '\uD83C\uDFE6 BANK ({score})',
    'game.rerollBtn': '\uD83C\uDFB2 REROLL ({n})',
    'game.farkleBtn': '\uD83D\uDC80 FARKLE',

    // ---- Game - Warnings ----
    'game.warning350': '\u26A0\uFE0F Warning: after the 3rd roll you need at least 350 points in the turn!',
    'game.warning350current': '(Current: {score})',

    // ---- Game - Winner ----
    'game.winnerTitle': '\uD83C\uDFC6 Winner!',
    'game.playAgain': '\uD83C\uDF7A Play Again',
    'game.goHome': 'Back to Home',

    // ---- Game - Confirm Dialogs ----
    'game.confirmNewGame': 'New game with the same players?',
    'game.confirmGoHome': 'Go back to home screen? The game will be saved.',

    // ---- Game - Rules Modal ----
    'game.rulesTitle': '\uD83D\uDCDC Rules',
    'game.rulesObjectiveTitle': 'OBJECTIVE:',
    'game.rulesObjective': 'Reach <strong>10,000 points</strong> before the others!',
    'game.rulesTurnTitle': 'TURN:',
    'game.rulesTurn1': '1. Roll all available dice',
    'game.rulesTurn2': '2. Select at least one valid combination',
    'game.rulesTurn3': '3. Choose: <strong>BANK</strong> (keep points) or <strong>REROLL</strong> (risk it!)',
    'game.rulesFarkleTitle': 'FARKLE:',
    'game.rulesFarkle': 'If there are no valid combinations, you lose all turn points!',
    'game.rulesHotDiceTitle': 'HOT DICE:',
    'game.rulesHotDice': 'If you use all 6 dice, you roll them all again keeping your points!',
    'game.rules350Title': '350 RULE:',
    'game.rules350': 'After the 3rd roll, if you have less than 350 turn points, you lose everything!',
    'game.rulesScoringTitle': 'SCORING:',
    'game.rulesScoring': '<u>Singles:</u><br>\u2022 Single 1 = 100 \u2022 Single 5 = 50<br><br><u>Three of a kind:</u><br>\u2022 Three 1s = 1000 \u2022 Three 2s = 200 \u2022 Three 3s = 300<br>\u2022 Three 4s = 400 \u2022 Three 5s = 500 \u2022 Three 6s = 600<br><br><u>Four of a kind:</u><br>\u2022 Four 1s = 2000 \u2022 Four 2s = 400 \u2022 Four 3s = 600<br>\u2022 Four 4s = 800 \u2022 Four 5s = 1000 \u2022 Four 6s = 1200<br><br><u>Five of a kind:</u><br>\u2022 Five 1s = 4000 \u2022 Five 2s = 800 \u2022 Five 3s = 1200<br>\u2022 Five 4s = 1600 \u2022 Five 5s = 2000 \u2022 Five 6s = 2400<br><br><u>Six of a kind:</u><br>\u2022 Six 1s = 8000 \u2022 Six 2s = 1600 \u2022 Six 3s = 2400<br>\u2022 Six 4s = 3200 \u2022 Six 5s = 4000 \u2022 Six 6s = 4800<br><br><u>Special combinations (6 dice):</u><br>\u2022 Straight 1-2-3-4-5-6 = 1000<br>\u2022 Three pairs = 1000<br>\u2022 Two triples = sum of the two triples',
    'game.rulesPartialTitle': 'PARTIAL STRAIGHT (5/6):',
    'game.rulesPartial': 'If you have 5 out of 6 values for a straight, you can try rolling 1 die!',
    'game.rulesEndTitle': 'END OF GAME:',
    'game.rulesEnd': 'Whoever reaches 10,000 triggers the final round. Highest score wins!',
    'game.rulesClose': 'Got it!',

    // ---- Game - History Modal ----
    'game.historyTitle': '\uD83D\uDCCA Match History',
    'game.historyEmpty': 'No completed matches yet.',

    // ---- Game - Dice ----
    'game.held': 'HELD',

    // ---- UI - Turn Info ----
    'ui.rolling': 'Roll the dice!',
    'ui.selecting': 'Select the dice you want to keep',
    'ui.confirmed': 'Bank or roll again!',
    'ui.farkle': 'FARKLE! No points!',
    'ui.bank': 'Points added to total!',
    'ui.straightAttempt': 'Straight attempt...',
    'ui.rollCount': 'Roll #{n}',
    'ui.turnPoints': 'turn points',
    'ui.combosTitle': 'Available combinations:',
    'ui.selectionScore': 'Selection: <strong>+{score}</strong>',
    'ui.finalBadge': 'FINAL',

    // ---- Scoring - Combo Names ----
    'scoring.straight': 'Straight 1-2-3-4-5-6',
    'scoring.threePairs': 'Three pairs',
    'scoring.twoTriples': 'Two triples ({vals})',
    'scoring.twoTriplesShort': 'Two triples',
    'scoring.sixOfKind': 'Six {val}s',
    'scoring.fiveOfKind': 'Five {val}s',
    'scoring.fourOfKind': 'Four {val}s',
    'scoring.triple': 'Triple {val}s',
    'scoring.single1': 'Single 1',
    'scoring.single5': 'Single 5',

    // ---- Page ----
    'page.title': '\uD83C\uDF7A Naproti Kostky - The 10,000 Game'
};
