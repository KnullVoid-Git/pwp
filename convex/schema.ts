import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  days: defineTable({
    day: v.number(),
    title: v.string(),
    message: v.string(),
    shauryaCrossedAt: v.optional(v.number()),
    shaheeCrossedAt: v.optional(v.number()),
    photoStorageId: v.optional(v.id("_storage")),
    photoUrl: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_day", ["day"]),

  tribute: defineTable({
    singletonKey: v.string(),
    headline: v.string(),
    finaleMessage: v.string(),
    videoStorageId: v.optional(v.id("_storage")),
    videoUrl: v.optional(v.string()),
    audioStorageId: v.optional(v.id("_storage")),
    audioUrl: v.optional(v.string()),
    photos: v.array(
      v.object({
        storageId: v.optional(v.id("_storage")),
        url: v.optional(v.string()),
        caption: v.string(),
      })
    ),
    updatedAt: v.number(),
  }).index("by_key", ["singletonKey"]),

  sessions: defineTable({
    token: v.string(),
    role: v.union(v.literal("shaurya"), v.literal("shahee")),
    createdAt: v.number(),
    expiresAt: v.number(),
  }).index("by_token", ["token"]),
});
