import { describe, expect, it } from "vitest";

import { LIMITS } from "@/lib/constants";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  sanitizeNextPath,
  signupSchema,
} from "@/lib/validation/auth";
import { dishQuerySchema, dishSaveSchema } from "@/lib/validation/dish";
import { groceryCheckedBodySchema, groceryPeopleQuerySchema } from "@/lib/validation/grocery";
import { deleteAccountSchema, updateMeSchema } from "@/lib/validation/me";
import {
  addDaySlotSchema,
  dayIndexParamSchema,
  generatePlanSchema,
  reshufflePlanSchema,
  updatePlanSchema,
  updateSlotDishSchema,
} from "@/lib/validation/plan";
import { createTagSchema, updateTagSchema } from "@/lib/validation/tag";
import { templateSaveSchema } from "@/lib/validation/template";

const UUID_1 = "00000000-0000-4000-8000-000000000001";
const UUID_2 = "00000000-0000-4000-8000-000000000002";

describe("auth validation & sanitizeNextPath (docs/05 §3.3, docs/01 S1–S4)", () => {
  it("sanitizes next path against open redirects", () => {
    expect(sanitizeNextPath("/plans/123?tab=groceries")).toBe("/plans/123?tab=groceries");
    expect(sanitizeNextPath("/")).toBe("/");
    expect(sanitizeNextPath(null)).toBe("/");
    expect(sanitizeNextPath("")).toBe("/");
    expect(sanitizeNextPath("//evil.com")).toBe("/");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/");
    expect(sanitizeNextPath("https://evil.com")).toBe("/");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/");
    expect(sanitizeNextPath("/dishes\nSet-Cookie:x")).toBe("/");
  });

  it("validates login, signup, forgot-password, and reset-password schemas", () => {
    expect(loginSchema.parse({ email: "  User@Example.com ", password: "x", extra: 1 })).toEqual({
      email: "user@example.com",
      password: "x",
    });

    expect(
      signupSchema.parse({
        displayName: "   ",
        email: "Chef@Example.com",
        password: "password123",
      }),
    ).toEqual({
      displayName: null,
      email: "chef@example.com",
      password: "password123",
    });

    expect(forgotPasswordSchema.safeParse({ email: "not-an-email" }).success).toBe(false);

    expect(
      resetPasswordSchema.safeParse({ password: "short", confirmPassword: "short" }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ password: "password123", confirmPassword: "different" })
        .success,
    ).toBe(false);
    expect(
      resetPasswordSchema.parse({ password: "password123", confirmPassword: "password123" }),
    ).toEqual({ password: "password123", confirmPassword: "password123" });
  });
});

describe("me & tag validation (docs/03 §6.1–6.2)", () => {
  it("coerces empty displayName to null and enforces DELETE confirmation", () => {
    expect(updateMeSchema.parse({ displayName: "   " })).toEqual({ displayName: null });
    expect(updateMeSchema.parse({ displayName: "  Ada  ", extra: true })).toEqual({
      displayName: "Ada",
    });
    expect(updateMeSchema.safeParse({ displayName: "a".repeat(41) }).success).toBe(false);

    expect(deleteAccountSchema.safeParse({ confirm: "DELETE" }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirm: "delete" }).success).toBe(false);
  });

  it("enforces tag create/update rules and rejects empty update or control chars", () => {
    expect(createTagSchema.parse({ name: "  Quick Breakfast ", color: "sun" })).toEqual({
      name: "Quick Breakfast",
      color: "sun",
    });
    expect(createTagSchema.safeParse({ name: "Bad\nTag", color: "leaf" }).success).toBe(false);
    expect(updateTagSchema.safeParse({}).success).toBe(false);
    expect(updateTagSchema.safeParse({ color: "teal" }).success).toBe(true);
  });
});

describe("dish validation (docs/03 §2, §6.3, NN-04)", () => {
  it("strips unknown keys, converts blank optional strings to null, coerces pinch quantity to 1, and accepts 0..8 tags", () => {
    const parsed = dishSaveSchema.parse({
      name: "  Palak   paneer ",
      instructions: "   ",
      youtubeUrl: "",
      tagIds: [],
      ingredients: [
        { name: "  Baby   Spinach ", quantity: 150.125, unit: "g" },
        { name: "Salt", quantity: 99, unit: "pinch" },
      ],
      unknownField: "strip-me",
    });

    expect(parsed).toEqual({
      name: "Palak paneer",
      instructions: null,
      youtubeUrl: null,
      tagIds: [],
      ingredients: [
        { name: "Baby Spinach", quantity: 150.125, unit: "g" },
        { name: "Salt", quantity: 1, unit: "pinch" },
      ],
    });
  });

  it("rejects duplicate tagIds, > 8 tags, bad quantities (>3 decimals or 0), invalid units, and bad YouTube links", () => {
    const base = {
      name: "Soup",
      instructions: null,
      youtubeUrl: null,
      tagIds: [UUID_1],
      ingredients: [{ name: "Water", quantity: 250, unit: "ml" }],
    };

    expect(dishSaveSchema.safeParse({ ...base, tagIds: [UUID_1, UUID_1] }).success).toBe(false);
    expect(
      dishSaveSchema.safeParse({
        ...base,
        tagIds: Array.from(
          { length: LIMITS.TAGS_PER_DISH_MAX + 1 },
          (_, i) => `00000000-0000-4000-8000-00000000000${i}`,
        ),
      }).success,
    ).toBe(false);
    expect(dishSaveSchema.safeParse({ ...base, ingredients: [] }).success).toBe(false);
    expect(
      dishSaveSchema.safeParse({
        ...base,
        ingredients: [{ name: "Water", quantity: 0.1234, unit: "ml" }],
      }).success,
    ).toBe(false);
    expect(
      dishSaveSchema.safeParse({
        ...base,
        ingredients: [{ name: "Water", quantity: 100, unit: "kg" }],
      }).success,
    ).toBe(false);
    expect(dishSaveSchema.safeParse({ ...base, youtubeUrl: "https://vimeo.com/123" }).success).toBe(
      false,
    );
    expect(
      dishSaveSchema.parse({
        ...base,
        youtubeUrl: "  https://youtu.be/dQw4w9WgXcQ  ",
      }).youtubeUrl,
    ).toBe("https://youtu.be/dQw4w9WgXcQ");
  });

  it("parses GET /dishes query parameters", () => {
    expect(
      dishQuerySchema.parse({
        q: "  paneer ",
        tagIds: `${UUID_1},${UUID_2}`,
        tagMatch: "all",
        sort: "newest",
      }),
    ).toEqual({
      q: "paneer",
      tagIds: [UUID_1, UUID_2],
      tagMatch: "all",
      sort: "newest",
    });

    expect(dishQuerySchema.safeParse({ tagIds: "not-a-uuid" }).success).toBe(false);
  });
});

describe("template, plan, and grocery validation (docs/03 §6.4–6.7)", () => {
  it("validates templates allowing repeated tags up to 12", () => {
    const res = templateSaveSchema.parse({
      name: "  Busy Weekday  ",
      isDefault: true,
      tagIds: [UUID_1, UUID_1, UUID_2],
    });
    expect(res.name).toBe("Busy Weekday");
    expect(
      templateSaveSchema.safeParse({ name: "Empty", isDefault: false, tagIds: [] }).success,
    ).toBe(false);
  });

  it("validates plan generate, update, reshuffle, slot updates, and dayIndex", () => {
    expect(
      generatePlanSchema.parse({
        timeframe: "week",
        startDate: "2026-12-01",
        templateId: UUID_1,
        peopleCount: 4,
        name: "   ",
      }),
    ).toEqual({
      timeframe: "week",
      startDate: "2026-12-01",
      templateId: UUID_1,
      peopleCount: 4,
      name: null,
    });

    expect(
      generatePlanSchema.safeParse({
        timeframe: "week",
        startDate: "2026-02-30",
        templateId: UUID_1,
        peopleCount: 1,
      }).success,
    ).toBe(false);

    expect(updatePlanSchema.safeParse({}).success).toBe(false);
    expect(updatePlanSchema.safeParse({ peopleCount: 20 }).success).toBe(true);
    expect(updatePlanSchema.safeParse({ peopleCount: 21 }).success).toBe(false);

    expect(reshufflePlanSchema.parse({ scope: "empty" })).toEqual({ scope: "empty" });
    expect(reshufflePlanSchema.safeParse({ scope: "partial" }).success).toBe(false);

    expect(updateSlotDishSchema.parse({ dishId: null })).toEqual({ dishId: null });
    expect(addDaySlotSchema.parse({ tagId: UUID_1 })).toEqual({ tagId: UUID_1 });
    expect(dayIndexParamSchema.safeParse("0").success).toBe(true);
    expect(dayIndexParamSchema.safeParse("30").success).toBe(false);
  });

  it("validates grocery people query and checked keys cap", () => {
    expect(groceryPeopleQuerySchema.parse({ people: "4" })).toEqual({ people: 4 });
    expect(groceryCheckedBodySchema.parse({ keys: ["salt|pinch"] })).toEqual({
      keys: ["salt|pinch"],
    });
    expect(
      groceryCheckedBodySchema.safeParse({
        keys: Array.from({ length: LIMITS.CHECKED_KEYS_MAX + 1 }, (_, i) => `k${i}|g`),
      }).success,
    ).toBe(false);
  });
});
