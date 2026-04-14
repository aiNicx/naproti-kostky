import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
    },
  });
}

async function parseBody(request: Request) {
  if (request.method === "OPTIONS") {
    return { ok: false as const, response: jsonResponse({}, 204) };
  }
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

http.route({
  path: "/online/create-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const result = await ctx.runMutation(api.onlineRooms.createRoom, {
      userName: String(parsed.body?.userName ?? ""),
    });
    return jsonResponse(result);
  }),
});

http.route({
  path: "/online/join-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const result = await ctx.runMutation(api.onlineRooms.joinRoom, {
      userName: String(parsed.body?.userName ?? ""),
      roomCode: String(parsed.body?.roomCode ?? ""),
    });
    return jsonResponse(result);
  }),
});

http.route({
  path: "/online/leave-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const result = await ctx.runMutation(api.onlineRooms.leaveRoom, {
      roomCode: String(parsed.body?.roomCode ?? ""),
      userId: String(parsed.body?.userId ?? ""),
    });
    return jsonResponse(result);
  }),
});

http.route({
  path: "/online/set-ready",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const result = await ctx.runMutation(api.onlineRooms.setReady, {
      roomCode: String(parsed.body?.roomCode ?? ""),
      userId: String(parsed.body?.userId ?? ""),
      ready: Boolean(parsed.body?.ready),
    });
    return jsonResponse(result);
  }),
});

http.route({
  path: "/online/start-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const result = await ctx.runMutation(api.onlineRooms.startRoom, {
      roomCode: String(parsed.body?.roomCode ?? ""),
      userId: String(parsed.body?.userId ?? ""),
    });
    return jsonResponse(result);
  }),
});

http.route({
  path: "/online/get-room",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const parsed = await parseBody(request);
    if (!parsed.ok) return parsed.response;
    const room = await ctx.runQuery(api.onlineRooms.getRoom, {
      roomCode: String(parsed.body?.roomCode ?? ""),
    });
    return jsonResponse(room);
  }),
});

export default http;
