import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();
const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};
const ROOM_CODE_RE = /^[A-Z2-9]{6}$/;

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: CORS_HEADERS,
  });
}

async function parseBody(request: Request) {
  if (request.method !== "POST") {
    return { ok: false as const, response: jsonResponse({ error: "method_not_allowed" }, 405) };
  }

  try {
    const body = await request.json();
    return { ok: true as const, body };
  } catch {
    return { ok: false as const, response: jsonResponse({ error: "invalid_json" }, 400) };
  }
}

function getTokenFromRequest(request: Request, body: any) {
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length).trim();
  }
  return String(body?.token || "");
}

async function requireUser(ctx: any, request: Request, body: any) {
  const token = getTokenFromRequest(request, body);
  const user = await ctx.runQuery(api.auth.me, { token });
  if (!user) return null;
  return { token, user };
}

function addOptionsRoute(path: string) {
  http.route({
    path,
    method: "OPTIONS",
    handler: httpAction(async () => new Response(null, { status: 204, headers: CORS_HEADERS })),
  });
}

function toTrimmedString(value: unknown) {
  return String(value ?? "").trim();
}

function normalizeRoomCode(value: unknown) {
  const normalized = toTrimmedString(value).toUpperCase();
  if (!ROOM_CODE_RE.test(normalized)) {
    return { ok: false as const, response: jsonResponse({ error: "invalid_room_code" }, 400) };
  }
  return { ok: true as const, value: normalized };
}

function parseReady(value: unknown) {
  if (typeof value === "boolean") return { ok: true as const, value };
  if (value === "true" || value === "1" || value === 1) return { ok: true as const, value: true };
  if (value === "false" || value === "0" || value === 0) return { ok: true as const, value: false };
  return { ok: false as const, response: jsonResponse({ error: "invalid_ready_value" }, 400) };
}

function parseDiceIndex(value: unknown) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 5) {
    return { ok: false as const, response: jsonResponse({ error: "invalid_dice_index" }, 400) };
  }
  return { ok: true as const, value: parsed };
}

http.route({
  path: "/auth/signup",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const result = await ctx.runMutation(api.auth.signup, {
      email: String(parsed.body?.email ?? ""),
      password: String(parsed.body?.password ?? ""),
      displayName: String(parsed.body?.displayName ?? ""),
    });
    return jsonResponse(result, result?.error ? 400 : 200);
  }),
});
addOptionsRoute("/auth/signup");

http.route({
  path: "/auth/login",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const result = await ctx.runMutation(api.auth.login, {
      email: String(parsed.body?.email ?? ""),
      password: String(parsed.body?.password ?? ""),
    });
    return jsonResponse(result, result?.error ? 401 : 200);
  }),
});
addOptionsRoute("/auth/login");

http.route({
  path: "/auth/logout",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const token = getTokenFromRequest(request, parsed.body);
    const result = await ctx.runMutation(api.auth.logout, { token });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/auth/logout");

http.route({
  path: "/auth/me",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const token = getTokenFromRequest(request, parsed.body);
    const user = await ctx.runQuery(api.auth.me, { token });
    if (!user) return jsonResponse({ error: "unauthorized" }, 401);
    return jsonResponse({ user });
  }),
});
addOptionsRoute("/auth/me");

http.route({
  path: "/online/create-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const result = await ctx.runMutation(api.onlineRooms.createRoom, {
      userId: String(auth.user.id),
      userName: String(parsed.body?.userName ?? auth.user.displayName ?? ""),
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/create-room");

http.route({
  path: "/online/join-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runMutation(api.onlineRooms.joinRoom, {
      userId: String(auth.user.id),
      userName: String(parsed.body?.userName ?? auth.user.displayName ?? ""),
      roomCode: roomCode.value,
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/join-room");

http.route({
  path: "/online/leave-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runMutation(api.onlineRooms.leaveRoom, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/leave-room");

http.route({
  path: "/online/set-ready",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const ready = parseReady(parsed.body?.ready);
    if (!ready.ok) return ready.response;
    const result = await ctx.runMutation(api.onlineRooms.setReady, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
      ready: ready.value,
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/set-ready");

http.route({
  path: "/online/start-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runMutation(api.onlineRooms.startRoom, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/start-room");

http.route({
  path: "/online/get-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const room = await ctx.runQuery(api.onlineRooms.getRoom, {
      roomCode: roomCode.value,
    });
    return jsonResponse(room);
  }),
});
addOptionsRoute("/online/get-room");

http.route({
  path: "/online/my-rooms",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const rooms = await ctx.runQuery(api.onlineRooms.listUserReconnectRooms, {
      userId: String(auth.user.id),
    });
    return jsonResponse({ rooms });
  }),
});
addOptionsRoute("/online/my-rooms");

http.route({
  path: "/online/match/create",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runMutation(api.onlineMatch.createMatchFromRoom, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/match/create");

http.route({
  path: "/online/match/get",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runQuery(api.onlineMatch.getMatch, {
      roomCode: roomCode.value,
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/match/get");

http.route({
  path: "/online/match/roll",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runMutation(api.onlineMatch.roll, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/match/roll");

http.route({
  path: "/online/match/toggle-select",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const diceIndex = parseDiceIndex(parsed.body?.diceIndex);
    if (!diceIndex.ok) return diceIndex.response;
    const result = await ctx.runMutation(api.onlineMatch.toggleSelect, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
      diceIndex: diceIndex.value,
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/match/toggle-select");

http.route({
  path: "/online/match/confirm",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runMutation(api.onlineMatch.confirmSelection, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/match/confirm");

http.route({
  path: "/online/match/straight",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runMutation(api.onlineMatch.attemptStraight, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/match/straight");

http.route({
  path: "/online/match/bank",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const auth = await requireUser(ctx, request, parsed.body);
    if (!auth) return jsonResponse({ error: "unauthorized" }, 401);
    const roomCode = normalizeRoomCode(parsed.body?.roomCode);
    if (!roomCode.ok) return roomCode.response;
    const result = await ctx.runMutation(api.onlineMatch.bank, {
      roomCode: roomCode.value,
      userId: String(auth.user.id),
    });
    return jsonResponse(result);
  }),
});
addOptionsRoute("/online/match/bank");

export default http;
