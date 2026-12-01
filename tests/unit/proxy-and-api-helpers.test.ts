import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { mockGetUser, mockGetMe, mockUpdateDisplayName, mockDeleteAccount } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockGetMe: vi.fn(),
  mockUpdateDisplayName: vi.fn(),
  mockDeleteAccount: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

vi.mock("@/lib/services/account.service", () => ({
  getMe: mockGetMe,
  updateDisplayName: mockUpdateDisplayName,
  deleteAccount: mockDeleteAccount,
}));

import type { User } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import {
  DELETE as deleteMeHandler,
  GET as getMeHandler,
  PATCH as patchMeHandler,
} from "@/app/api/v1/me/route";
import { AppError } from "@/lib/api/errors";
import { mapProfileToMeDTO } from "@/lib/api/mappers";
import { assertSameOrigin } from "@/lib/api/origin";
import { parseUuidParam } from "@/lib/api/with-auth";
import { resolveProxyAction } from "@/lib/supabase/proxy";

describe("resolveProxyAction (docs/05 §3.2)", () => {
  it("protects app routes, root, and auth routes accurately", () => {
    expect(resolveProxyAction("/", "", false)).toEqual({ type: "redirect", location: "/login" });
    expect(resolveProxyAction("/", "", true)).toEqual({ type: "next" });

    expect(resolveProxyAction("/dishes", "", false)).toEqual({
      type: "redirect",
      location: "/login?next=%2Fdishes",
    });
    expect(resolveProxyAction("/plans/p1", "?tab=groceries", false)).toEqual({
      type: "redirect",
      location: "/login?next=%2Fplans%2Fp1%3Ftab%3Dgroceries",
    });

    expect(resolveProxyAction("/reset-password", "", false)).toEqual({
      type: "redirect",
      location: "/forgot-password",
    });
    expect(resolveProxyAction("/reset-password", "", true)).toEqual({ type: "next" });

    expect(resolveProxyAction("/login", "", true)).toEqual({ type: "redirect", location: "/" });
    expect(resolveProxyAction("/signup", "", true)).toEqual({ type: "redirect", location: "/" });
    expect(resolveProxyAction("/forgot-password", "", true)).toEqual({
      type: "redirect",
      location: "/",
    });

    expect(resolveProxyAction("/login", "", false)).toEqual({ type: "next" });
    expect(resolveProxyAction("/api/health", "", false)).toEqual({ type: "next" });
    expect(resolveProxyAction("/api/v1/me", "", false)).toEqual({ type: "next" });
    expect(resolveProxyAction("/auth/callback", "?code=abc", false)).toEqual({ type: "next" });
  });
});

describe("assertSameOrigin (docs/03 §1.5)", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  });

  it("allows GET requests and matching Origin mutations", () => {
    expect(() => assertSameOrigin(new Request("http://localhost:3000/api/v1/me"))).not.toThrow();

    expect(() =>
      assertSameOrigin(
        new Request("http://localhost:3000/api/v1/me", {
          method: "PATCH",
          headers: { origin: "http://localhost:3000" },
        }),
      ),
    ).not.toThrow();
  });

  it("rejects mismatched Origin or forced missing Origin with 403 BAD_ORIGIN", () => {
    try {
      assertSameOrigin(
        new Request("http://localhost:3000/api/v1/me", {
          method: "POST",
          headers: { origin: "https://evil.example" },
        }),
      );
      expect.fail("Expected BAD_ORIGIN");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe("BAD_ORIGIN");
      expect((err as AppError).status).toBe(403);
    }

    try {
      assertSameOrigin(new Request("http://localhost:3000/api/v1/me", { method: "DELETE" }), {
        force: true,
      });
      expect.fail("Expected BAD_ORIGIN for missing Origin");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe("BAD_ORIGIN");
      expect((err as AppError).status).toBe(403);
    }
  });
});

describe("parseUuidParam & mapProfileToMeDTO", () => {
  it("returns 404 AppError for malformed UUIDs", () => {
    expect(() => parseUuidParam("not-a-uuid")).toThrowError(AppError);
    try {
      parseUuidParam("not-a-uuid");
    } catch (err) {
      expect((err as AppError).code).toBe("NOT_FOUND");
      expect((err as AppError).status).toBe(404);
    }
    expect(parseUuidParam("00000000-0000-4000-8000-000000000001")).toBe(
      "00000000-0000-4000-8000-000000000001",
    );
  });

  it("identifies email vs google-only provider correctly", () => {
    const emailUser = {
      id: "u1",
      email: "a@example.com",
      app_metadata: { provider: "email", providers: ["email"] },
    } as unknown as User;
    expect(mapProfileToMeDTO(emailUser, { display_name: "Ananya" })).toEqual({
      id: "u1",
      email: "a@example.com",
      displayName: "Ananya",
      provider: "email",
    });

    const googleUser = {
      id: "u2",
      email: "g@example.com",
      app_metadata: { provider: "google", providers: ["google"] },
      identities: [{ provider: "google" }],
    } as unknown as User;
    expect(mapProfileToMeDTO(googleUser, null)).toEqual({
      id: "u2",
      email: "g@example.com",
      displayName: null,
      provider: "google",
    });
  });
});

describe("/api/v1/me route guards & validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  });

  it("returns 401 UNAUTHENTICATED when no valid user exists", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const res = await getMeHandler(new NextRequest("http://localhost:3000/api/v1/me"));
    expect(res.status).toBe(401);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("UNAUTHENTICATED");
  });

  it("returns 403 BAD_ORIGIN on foreign Origin before running service", async () => {
    const res = await patchMeHandler(
      new NextRequest("http://localhost:3000/api/v1/me", {
        method: "PATCH",
        headers: { origin: "https://evil.example", "content-type": "application/json" },
        body: JSON.stringify({ displayName: "Hack" }),
      }),
    );
    expect(res.status).toBe(403);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("BAD_ORIGIN");
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("returns 400 INVALID_JSON and 400 VALIDATION_ERROR cleanly", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });

    const badJsonRes = await patchMeHandler(
      new NextRequest("http://localhost:3000/api/v1/me", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: "{bad",
      }),
    );
    expect(badJsonRes.status).toBe(400);
    expect(((await badJsonRes.json()) as { error: { code: string } }).error.code).toBe(
      "INVALID_JSON",
    );

    const badDeleteRes = await deleteMeHandler(
      new NextRequest("http://localhost:3000/api/v1/me", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: "WRONG" }),
      }),
    );
    expect(badDeleteRes.status).toBe(400);
    expect(((await badDeleteRes.json()) as { error: { code: string } }).error.code).toBe(
      "VALIDATION_ERROR",
    );
    expect(mockDeleteAccount).not.toHaveBeenCalled();
  });
});
