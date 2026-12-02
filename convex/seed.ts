import {
  internalMutationGeneric,
  mutationGeneric,
  type DataModelFromSchemaDefinition,
  type GenericMutationCtx,
  type MutationBuilder,
} from "convex/server";
import { DEFAULT_DAY_MESSAGES, DEFAULT_TRIBUTE } from "../src/data/defaultMessages";
import schema from "./schema";

export type AppDataModel = DataModelFromSchemaDefinition<typeof schema>;

const mutation = mutationGeneric as MutationBuilder<AppDataModel, "public">;
const internalMutation = internalMutationGeneric as MutationBuilder<
  AppDataModel,
  "internal"
>;

export async function seedDatabase(ctx: GenericMutationCtx<AppDataModel>) {
  const now = Date.now();
  const existingDays = await ctx.db.query("days").collect();
  const existingDayNumbers = new Set(existingDays.map((doc) => doc.day));

  let seededDays = 0;
  for (const entry of DEFAULT_DAY_MESSAGES) {
    if (!existingDayNumbers.has(entry.day)) {
      await ctx.db.insert("days", {
        day: entry.day,
        title: entry.title,
        message: entry.message,
        updatedAt: now,
      });
      seededDays += 1;
    }
  }

  const existingTribute = await ctx.db
    .query("tribute")
    .withIndex("by_key", (q) => q.eq("singletonKey", DEFAULT_TRIBUTE.singletonKey))
    .first();

  let seededTribute = false;
  if (!existingTribute) {
    await ctx.db.insert("tribute", {
      singletonKey: DEFAULT_TRIBUTE.singletonKey,
      headline: DEFAULT_TRIBUTE.headline,
      finaleMessage: DEFAULT_TRIBUTE.finaleMessage,
      photos: [],
      updatedAt: now,
    });
    seededTribute = true;
  }

  return { seededDays, seededTribute };
}

export const ensureSeeded = mutation({
  args: {},
  handler: async (ctx) => {
    return await seedDatabase(ctx);
  },
});

export const ensureSeededInternal = internalMutation({
  args: {},
  handler: async (ctx) => {
    return await seedDatabase(ctx);
  },
});
