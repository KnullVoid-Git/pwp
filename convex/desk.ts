import {
  mutationGeneric,
  type MutationBuilder,
} from "convex/server";
import { ConvexError, v } from "convex/values";
import { DEFAULT_TRIBUTE } from "../src/data/defaultMessages";
import type {
  CalendarDayView,
  TributeManifestView,
} from "../src/types/calendar";
import { requireShaurya } from "./auth";
import {
  buildDayView,
  buildTributeManifestView,
  getCalendarClock,
} from "./calendar";
import { seedDatabase, type AppDataModel } from "./seed";

const mutation = mutationGeneric as MutationBuilder<AppDataModel, "public">;

export const generateUploadUrl = mutation({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args): Promise<string> => {
    await requireShaurya(ctx, args.token);
    return await ctx.storage.generateUploadUrl();
  },
});

export const updateDayMessage = mutation({
  args: {
    token: v.string(),
    day: v.number(),
    title: v.string(),
    message: v.string(),
    photoStorageId: v.optional(v.union(v.id("_storage"), v.null())),
    photoUrl: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args): Promise<CalendarDayView> => {
    await requireShaurya(ctx, args.token);

    if (!Number.isInteger(args.day) || args.day < 1 || args.day > 29) {
      throw new ConvexError("Day must be between 1 and 29.");
    }

    const trimmedTitle = args.title.trim();
    const trimmedMessage = args.message.trim();

    if (!trimmedTitle || !trimmedMessage) {
      throw new ConvexError("Both title and message are required.");
    }

    let doc = await ctx.db
      .query("days")
      .withIndex("by_day", (q) => q.eq("day", args.day))
      .first();

    if (!doc) {
      await seedDatabase(ctx);
      doc = await ctx.db
        .query("days")
        .withIndex("by_day", (q) => q.eq("day", args.day))
        .first();
    }

    if (!doc) {
      throw new ConvexError("Could not find that December day.");
    }

    const now = Date.now();
    const nextPhotoStorageId =
      args.photoStorageId === undefined
        ? doc.photoStorageId
        : args.photoStorageId === null
          ? undefined
          : args.photoStorageId;

    const nextPhotoUrl =
      args.photoUrl === undefined
        ? doc.photoUrl
        : args.photoUrl === null
          ? undefined
          : args.photoUrl.trim() || undefined;

    await ctx.db.patch(doc._id, {
      title: trimmedTitle,
      message: trimmedMessage,
      photoStorageId: nextPhotoStorageId,
      photoUrl: nextPhotoUrl,
      updatedAt: now,
    });

    const updated = {
      ...doc,
      title: trimmedTitle,
      message: trimmedMessage,
      photoStorageId: nextPhotoStorageId,
      photoUrl: nextPhotoUrl,
      updatedAt: now,
    };

    return await buildDayView(ctx, updated, {
      clock: getCalendarClock(),
      role: "shaurya",
      previewMode: true,
    });
  },
});

export const uncrossDay = mutation({
  args: {
    token: v.string(),
    day: v.number(),
    targetRole: v.optional(
      v.union(v.literal("shaurya"), v.literal("shahee"), v.literal("both"))
    ),
  },
  handler: async (ctx, args): Promise<CalendarDayView> => {
    await requireShaurya(ctx, args.token);

    if (!Number.isInteger(args.day) || args.day < 1 || args.day > 29) {
      throw new ConvexError("Day must be between 1 and 29.");
    }

    let doc = await ctx.db
      .query("days")
      .withIndex("by_day", (q) => q.eq("day", args.day))
      .first();

    if (!doc) {
      await seedDatabase(ctx);
      doc = await ctx.db
        .query("days")
        .withIndex("by_day", (q) => q.eq("day", args.day))
        .first();
    }

    if (!doc) {
      throw new ConvexError("Could not find that December day.");
    }

    const target = args.targetRole ?? "both";
    const now = Date.now();
    const nextShaurya =
      target === "shaurya" || target === "both"
        ? undefined
        : doc.shauryaCrossedAt;
    const nextShahee =
      target === "shahee" || target === "both"
        ? undefined
        : doc.shaheeCrossedAt;

    await ctx.db.patch(doc._id, {
      shauryaCrossedAt: nextShaurya,
      shaheeCrossedAt: nextShahee,
      updatedAt: now,
    });

    const updated = {
      ...doc,
      shauryaCrossedAt: nextShaurya,
      shaheeCrossedAt: nextShahee,
      updatedAt: now,
    };

    return await buildDayView(ctx, updated, {
      clock: getCalendarClock(),
      role: "shaurya",
      previewMode: true,
    });
  },
});

export const updateTribute = mutation({
  args: {
    token: v.string(),
    headline: v.string(),
    finaleMessage: v.string(),
    videoStorageId: v.optional(v.union(v.id("_storage"), v.null())),
    videoUrl: v.optional(v.union(v.string(), v.null())),
    audioStorageId: v.optional(v.union(v.id("_storage"), v.null())),
    audioUrl: v.optional(v.union(v.string(), v.null())),
    photos: v.optional(
      v.array(
        v.object({
          storageId: v.optional(v.id("_storage")),
          url: v.optional(v.string()),
          caption: v.string(),
        })
      )
    ),
  },
  handler: async (ctx, args): Promise<TributeManifestView> => {
    await requireShaurya(ctx, args.token);

    let doc = await ctx.db
      .query("tribute")
      .withIndex("by_key", (q) => q.eq("singletonKey", DEFAULT_TRIBUTE.singletonKey))
      .first();

    if (!doc) {
      await seedDatabase(ctx);
      doc = await ctx.db
        .query("tribute")
        .withIndex("by_key", (q) => q.eq("singletonKey", DEFAULT_TRIBUTE.singletonKey))
        .first();
    }

    if (!doc) {
      throw new ConvexError("Could not initialize the Dec 29 tribute record.");
    }

    const now = Date.now();
    const headline = args.headline.trim() || DEFAULT_TRIBUTE.headline;
    const finaleMessage =
      args.finaleMessage.trim() || DEFAULT_TRIBUTE.finaleMessage;

    const nextVideoStorageId =
      args.videoStorageId === undefined
        ? doc.videoStorageId
        : args.videoStorageId === null
          ? undefined
          : args.videoStorageId;

    const nextVideoUrl =
      args.videoUrl === undefined
        ? doc.videoUrl
        : args.videoUrl === null
          ? undefined
          : args.videoUrl.trim() || undefined;

    const nextAudioStorageId =
      args.audioStorageId === undefined
        ? doc.audioStorageId
        : args.audioStorageId === null
          ? undefined
          : args.audioStorageId;

    const nextAudioUrl =
      args.audioUrl === undefined
        ? doc.audioUrl
        : args.audioUrl === null
          ? undefined
          : args.audioUrl.trim() || undefined;

    const nextPhotos =
      args.photos === undefined
        ? doc.photos
        : args.photos.map((photo) => ({
            storageId: photo.storageId,
            url: photo.url?.trim() || undefined,
            caption: photo.caption.trim(),
          }));

    await ctx.db.patch(doc._id, {
      headline,
      finaleMessage,
      videoStorageId: nextVideoStorageId,
      videoUrl: nextVideoUrl,
      audioStorageId: nextAudioStorageId,
      audioUrl: nextAudioUrl,
      photos: nextPhotos,
      updatedAt: now,
    });

    const updated = {
      ...doc,
      headline,
      finaleMessage,
      videoStorageId: nextVideoStorageId,
      videoUrl: nextVideoUrl,
      audioStorageId: nextAudioStorageId,
      audioUrl: nextAudioUrl,
      photos: nextPhotos,
      updatedAt: now,
    };

    return await buildTributeManifestView(ctx, updated, {
      clock: getCalendarClock(),
      role: "shaurya",
      previewMode: true,
    });
  },
});
