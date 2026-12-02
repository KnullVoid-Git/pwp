import {
  mutationGeneric,
  type GenericMutationCtx,
  type GenericQueryCtx,
  type MutationBuilder,
} from "convex/server";
import { ConvexError, v } from "convex/values";
import type { SessionInfo, VisitorRole } from "../src/types/calendar";
import { seedDatabase, type AppDataModel } from "./seed";

const mutation = mutationGeneric as MutationBuilder<AppDataModel, "public">;

const SESSION_DURATION_MS = 60 * 24 * 60 * 60 * 1000;

export function getServerEnv(name: string): string | undefined {
  const proc = (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process;
  return proc?.env?.[name];
}

function generateHexToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}

export async function resolveSession(
  ctx: GenericQueryCtx<AppDataModel> | GenericMutationCtx<AppDataModel>,
  token?: string | null
) {
  const trimmed = token?.trim();
  if (!trimmed) {
    return null;
  }

  const session = await ctx.db
    .query("sessions")
    .withIndex("by_token", (q) => q.eq("token", trimmed))
    .first();

  if (!session || session.expiresAt <= Date.now()) {
    return null;
  }

  return session;
}

export async function requireSession(
  ctx: GenericQueryCtx<AppDataModel> | GenericMutationCtx<AppDataModel>,
  token: string
) {
  const session = await resolveSession(ctx, token);
  if (!session) {
    throw new ConvexError(
      "Your keepsake session has expired. Please enter your PIN again."
    );
  }
  return session;
}

export async function requireShaurya(
  ctx: GenericQueryCtx<AppDataModel> | GenericMutationCtx<AppDataModel>,
  token: string
) {
  const session = await requireSession(ctx, token);
  if (session.role !== "shaurya") {
    throw new ConvexError("Only Snowman can make changes from the Snowman Desk.");
  }
  return session;
}

export const verifyPin = mutation({
  args: {
    role: v.union(v.literal("shaurya"), v.literal("shahee")),
    pin: v.string(),
  },
  handler: async (ctx, args): Promise<SessionInfo> => {
    const expectedPin =
      args.role === "shaurya"
        ? getServerEnv("SHAURYA_PIN")
        : getServerEnv("SHAHEE_PIN");

    if (!expectedPin) {
      throw new ConvexError("Keepsake PIN environment variable is not configured.");
    }

    if (args.pin.trim() !== expectedPin) {
      throw new ConvexError("That secret PIN does not match this keepsake.");
    }

    const firstDay = await ctx.db.query("days").first();
    const existingTribute = await ctx.db
      .query("tribute")
      .withIndex("by_key", (q) => q.eq("singletonKey", "dec29"))
      .first();

    if (!firstDay || !existingTribute) {
      await seedDatabase(ctx);
    }

    const now = Date.now();
    const expiresAt = now + SESSION_DURATION_MS;
    const token = generateHexToken();

    await ctx.db.insert("sessions", {
      token,
      role: args.role as VisitorRole,
      createdAt: now,
      expiresAt,
    });

    return {
      token,
      role: args.role,
      expiresAt,
    };
  },
});
