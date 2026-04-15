import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import {
  TARGET_SCORE,
  MIN_SCORE_3RD_ROLL,
  STRAIGHT_SCORE,
  scoreSelection,
  isFarkle,
  detectStraightAttempt,
  countFrequency,
} from "../shared/naprotiRules.js";

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

function rollValue() {
  return Math.floor(Math.random() * 6) + 1;
}

function asSet(values: number[]) {
  return new Set(values || []);
}

function nextPlayerIndex(match: any) {
  return (match.currentPlayerIndex + 1) % match.players.length;
}

function finishGame(match: any) {
  const maxScore = Math.max(...match.players.map((player: any) => player.totalScore));
  const winners = match.players.filter((player: any) => player.totalScore === maxScore);
  const winnerUserIds = winners.map((winner: any) => winner.userId);
  return {
    ...match,
    status: "finished",
    winnerUserId: winnerUserIds[0],
    winnerUserIds,
    turnState: "idle",
    lastEvent: "game_finished",
  };
}

function nextTurn(match: any, event: string) {
  let currentPlayerIndex = nextPlayerIndex(match);
  const playersHadFinalTurn = new Set(match.playersHadFinalTurn || []);

  if (match.finalRound) {
    playersHadFinalTurn.add(match.currentPlayerIndex);
    const allDoneInitial = match.players.every(
      (_: any, index: number) =>
        index === match.finalRoundTriggerPlayer || playersHadFinalTurn.has(index),
    );
    if (allDoneInitial) return finishGame({ ...match, playersHadFinalTurn: [...playersHadFinalTurn] });

    if (currentPlayerIndex === match.finalRoundTriggerPlayer) {
      playersHadFinalTurn.add(currentPlayerIndex);
      currentPlayerIndex = nextPlayerIndex({ ...match, currentPlayerIndex });
      const allDoneAfterSkip = match.players.every(
        (_: any, index: number) =>
          index === match.finalRoundTriggerPlayer || playersHadFinalTurn.has(index),
      );
      if (allDoneAfterSkip) return finishGame({ ...match, playersHadFinalTurn: [...playersHadFinalTurn] });
    }
  }

  return {
    ...match,
    currentPlayerIndex,
    turnScore: 0,
    rollCount: 0,
    setAsideIndices: [],
    selectedIndices: [],
    turnState: "idle",
    straightAttemptMissing: undefined,
    lastEvent: event,
    playersHadFinalTurn: [...playersHadFinalTurn],
  };
}

async function findRoomOrNull(ctx: any, roomCode: string) {
  return await ctx.db
    .query("onlineRooms")
    .withIndex("by_code", (q: any) => q.eq("code", normalizeCode(roomCode)))
    .unique();
}

async function findMatchOrNull(ctx: any, roomCode: string) {
  return await ctx.db
    .query("onlineMatches")
    .withIndex("by_room_code", (q: any) => q.eq("roomCode", normalizeCode(roomCode)))
    .unique();
}

function hydrateMatch(match: any) {
  if (!match) return null;
  return {
    ...match,
    diceValues: match.diceValues || [1, 1, 1, 1, 1, 1],
    setAsideIndices: match.setAsideIndices || [],
    selectedIndices: match.selectedIndices || [],
    turnState: match.turnState || "idle",
    finalRound: !!match.finalRound,
    playersHadFinalTurn: match.playersHadFinalTurn || [],
    winnerUserIds: match.winnerUserIds || (match.winnerUserId ? [match.winnerUserId] : []),
    minBankScore: match.minBankScore || MIN_SCORE_3RD_ROLL,
  };
}

function isCurrentPlayer(match: any, userId: string) {
  return match.players[match.currentPlayerIndex]?.userId === userId;
}

async function getValidatedMatch(ctx: any, args: { roomCode: string; userId: string }) {
  const match = hydrateMatch(await findMatchOrNull(ctx, args.roomCode));
  if (!match) return { error: "match_not_found" };
  if (match.status !== "active") return { error: "match_finished" };
  if (!isCurrentPlayer(match, args.userId)) return { error: "not_your_turn" };
  return { match };
}

async function patchAndReturn(ctx: any, matchId: any, patch: any) {
  await ctx.db.patch(matchId, { ...patch, updatedAt: Date.now() });
  return hydrateMatch(await ctx.db.get(matchId));
}

export const createMatchFromRoom = mutation({
  args: { roomCode: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const room = await findRoomOrNull(ctx, args.roomCode);
    if (!room) return { error: "room_not_found" };
    if (room.status !== "started") return { error: "invalid_state" };
    const isMember = room.members.some((member: any) => member.id === args.userId);
    if (!isMember) return { error: "forbidden" };
    if (room.members.length < 2) return { error: "not_enough_players" };

    const existing = await findMatchOrNull(ctx, room.code);
    if (existing) return { match: hydrateMatch(existing) };

    const now = Date.now();
    const players = room.members.map((member: any) => ({
      userId: member.id,
      name: member.name,
      totalScore: 0,
    }));
    const matchId = await ctx.db.insert("onlineMatches", {
      roomCode: room.code,
      status: "active",
      targetScore: TARGET_SCORE,
      minBankScore: MIN_SCORE_3RD_ROLL,
      currentPlayerIndex: 0,
      players,
      turnScore: 0,
      rollCount: 0,
      setAsideIndices: [],
      selectedIndices: [],
      turnState: "idle",
      straightAttemptMissing: undefined,
      diceValues: [1, 1, 1, 1, 1, 1],
      lastRoll: [],
      finalRound: false,
      finalRoundTriggerPlayer: undefined,
      playersHadFinalTurn: [],
      lastEvent: "match_created",
      winnerUserId: undefined,
      winnerUserIds: [],
      createdAt: now,
      updatedAt: now,
    });
    return { match: hydrateMatch(await ctx.db.get(matchId)) };
  },
});

export const getMatch = query({
  args: { roomCode: v.string() },
  handler: async (ctx, args) => {
    const match = hydrateMatch(await findMatchOrNull(ctx, args.roomCode));
    return match ?? null;
  },
});

export const roll = mutation({
  args: { roomCode: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const validated = await getValidatedMatch(ctx, args);
    if ("error" in validated) return { error: validated.error };
    const match = validated.match;
    if (match.turnState !== "idle" && match.turnState !== "confirmed") {
      return { error: "invalid_state" };
    }

    const setAside = asSet(match.setAsideIndices);
    const diceValues = [...match.diceValues];
    const availableIndices: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      if (!setAside.has(i)) {
        diceValues[i] = rollValue();
        availableIndices.push(i);
      }
    }

    const availableDice = availableIndices.map((index) => diceValues[index]);
    const nextRollCount = match.rollCount + 1;

    if (isFarkle(availableDice)) {
      const transitioned = nextTurn(
        {
          ...match,
          diceValues,
          lastRoll: availableDice,
          rollCount: nextRollCount,
          turnState: "farkle",
          selectedIndices: [],
          straightAttemptMissing: undefined,
        },
        "farkle",
      );
      const patched = await patchAndReturn(ctx, match._id, transitioned);
      return { match: patched, farkle: true };
    }

    const straightAttempt =
      availableDice.length === 6 ? detectStraightAttempt(availableDice) : { possible: false, missingValue: null };

    const patched = await patchAndReturn(ctx, match._id, {
      diceValues,
      lastRoll: availableDice,
      rollCount: nextRollCount,
      turnState: "selecting",
      selectedIndices: [],
      straightAttemptMissing: straightAttempt.possible ? straightAttempt.missingValue : undefined,
      lastEvent: "rolled",
    });
    return { match: patched, farkle: false };
  },
});

export const toggleSelect = mutation({
  args: { roomCode: v.string(), userId: v.string(), diceIndex: v.number() },
  handler: async (ctx, args) => {
    const validated = await getValidatedMatch(ctx, args);
    if ("error" in validated) return { error: validated.error };
    const match = validated.match;
    if (match.turnState !== "selecting") return { error: "invalid_state" };
    if (args.diceIndex < 0 || args.diceIndex > 5) return { error: "invalid_dice_index" };
    if (asSet(match.setAsideIndices).has(args.diceIndex)) return { error: "invalid_dice_index" };

    const selected = asSet(match.selectedIndices);
    if (selected.has(args.diceIndex)) selected.delete(args.diceIndex);
    else selected.add(args.diceIndex);

    const patched = await patchAndReturn(ctx, match._id, {
      selectedIndices: [...selected].sort((a, b) => a - b),
      lastEvent: "dice_selected",
    });
    return { match: patched };
  },
});

export const confirmSelection = mutation({
  args: { roomCode: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const validated = await getValidatedMatch(ctx, args);
    if ("error" in validated) return { error: validated.error };
    const match = validated.match;
    if (match.turnState !== "selecting") return { error: "invalid_state" };
    if (!match.selectedIndices.length) return { error: "invalid_selection" };

    const selectedValues = match.selectedIndices.map((index: number) => match.diceValues[index]);
    const selectionScore = scoreSelection(selectedValues);
    if (selectionScore === null) return { error: "invalid_selection" };

    const setAside = asSet(match.setAsideIndices);
    for (const index of match.selectedIndices) setAside.add(index);
    let nextState: any = {
      ...match,
      turnScore: match.turnScore + selectionScore,
      setAsideIndices: [...setAside].sort((a, b) => a - b),
      selectedIndices: [],
      turnState: "confirmed",
      straightAttemptMissing: undefined,
      lastEvent: "selection_confirmed",
    };

    if (nextState.setAsideIndices.length >= 6) {
      nextState = {
        ...nextState,
        setAsideIndices: [],
        selectedIndices: [],
        turnState: "confirmed",
        lastEvent: "hot_dice",
      };
    }

    if (nextState.rollCount >= 3 && nextState.turnScore < MIN_SCORE_3RD_ROLL) {
      nextState = nextTurn(
        {
          ...nextState,
          turnState: "farkle",
          turnScore: 0,
        },
        "forced_farkle",
      );
    }

    const patched = await patchAndReturn(ctx, match._id, nextState);
    return { match: patched, selectionScore };
  },
});

export const attemptStraight = mutation({
  args: { roomCode: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const validated = await getValidatedMatch(ctx, args);
    if ("error" in validated) return { error: validated.error };
    const match = validated.match;
    if (match.turnState !== "selecting") return { error: "invalid_state" };
    if (typeof match.straightAttemptMissing !== "number") return { error: "straight_unavailable" };

    const setAsideSet = asSet(match.setAsideIndices);
    const availableIndices: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      if (!setAsideSet.has(i)) availableIndices.push(i);
    }
    if (availableIndices.length !== 6) return { error: "straight_unavailable" };
    const availableValues = availableIndices.map((index) => match.diceValues[index]);
    const freq = countFrequency(availableValues);
    const duplicateValue = [1, 2, 3, 4, 5, 6].find((val) => freq[val] === 2);
    if (!duplicateValue) return { error: "straight_unavailable" };

    let keptDuplicateIndex = -1;
    const setAside: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      if (match.diceValues[i] === duplicateValue && keptDuplicateIndex === -1) {
        keptDuplicateIndex = i;
      } else {
        setAside.push(i);
      }
    }
    if (keptDuplicateIndex < 0) return { error: "straight_unavailable" };

    const diceValues = [...match.diceValues];
    diceValues[keptDuplicateIndex] = rollValue();
    const nextRollCount = match.rollCount + 1;
    const hit = diceValues[keptDuplicateIndex] === match.straightAttemptMissing;

    if (hit) {
      const patched = await patchAndReturn(ctx, match._id, {
        diceValues,
        lastRoll: [diceValues[keptDuplicateIndex]],
        rollCount: nextRollCount,
        turnScore: match.turnScore + STRAIGHT_SCORE,
        setAsideIndices: [],
        selectedIndices: [],
        turnState: "confirmed",
        straightAttemptMissing: undefined,
        lastEvent: "straight_success",
      });
      return { match: patched, hit: true };
    }

    const transitioned = nextTurn(
      {
        ...match,
        diceValues,
        lastRoll: [diceValues[keptDuplicateIndex]],
        rollCount: nextRollCount,
        turnState: "farkle",
        selectedIndices: [],
        setAsideIndices: [],
        turnScore: 0,
        straightAttemptMissing: undefined,
      },
      "straight_fail",
    );
    const patched = await patchAndReturn(ctx, match._id, transitioned);
    return { match: patched, hit: false };
  },
});

export const bank = mutation({
  args: { roomCode: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const validated = await getValidatedMatch(ctx, args);
    if ("error" in validated) return { error: validated.error };
    const match = validated.match;
    if (match.turnState !== "confirmed") return { error: "invalid_state" };
    if (match.turnScore < MIN_SCORE_3RD_ROLL) return { error: "cannot_bank_yet" };

    const players = [...match.players];
    players[match.currentPlayerIndex] = {
      ...players[match.currentPlayerIndex],
      totalScore: players[match.currentPlayerIndex].totalScore + match.turnScore,
    };

    let nextState: any = { ...match, players };
    if (
      players[match.currentPlayerIndex].totalScore >= match.targetScore &&
      !match.finalRound
    ) {
      nextState = {
        ...nextState,
        finalRound: true,
        finalRoundTriggerPlayer: match.currentPlayerIndex,
      };
    }

    nextState = nextTurn(nextState, "banked");
    const patched = await patchAndReturn(ctx, match._id, nextState);
    return { match: patched };
  },
});

