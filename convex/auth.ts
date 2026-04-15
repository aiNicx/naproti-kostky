import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_CLEANUP_BATCH = 200;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizeDisplayName(name: string, email: string) {
  const safe = name.trim().slice(0, 24);
  if (safe) return safe;
  return email.split("@")[0].slice(0, 24) || "Player";
}

async function sha256Hex(value: string) {
  const data = new TextEncoder().encode(value);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function issueSession(ctx: any, userId: any) {
  await cleanupExpiredSessionsInDb(ctx, SESSION_CLEANUP_BATCH);
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await ctx.db.insert("sessions", {
    userId,
    tokenHash,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  return token;
}

async function cleanupExpiredSessionsInDb(ctx: any, limit = SESSION_CLEANUP_BATCH) {
  const now = Date.now();
  const sessions = await ctx.db.query("sessions").collect();
  const expired = sessions
    .filter((session: any) => session.expiresAt <= now)
    .slice(0, Math.max(1, Math.min(limit, SESSION_CLEANUP_BATCH)));
  await Promise.all(expired.map((session: any) => ctx.db.delete(session._id)));
  return expired.length;
}

export const signup = mutation({
  args: {
    email: v.string(),
    password: v.string(),
    displayName: v.string(),
  },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const password = args.password.trim();
    const displayName = normalizeDisplayName(args.displayName, email);

    if (!email || !email.includes("@")) return { error: "invalid_email" };
    if (password.length < 6) return { error: "password_too_short" };

    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q: any) => q.eq("email", email))
      .unique();
    if (existing) return { error: "email_exists" };

    const now = Date.now();
    const passwordHash = await sha256Hex(password);
    const userId = await ctx.db.insert("users", {
      email,
      displayName,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });
    const user = await ctx.db.get(userId);
    const token = await issueSession(ctx, userId);

    return {
      token,
      user: user
        ? { id: user._id, email: user.email, displayName: user.displayName }
        : null,
    };
  },
});

export const login = mutation({
  args: {
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const password = args.password.trim();
    const passwordHash = await sha256Hex(password);

    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q: any) => q.eq("email", email))
      .unique();

    if (!user || user.passwordHash !== passwordHash) {
      return { error: "invalid_credentials" };
    }

    const token = await issueSession(ctx, user._id);
    return {
      token,
      user: { id: user._id, email: user.email, displayName: user.displayName },
    };
  },
});

export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!args.token) return { ok: true };
    const tokenHash = await sha256Hex(args.token);
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token_hash", (q: any) => q.eq("tokenHash", tokenHash))
      .unique();
    if (!session) return { ok: true };
    await ctx.db.delete(session._id);
    return { ok: true };
  },
});

export const cleanupExpiredSessions = mutation({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const rawLimit = typeof args.limit === "number" ? Math.floor(args.limit) : SESSION_CLEANUP_BATCH;
    const safeLimit = Math.max(1, Math.min(rawLimit, SESSION_CLEANUP_BATCH));
    const deleted = await cleanupExpiredSessionsInDb(ctx, safeLimit);
    return { deleted };
  },
});

export const cleanupExpiredSessionsInternal = internalMutation({
  args: {},
  handler: async (ctx) => {
    const deleted = await cleanupExpiredSessionsInDb(ctx, SESSION_CLEANUP_BATCH);
    return { deleted };
  },
});

export const me = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!args.token) return null;
    const tokenHash = await sha256Hex(args.token);
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token_hash", (q: any) => q.eq("tokenHash", tokenHash))
      .unique();
    if (!session) return null;
    if (session.expiresAt < Date.now()) return null;
    const user = await ctx.db.get(session.userId);
    if (!user) return null;
    return { id: user._id, email: user.email, displayName: user.displayName };
  },
});
