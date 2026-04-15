import { internalMutation, mutation, query } from "./_generated/server";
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

async function upsertMembership(
  ctx: MutationCtx,
  {
    roomCode,
    roomId,
    userId,
    memberName,
    active = true,
  }: {
    roomCode: string;
    roomId: any;
    userId: string;
    memberName: string;
    active?: boolean;
  },
) {
  const normalizedCode = normalizeCode(roomCode);
  const now = Date.now();
  const existing = await ctx.db
    .query("onlineRoomMemberships")
    .withIndex("by_room_code_user", (q) => q.eq("roomCode", normalizedCode).eq("userId", userId))
    .unique();

  if (existing) {
    await ctx.db.patch(existing._id, {
      roomId,
      memberName,
      active,
      updatedAt: now,
    });
    return existing._id;
  }

  return await ctx.db.insert("onlineRoomMemberships", {
    userId,
    roomCode: normalizedCode,
    roomId,
    memberName,
    active,
    joinedAt: now,
    updatedAt: now,
  });
}

async function markMembershipInactive(ctx: MutationCtx, roomCode: string, userId: string) {
  const normalizedCode = normalizeCode(roomCode);
  const existing = await ctx.db
    .query("onlineRoomMemberships")
    .withIndex("by_room_code_user", (q) => q.eq("roomCode", normalizedCode).eq("userId", userId))
    .unique();
  if (!existing) return;
  await ctx.db.patch(existing._id, {
    active: false,
    updatedAt: Date.now(),
  });
}

async function deactivateRoomMemberships(ctx: MutationCtx, roomCode: string) {
  const normalizedCode = normalizeCode(roomCode);
  const memberships = await ctx.db
    .query("onlineRoomMemberships")
    .withIndex("by_room_code", (q) => q.eq("roomCode", normalizedCode))
    .collect();

  await Promise.all(
    memberships.map((membership) =>
      ctx.db.patch(membership._id, {
        active: false,
        updatedAt: Date.now(),
      }),
    ),
  );
}

async function syncMembershipsForRoom(ctx: MutationCtx, room: any) {
  if (!room) return;
  await Promise.all(
    room.members.map((member: any) =>
      upsertMembership(ctx, {
        roomCode: room.code,
        roomId: room._id,
        userId: member.id,
        memberName: member.name,
        active: true,
      }),
    ),
  );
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
  args: { userId: v.string(), userName: v.string() },
  handler: async (ctx, args) => {
    const safeName = normalizeName(args.userName);
    if (!safeName) return { error: "name_required" };

    const host = { id: args.userId, name: safeName, ready: false, isHost: true };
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
    if (room) await syncMembershipsForRoom(ctx, room);
    return { room, member: host };
  },
});

export const joinRoom = mutation({
  args: { userId: v.string(), userName: v.string(), roomCode: v.string() },
  handler: async (ctx, args) => {
    const safeName = normalizeName(args.userName);
    if (!safeName) return { error: "name_required" };

    const room = await findRoomByCodeOrNull(ctx, args.roomCode);
    if (!room) return { error: "room_not_found" };
    if (room.status !== "waiting") return { error: "room_started" };
    if (room.members.length >= 6) return { error: "room_full" };

    const existingMember = room.members.find((m) => m.id === args.userId);
    if (existingMember) {
      await upsertMembership(ctx, {
        roomCode: room.code,
        roomId: room._id,
        userId: existingMember.id,
        memberName: existingMember.name,
        active: true,
      });
      return { room, member: existingMember };
    }

    const member = { id: args.userId, name: safeName, ready: false, isHost: false };
    const updatedMembers = [...room.members, member];
    await ctx.db.patch(room._id, { members: updatedMembers, updatedAt: Date.now() });
    const updatedRoom = await ctx.db.get(room._id);
    if (updatedRoom) {
      await upsertMembership(ctx, {
        roomCode: updatedRoom.code,
        roomId: updatedRoom._id,
        userId: member.id,
        memberName: member.name,
        active: true,
      });
    }
    return { room: updatedRoom, member };
  },
});

export const leaveRoom = mutation({
  args: { roomCode: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const room = await findRoomByCodeOrNull(ctx, args.roomCode);
    if (!room) return { error: "room_not_found" };

    let members = room.members.filter((m) => m.id !== args.userId);
    await markMembershipInactive(ctx, room.code, args.userId);
    if (members.length === 0) {
      await deactivateRoomMemberships(ctx, room.code);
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
    if (updatedRoom) await syncMembershipsForRoom(ctx, updatedRoom);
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
    if (updatedRoom) await syncMembershipsForRoom(ctx, updatedRoom);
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
    if (!room.members.every((member) => member.ready)) return { error: "not_enough_players" };

    await ctx.db.patch(room._id, { status: "started", updatedAt: Date.now() });
    const updatedRoom = await ctx.db.get(room._id);
    if (updatedRoom) await syncMembershipsForRoom(ctx, updatedRoom);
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

export const listUserReconnectRooms = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const memberships = await ctx.db
      .query("onlineRoomMemberships")
      .withIndex("by_user_active", (q) => q.eq("userId", args.userId).eq("active", true))
      .collect();

    const rooms = await Promise.all(
      memberships.map(async (membership) => {
        const room = await ctx.db.get(membership.roomId);
        if (!room) return null;
        const me = room.members.find((member) => member.id === args.userId);
        if (!me) return null;
        const match = await ctx.db
          .query("onlineMatches")
          .withIndex("by_room_code", (q: any) => q.eq("roomCode", room.code))
          .unique();

        return {
          roomCode: room.code,
          roomStatus: room.status,
          roomUpdatedAt: room.updatedAt,
          membersCount: room.members.length,
          me: {
            id: me.id,
            name: me.name,
            ready: me.ready,
            isHost: me.isHost,
          },
          matchStatus: match?.status || null,
          hasActiveMatch: match?.status === "active",
        };
      }),
    );

    return rooms
      .filter((item) => !!item)
      .sort((a: any, b: any) => (b.roomUpdatedAt || 0) - (a.roomUpdatedAt || 0));
  },
});

async function cleanupInactiveMembershipsInDb(ctx: MutationCtx, limit = 300) {
  const safeLimit = Math.max(1, Math.min(Math.floor(limit), 300));
  const activeMemberships = await ctx.db
    .query("onlineRoomMemberships")
    .collect();

  let processed = 0;
  let deactivated = 0;
  for (const membership of activeMemberships) {
    if (!membership.active) continue;
    if (processed >= safeLimit) break;
    processed += 1;

    const room = await ctx.db.get(membership.roomId);
    const shouldDeactivate =
      !room ||
      room.code !== membership.roomCode ||
      !room.members.some((member) => member.id === membership.userId);

    if (shouldDeactivate) {
      await ctx.db.patch(membership._id, {
        active: false,
        updatedAt: Date.now(),
      });
      deactivated += 1;
    }
  }

  return { processed, deactivated };
}

export const cleanupInactiveMemberships = mutation({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = typeof args.limit === "number" ? args.limit : 300;
    return await cleanupInactiveMembershipsInDb(ctx, limit);
  },
});

export const cleanupInactiveMembershipsInternal = internalMutation({
  args: {},
  handler: async (ctx) => {
    return await cleanupInactiveMembershipsInDb(ctx, 300);
  },
});
