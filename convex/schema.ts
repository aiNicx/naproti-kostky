import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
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
});
