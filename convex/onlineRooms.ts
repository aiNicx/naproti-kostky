import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { v } from "convex/values";

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function normalizeName(name: string) {
  return name.trim().slice(0, 24);
}

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

function createId() {
  return Math.random().toString(36).slice(2, 12);
}

async function findRoomByCodeOrNull(ctx: MutationCtx | QueryCtx, roomCode: string) {
  const code = normalizeCode(roomCode);
  return await ctx.db
    .query("onlineRooms")
    .withIndex("by_code", (q) => q.eq("code", code))
    .unique();
}

async function generateRoomCode(ctx: MutationCtx) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = "";
    for (let i = 0; i < 6; i += 1) {
      code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
    }
    const existing = await ctx.db
      .query("onlineRooms")
      .withIndex("by_code", (q) => q.eq("code", code))
      .unique();
    if (!existing) return code;
  }
  return createId().slice(-6).toUpperCase();
}

export const createRoom = mutation({
  args: { userName: v.string() },
  handler: async (ctx, args) => {
    const safeName = normalizeName(args.userName);
    if (!safeName) return { error: "name_required" };

    const host = { id: createId(), name: safeName, ready: false, isHost: true };
    const now = Date.now();
    const code = await generateRoomCode(ctx);

    const roomId = await ctx.db.insert("onlineRooms", {
      code,
      hostUserId: host.id,
      status: "waiting",
      createdAt: now,
      updatedAt: now,
      members: [host],
    });

    const room = await ctx.db.get(roomId);
    return { room, member: host };
  },
});

export const joinRoom = mutation({
  args: { userName: v.string(), roomCode: v.string() },
  handler: async (ctx, args) => {
    const safeName = normalizeName(args.userName);
    if (!safeName) return { error: "name_required" };

    const room = await findRoomByCodeOrNull(ctx, args.roomCode);
    if (!room) return { error: "room_not_found" };
    if (room.status !== "waiting") return { error: "room_started" };
    if (room.members.length >= 6) return { error: "room_full" };

    const member = { id: createId(), name: safeName, ready: false, isHost: false };
    const updatedMembers = [...room.members, member];
    await ctx.db.patch(room._id, { members: updatedMembers, updatedAt: Date.now() });
    const updatedRoom = await ctx.db.get(room._id);
    return { room: updatedRoom, member };
  },
});

export const leaveRoom = mutation({
  args: { roomCode: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const room = await findRoomByCodeOrNull(ctx, args.roomCode);
    if (!room) return { error: "room_not_found" };

    let members = room.members.filter((m) => m.id !== args.userId);
    if (members.length === 0) {
      await ctx.db.delete(room._id);
      return { room: null };
    }

    let hostUserId = room.hostUserId;
    if (!members.some((m) => m.id === hostUserId)) {
      hostUserId = members[0].id;
    }
    members = members.map((m) => ({ ...m, isHost: m.id === hostUserId }));

    await ctx.db.patch(room._id, { members, hostUserId, updatedAt: Date.now() });
    const updatedRoom = await ctx.db.get(room._id);
    return { room: updatedRoom };
  },
});

export const setReady = mutation({
  args: { roomCode: v.string(), userId: v.string(), ready: v.boolean() },
  handler: async (ctx, args) => {
    const room = await findRoomByCodeOrNull(ctx, args.roomCode);
    if (!room) return { error: "room_not_found" };

    const members = room.members.map((m) =>
      m.id === args.userId ? { ...m, ready: args.ready } : m,
    );

    await ctx.db.patch(room._id, { members, updatedAt: Date.now() });
    const updatedRoom = await ctx.db.get(room._id);
    return { room: updatedRoom };
  },
});

export const startRoom = mutation({
  args: { roomCode: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const room = await findRoomByCodeOrNull(ctx, args.roomCode);
    if (!room) return { error: "room_not_found" };
    if (room.hostUserId !== args.userId) return { error: "forbidden" };
    if (room.members.length < 2) return { error: "not_enough_players" };

    await ctx.db.patch(room._id, { status: "started", updatedAt: Date.now() });
    const updatedRoom = await ctx.db.get(room._id);
    return { room: updatedRoom };
  },
});

export const getRoom = query({
  args: { roomCode: v.string() },
  handler: async (ctx, args) => {
    const room = await findRoomByCodeOrNull(ctx, args.roomCode);
    return room ?? null;
  },
});
