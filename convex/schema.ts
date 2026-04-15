import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    email: v.string(),
    displayName: v.string(),
    passwordHash: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_email", ["email"]),
  sessions: defineTable({
    userId: v.id("users"),
    tokenHash: v.string(),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_token_hash", ["tokenHash"])
    .index("by_user_id", ["userId"]),
  onlineRooms: defineTable({
    code: v.string(),
    hostUserId: v.string(),
    status: v.union(v.literal("waiting"), v.literal("started")),
    createdAt: v.number(),
    updatedAt: v.number(),
    members: v.array(
      v.object({
        id: v.string(),
        name: v.string(),
        ready: v.boolean(),
        isHost: v.boolean(),
      }),
    ),
  }).index("by_code", ["code"]),
  onlineRoomMemberships: defineTable({
    userId: v.string(),
    roomCode: v.string(),
    roomId: v.id("onlineRooms"),
    memberName: v.string(),
    active: v.boolean(),
    joinedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_active", ["userId", "active"])
    .index("by_room_code", ["roomCode"])
    .index("by_room_code_user", ["roomCode", "userId"]),
  onlineMatches: defineTable({
    roomCode: v.string(),
    status: v.union(v.literal("active"), v.literal("finished")),
    targetScore: v.number(),
    minBankScore: v.optional(v.number()),
    currentPlayerIndex: v.number(),
    players: v.array(
      v.object({
        userId: v.string(),
        name: v.string(),
        totalScore: v.number(),
      }),
    ),
    turnScore: v.number(),
    rollCount: v.number(),
    setAsideIndices: v.optional(v.array(v.number())),
    selectedIndices: v.optional(v.array(v.number())),
    turnState: v.optional(v.union(
      v.literal("idle"),
      v.literal("rolling"),
      v.literal("selecting"),
      v.literal("confirmed"),
      v.literal("farkle"),
      v.literal("straightAttempt"),
    )),
    straightAttemptMissing: v.optional(v.number()),
    diceValues: v.optional(v.array(v.number())),
    lastRoll: v.array(v.number()),
    finalRound: v.optional(v.boolean()),
    finalRoundTriggerPlayer: v.optional(v.number()),
    playersHadFinalTurn: v.optional(v.array(v.number())),
    lastEvent: v.optional(v.string()),
    winnerUserId: v.optional(v.string()),
    winnerUserIds: v.optional(v.array(v.string())),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_room_code", ["roomCode"]),
});
