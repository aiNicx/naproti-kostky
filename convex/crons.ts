import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "cleanup expired auth sessions",
  { hours: 1 },
  internal.auth.cleanupExpiredSessionsInternal,
  {},
);

crons.interval(
  "cleanup stale online memberships",
  { minutes: 10 },
  internal.onlineRooms.cleanupInactiveMembershipsInternal,
  {},
);

export default crons;
