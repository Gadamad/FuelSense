import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  meals: defineTable({
    photoId: v.id("_storage"),
    foodName: v.optional(v.string()),
    comment: v.optional(v.string()),
    customNote: v.optional(v.string()),
    calories: v.number(),
    protein: v.number(),
    carbs: v.number(),
    fat: v.number(),
    healthScore: v.number(),
    aiInsight: v.string(),
    fitnessTimingInsight: v.optional(v.string()),
    fitnessScore: v.optional(v.number()),
    trainingContext: v.optional(v.union(v.literal("before"), v.literal("after"))),
    hoursFromTraining: v.optional(v.number()),
    timestamp: v.number(),
  }).index("by_timestamp", ["timestamp"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
