import {
  mutationGeneric,
  queryGeneric,
  type GenericMutationCtx,
  type GenericQueryCtx,
  type MutationBuilder,
  type QueryBuilder,
} from "convex/server";
import type { GenericId } from "convex/values";
import { ConvexError, v } from "convex/values";
import {
  DEFAULT_DAY_MESSAGES,
  DEFAULT_TRIBUTE,
  SIGN_OFF,
} from "../src/data/defaultMessages";
import type {
  CalendarDayView,
  CalendarStateView,
  CrossStatus,
  TributeManifestView,
  TributePhotoView,
  VisitorRole,
} from "../src/types/calendar";
import { getServerEnv, requireSession, resolveSession } from "./auth";
import { seedDatabase, type AppDataModel } from "./seed";

const query = queryGeneric as QueryBuilder<AppDataModel, "public">;
const mutation = mutationGeneric as MutationBuilder<AppDataModel, "public">;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export interface CalendarClock {
  timezone: string;
  currentDateIso: string;
  year: number;
  month: number;
  dayOfMonth: number;
  unlockedUpToDay: number;
}

export function getCalendarClock(nowMs: number = Date.now()): CalendarClock {
  const timezone = getServerEnv("CALENDAR_TIMEZONE") ?? "Asia/Kolkata";
  let currentDateIso: string;

  try {
    currentDateIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(nowMs));
  } catch {
    currentDateIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(nowMs));
  }

  const [yearStr, monthStr, dayStr] = currentDateIso.split("-");
  const year = Number.parseInt(yearStr ?? "2026", 10);
  const month = Number.parseInt(monthStr ?? "12", 10);
  const dayOfMonth = Number.parseInt(dayStr ?? "1", 10);

  let unlockedUpToDay: number;
  if (year > 2026) {
    unlockedUpToDay = 29;
  } else if (year === 2026 && month === 12) {
    unlockedUpToDay = Math.min(29, Math.max(1, dayOfMonth));
  } else {
    unlockedUpToDay = 1;
  }

  return {
    timezone,
    currentDateIso,
    year,
    month,
    dayOfMonth,
    unlockedUpToDay,
  };
}

export function computeCrossStatus(
  shauryaCrossedAt: number | null,
  shaheeCrossedAt: number | null
): CrossStatus {
  if (shauryaCrossedAt !== null && shaheeCrossedAt !== null) {
    return "both";
  }
  if (shauryaCrossedAt !== null) {
    return "shaurya_only";
  }
  if (shaheeCrossedAt !== null) {
    return "shahee_only";
  }
  return "uncrossed";
}

export function getDec2026WeekdayLabel(day: number): string {
  const weekdayIdx = new Date(Date.UTC(2026, 11, day)).getUTCDay();
  return WEEKDAYS[weekdayIdx] ?? "Tue";
}

export interface DaySourceRecord {
  day: number;
  title: string;
  message: string;
  shauryaCrossedAt?: number;
  shaheeCrossedAt?: number;
  photoStorageId?: GenericId<"_storage">;
  photoUrl?: string;
  updatedAt: number;
}

export async function buildDayView(
  ctx: GenericQueryCtx<AppDataModel> | GenericMutationCtx<AppDataModel>,
  source: DaySourceRecord,
  options: {
    clock: CalendarClock;
    role: VisitorRole | null;
    previewMode: boolean;
  }
): Promise<CalendarDayView> {
  const { clock, role, previewMode } = options;
  const isDateUnlocked = source.day <= clock.unlockedUpToDay;
  const isToday =
    clock.year === 2026 &&
    clock.month === 12 &&
    clock.dayOfMonth === source.day;
  const isDec29 = source.day === 29;

  const shauryaCrossedAt = source.shauryaCrossedAt ?? null;
  const shaheeCrossedAt = source.shaheeCrossedAt ?? null;
  const crossStatus = computeCrossStatus(shauryaCrossedAt, shaheeCrossedAt);

  const canReadContent =
    role !== null && (isDateUnlocked || (role === "shaurya" && previewMode));

  const isRevealed =
    role === "shaurya"
      ? shauryaCrossedAt !== null || previewMode
      : role === "shahee"
        ? shaheeCrossedAt !== null
        : false;

  let resolvedPhotoUrl: string | null = null;
  if (canReadContent) {
    if (source.photoStorageId) {
      resolvedPhotoUrl = await ctx.storage.getUrl(source.photoStorageId);
    }
    if (!resolvedPhotoUrl && source.photoUrl) {
      resolvedPhotoUrl = source.photoUrl;
    }
  }

  return {
    day: source.day,
    dateLabel: `Dec ${source.day}`,
    weekdayLabel: getDec2026WeekdayLabel(source.day),
    title: canReadContent ? source.title : null,
    message: canReadContent ? source.message : null,
    signOff: canReadContent ? SIGN_OFF : null,
    isDateUnlocked,
    isToday,
    isDec29,
    isRevealed,
    shauryaCrossedAt,
    shaheeCrossedAt,
    crossStatus,
    photoUrl: resolvedPhotoUrl,
    updatedAt: source.updatedAt,
  };
}

export interface TributeSourceRecord {
  headline: string;
  finaleMessage: string;
  videoStorageId?: GenericId<"_storage">;
  videoUrl?: string;
  audioStorageId?: GenericId<"_storage">;
  audioUrl?: string;
  photos: Array<{
    storageId?: GenericId<"_storage">;
    url?: string;
    caption: string;
  }>;
  updatedAt: number;
}

export async function buildTributeManifestView(
  ctx: GenericQueryCtx<AppDataModel> | GenericMutationCtx<AppDataModel>,
  source: TributeSourceRecord | null,
  options: {
    clock: CalendarClock;
    role: VisitorRole | null;
    previewMode: boolean;
  }
): Promise<TributeManifestView> {
  const { clock, role, previewMode } = options;
  const isUnlocked =
    role !== null &&
    (clock.unlockedUpToDay >= 29 || (role === "shaurya" && previewMode));

  const headline = source?.headline ?? DEFAULT_TRIBUTE.headline;

  if (!isUnlocked) {
    return {
      isUnlocked: false,
      headline,
      finaleMessage: "",
      videoUrl: null,
      audioUrl: null,
      photos: [],
      updatedAt: source?.updatedAt ?? 0,
    };
  }

  let videoUrl: string | null = null;
  if (source?.videoStorageId) {
    videoUrl = await ctx.storage.getUrl(source.videoStorageId);
  }
  if (!videoUrl && source?.videoUrl) {
    videoUrl = source.videoUrl;
  }

  let audioUrl: string | null = null;
  if (source?.audioStorageId) {
    audioUrl = await ctx.storage.getUrl(source.audioStorageId);
  }
  if (!audioUrl && source?.audioUrl) {
    audioUrl = source.audioUrl;
  }

  const photos: TributePhotoView[] = await Promise.all(
    (source?.photos ?? []).map(async (photo) => {
      let url: string | null = null;
      if (photo.storageId) {
        url = await ctx.storage.getUrl(photo.storageId);
      }
      if (!url && photo.url) {
        url = photo.url;
      }
      return {
        url,
        caption: photo.caption,
      };
    })
  );

  return {
    isUnlocked: true,
    headline,
    finaleMessage: source?.finaleMessage ?? DEFAULT_TRIBUTE.finaleMessage,
    videoUrl,
    audioUrl,
    photos,
    updatedAt: source?.updatedAt ?? 0,
  };
}

export const getCalendarState = query({
  args: {
    token: v.optional(v.string()),
    previewMode: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<CalendarStateView> => {
    const session = await resolveSession(ctx, args.token);
    const role: VisitorRole | null = session?.role ?? null;
    const previewMode = Boolean(args.previewMode && role === "shaurya");
    const clock = getCalendarClock();

    const dayDocs = await ctx.db.query("days").collect();
    const docsByDay = new Map(dayDocs.map((doc) => [doc.day, doc]));

    const days: CalendarDayView[] = [];
    let crossedByShauryaCount = 0;
    let crossedByShaheeCount = 0;
    let bothCrossedCount = 0;

    for (const fallback of DEFAULT_DAY_MESSAGES) {
      const existing = docsByDay.get(fallback.day);
      const source: DaySourceRecord = existing ?? {
        day: fallback.day,
        title: fallback.title,
        message: fallback.message,
        updatedAt: 0,
      };

      const view = await buildDayView(ctx, source, {
        clock,
        role,
        previewMode,
      });

      if (view.shauryaCrossedAt !== null) {
        crossedByShauryaCount += 1;
      }
      if (view.shaheeCrossedAt !== null) {
        crossedByShaheeCount += 1;
      }
      if (view.crossStatus === "both") {
        bothCrossedCount += 1;
      }

      days.push(view);
    }

    return {
      role,
      previewMode,
      timezone: clock.timezone,
      currentDateIso: clock.currentDateIso,
      unlockedUpToDay: clock.unlockedUpToDay,
      totalDays: 29,
      crossedByShauryaCount,
      crossedByShaheeCount,
      bothCrossedCount,
      tributeAvailable: clock.unlockedUpToDay >= 29 || previewMode,
      days,
    };
  },
});

export const crossDay = mutation({
  args: {
    token: v.string(),
    day: v.number(),
  },
  handler: async (ctx, args): Promise<CalendarDayView> => {
    const session = await requireSession(ctx, args.token);

    if (!Number.isInteger(args.day) || args.day < 1 || args.day > 29) {
      throw new ConvexError("Day must be between December 1 and December 29.");
    }

    const clock = getCalendarClock();
    const isDateUnlocked = args.day <= clock.unlockedUpToDay;

    if (!isDateUnlocked && session.role !== "shaurya") {
      throw new ConvexError("This December note has not unlocked yet.");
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
    if (session.role === "shaurya" && doc.shauryaCrossedAt === undefined) {
      await ctx.db.patch(doc._id, {
        shauryaCrossedAt: now,
        updatedAt: now,
      });
      doc = { ...doc, shauryaCrossedAt: now, updatedAt: now };
    } else if (
      session.role === "shahee" &&
      doc.shaheeCrossedAt === undefined
    ) {
      await ctx.db.patch(doc._id, {
        shaheeCrossedAt: now,
        updatedAt: now,
      });
      doc = { ...doc, shaheeCrossedAt: now, updatedAt: now };
    }

    return await buildDayView(ctx, doc, {
      clock,
      role: session.role,
      previewMode: session.role === "shaurya",
    });
  },
});

export const getTributeManifest = query({
  args: {
    token: v.optional(v.string()),
    previewMode: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<TributeManifestView> => {
    const session = await resolveSession(ctx, args.token);
    const role: VisitorRole | null = session?.role ?? null;
    const previewMode = Boolean(args.previewMode && role === "shaurya");
    const clock = getCalendarClock();

    const tributeDoc = await ctx.db
      .query("tribute")
      .withIndex("by_key", (q) => q.eq("singletonKey", "dec29"))
      .first();

    return await buildTributeManifestView(ctx, tributeDoc, {
      clock,
      role,
      previewMode,
    });
  },
});
