import { v } from "convex/values";
import { mutation, query, action } from "./_generated/server";
import { api } from "./_generated/api";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const analyzeMeal = action({
  args: {
    storageId: v.id("_storage"),
    comment: v.optional(v.string()),
    trainingContext: v.optional(v.union(v.literal("before"), v.literal("after"))),
    hoursFromTraining: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // Get the image URL from storage
    const imageUrl = await ctx.storage.getUrl(args.storageId);

    if (!imageUrl) {
      throw new Error("Failed to get image URL from storage");
    }

    // Call CaloAI API
    const requestBody = {
      image_url: imageUrl,
      extra: args.comment || "Meal nutrition analysis"
    };

    const caloaiResponse = await fetch("https://caloai.p.rapidapi.com/v1", {
      method: "POST",
      headers: {
        "x-rapidapi-key": process.env.RAPIDAPI_KEY!,
        "x-rapidapi-host": "caloai.p.rapidapi.com",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    if (!caloaiResponse.ok) {
      const errorText = await caloaiResponse.text();
      throw new Error(`CaloAI API error: ${caloaiResponse.status} ${caloaiResponse.statusText} - ${errorText}`);
    }

    const caloaiData = await caloaiResponse.json();

    if (caloaiData.status !== "success") {
      throw new Error("CaloAI API returned unsuccessful status");
    }

    // Extract nutrition data from CaloAI response
    const { proteins, fats, carbs, calories, healthy_points } = caloaiData.response;
    const protein = proteins;
    const fat = fats;
    const healthScore = Math.round(healthy_points * 10); // Convert 0-10 scale to 0-100

    // Generate AI insights (nutrition + optional fitness timing)
    const nutritionPrompt = `You are a calm nutrition assistant.

Meal details:
- Calories: ${calories}
- Protein: ${protein}g (${Math.round((protein * 4 / calories) * 100)}%)
- Carbs: ${carbs}g (${Math.round((carbs * 4 / calories) * 100)}%)
- Fat: ${fat}g (${Math.round((fat * 9 / calories) * 100)}%)
- Health score: ${healthScore}/100
${args.comment ? `- Meal description: "${args.comment}"` : ""}

Explain the meal's nutritional value in plain language. Focus on what makes this meal beneficial or areas for improvement.

Keep it concise (3–5 sentences), informational, and friendly.
Avoid medical advice and unnecessary numbers.
End with a soft, optional suggestion.`;

    const nutritionResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: nutritionPrompt }],
    });

    const aiInsight = nutritionResponse.choices[0].message.content || "This looks like a balanced meal. Enjoy it mindfully!";

    // Generate AI food name
    const foodNamePrompt = `Based on this meal data, suggest a short, descriptive food name (2-4 words max):
${args.comment ? `User description: "${args.comment}"` : ""}
Calories: ${calories}, Protein: ${protein}g, Carbs: ${carbs}g, Fat: ${fat}g

Examples: "Chicken & Rice Bowl", "Protein Smoothie", "Salmon Salad", "Pasta Carbonara", "Mixed Nuts Snack"

Only return the food name, nothing else.`;

    const foodNameResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: foodNamePrompt }],
    });

    const foodName = foodNameResponse.choices[0].message.content?.trim() || "Unnamed Meal";

    // Generate fitness timing insight if training context is provided
    let fitnessTimingInsight: string | undefined;

    // Calculate fitness score if training context provided
    let fitnessScore: number | undefined;

    if (args.trainingContext && args.hoursFromTraining !== undefined) {
      // Calculate fitness score based on timing and macros
      const proteinPct = Math.round((protein * 4 / calories) * 100);
      const carbsPct = Math.round((carbs * 4 / calories) * 100);
      const fatPct = Math.round((fat * 9 / calories) * 100);

      // Timing Score (0-100)
      const idealHours = args.trainingContext === "before" ? 2 : 1;
      const hoursDiff = Math.abs(args.hoursFromTraining - idealHours);
      let timingScore = 100;
      if (hoursDiff <= 0.5) timingScore = 100;
      else if (hoursDiff <= 1) timingScore = 80;
      else if (hoursDiff <= 2) timingScore = 60;
      else if (hoursDiff <= 3) timingScore = 40;
      else if (hoursDiff <= 4) timingScore = 20;
      else timingScore = 10;

      // Macro Score (0-100) - more granular
      let macroScore = 0;
      if (args.trainingContext === "before") {
        // Pre-workout: favor carbs (40-60%), moderate protein (15-25%), low fat (<30%)
        // Carbs scoring
        if (carbsPct >= 40 && carbsPct <= 60) macroScore += 50;
        else if (carbsPct >= 30 && carbsPct < 40) macroScore += 35;
        else if (carbsPct > 60 && carbsPct <= 70) macroScore += 40;
        else if (carbsPct >= 20 && carbsPct < 30) macroScore += 20;
        else macroScore += 10;

        // Protein scoring
        if (proteinPct >= 15 && proteinPct <= 25) macroScore += 30;
        else if (proteinPct >= 10 && proteinPct < 15) macroScore += 20;
        else if (proteinPct > 25 && proteinPct <= 35) macroScore += 25;
        else macroScore += 10;

        // Fat penalty (high fat before workout is bad)
        if (fatPct < 20) macroScore += 20;
        else if (fatPct >= 20 && fatPct < 30) macroScore += 10;
        else macroScore += 0; // penalty for high fat
      } else {
        // Post-workout: favor protein (30-40%), carbs (30-50%), moderate fat
        // Protein scoring
        if (proteinPct >= 30 && proteinPct <= 40) macroScore += 50;
        else if (proteinPct >= 25 && proteinPct < 30) macroScore += 40;
        else if (proteinPct > 40 && proteinPct <= 50) macroScore += 45;
        else if (proteinPct >= 20 && proteinPct < 25) macroScore += 25;
        else macroScore += 10;

        // Carbs scoring
        if (carbsPct >= 30 && carbsPct <= 50) macroScore += 40;
        else if (carbsPct >= 20 && carbsPct < 30) macroScore += 30;
        else if (carbsPct > 50 && carbsPct <= 60) macroScore += 35;
        else if (carbsPct >= 15 && carbsPct < 20) macroScore += 15;
        else macroScore += 5;

        // Fat is okay post-workout
        if (fatPct < 30) macroScore += 10;
        else if (fatPct >= 30 && fatPct < 40) macroScore += 5;
        else macroScore += 0;
      }

      fitnessScore = Math.round((timingScore * 0.4) + (macroScore * 0.6));

      // Generate insight that correlates with the score
      const timingPrompt = `You are a brutally honest fitness coach who tells it like it is - but in a friendly way.

Meal: ${calories} cal, ${proteinPct}% protein, ${carbsPct}% carbs, ${fatPct}% fat
Timing: ${args.hoursFromTraining}h ${args.trainingContext === "before" ? "before" : "after"} training
Fitness Score: ${fitnessScore}/100

BE BRUTALLY HONEST. Don't sugarcoat. Your feedback MUST match this score:
- 80-100: "This is solid!" Be enthusiastic about what's working.
- 60-79: "Not bad, but..." Point out what's holding it back.
- 40-59: "Honestly, this isn't great for training." Explain why it'll hurt performance.
- 0-39: "This is working against you." Be blunt about the negative impact (energy crash, poor recovery, sluggish performance, wasted workout).

In 2 sentences:
1. Tell them straight up if this meal timing/macros will help or hurt their training
2. Give ONE specific action to fix it

Be friendly but DON'T hold back the truth. If it's bad for training, say so clearly.`;

      const timingResponse = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: timingPrompt }],
      });

      fitnessTimingInsight = timingResponse.choices[0].message.content || undefined;
    }

    // Save to database
    await ctx.runMutation(api.meals.saveMeal, {
      photoId: args.storageId,
      foodName,
      comment: args.comment,
      calories,
      protein,
      carbs,
      fat,
      healthScore,
      aiInsight,
      fitnessTimingInsight,
      fitnessScore,
      trainingContext: args.trainingContext,
      hoursFromTraining: args.hoursFromTraining,
      timestamp: Date.now(),
    });

    return {
      foodName,
      calories,
      protein,
      carbs,
      fat,
      healthScore,
      aiInsight,
      fitnessTimingInsight,
      fitnessScore,
    };
  },
});

export const saveMeal = mutation({
  args: {
    photoId: v.id("_storage"),
    foodName: v.string(),
    comment: v.optional(v.string()),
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
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("meals", args);
    return null;
  },
});

export const getTodaysMeals = query({
  args: {},
  handler: async (ctx) => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const startTimestamp = startOfDay.getTime();

    const meals = await ctx.db
      .query("meals")
      .withIndex("by_timestamp", (q) => q.gte("timestamp", startTimestamp))
      .order("desc")
      .collect();

    return Promise.all(
      meals.map(async (meal) => ({
        ...meal,
        photoUrl: await ctx.storage.getUrl(meal.photoId),
      }))
    );
  },
});

export const getMealsByDateRange = query({
  args: {
    startTimestamp: v.number(),
    endTimestamp: v.number(),
  },
  handler: async (ctx, args) => {
    const meals = await ctx.db
      .query("meals")
      .withIndex("by_timestamp", (q) =>
        q.gte("timestamp", args.startTimestamp).lte("timestamp", args.endTimestamp)
      )
      .order("desc")
      .collect();

    return Promise.all(
      meals.map(async (meal) => ({
        ...meal,
        photoUrl: await ctx.storage.getUrl(meal.photoId),
      }))
    );
  },
});

export const deleteMeal = mutation({
  args: {
    id: v.id("meals"),
  },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

export const updateMealFoodName = mutation({
  args: {
    id: v.id("meals"),
    foodName: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { foodName: args.foodName });
  },
});

export const updateMealCustomNote = mutation({
  args: {
    id: v.id("meals"),
    customNote: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { customNote: args.customNote });
  },
});
