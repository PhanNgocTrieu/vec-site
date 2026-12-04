import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/lib/auth/session";

// The helpers are server-only; in unit tests the marker module and the session are stubbed.
vi.mock("server-only", () => ({}));
const getCurrentUser = vi.fn<() => Promise<CurrentUser | null>>();
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));
const redirect = vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
});
vi.mock("next/navigation", () => ({ redirect }));

const {
    can,
    checkPermission,
    deniedResponse,
    requireActiveUser,
    requirePermission,
} = await import("@/lib/auth/permissions");

function user(
    status: string,
    permissions: string[],
    withProfile = true,
): CurrentUser {
    return {
        id: "aaaaaaaa-0000-4000-8000-000000000099",
        profile: withProfile
            ? {
                  id: "aaaaaaaa-0000-4000-8000-000000000099",
                  full_name: "Test User",
                  email: "test-user@vision-fake.test",
                  position_code: "staff",
                  locale: "en",
                  status,
              }
            : null,
        permissions: new Set(permissions),
    };
}

beforeEach(() => {
    getCurrentUser.mockReset();
    redirect.mockClear();
});

describe("can", () => {
    it("allows an active user who holds the permission", () => {
        expect(
            can(
                user("active", ["admin.access", "users.manage"]),
                "users.manage",
            ),
        ).toBe(true);
    });

    it("refuses a permission the user does not hold", () => {
        expect(can(user("active", ["admin.access"]), "users.manage")).toBe(
            false,
        );
    });

    it("refuses when signed out", () => {
        expect(can(null, "admin.access")).toBe(false);
    });

    it.each(["invited", "disabled"])(
        "refuses a %s profile even with permissions",
        (status) => {
            expect(can(user(status, ["admin.access"]), "admin.access")).toBe(
                false,
            );
        },
    );

    it("refuses a signed-in user without a profile", () => {
        expect(
            can(user("active", ["admin.access"], false), "admin.access"),
        ).toBe(false);
    });
});

describe("checkPermission", () => {
    it("returns 401 when signed out", async () => {
        getCurrentUser.mockResolvedValue(null);
        expect(await checkPermission("admin.access")).toEqual({
            ok: false,
            status: 401,
        });
    });

    it("returns 403 without the permission", async () => {
        getCurrentUser.mockResolvedValue(user("active", ["admin.access"]));
        expect(await checkPermission("audit.view")).toEqual({
            ok: false,
            status: 403,
        });
    });

    it("returns the user with the permission", async () => {
        const u = user("active", ["audit.view"]);
        getCurrentUser.mockResolvedValue(u);
        expect(await checkPermission("audit.view")).toEqual({
            ok: true,
            user: u,
        });
    });
});

describe("requirePermission", () => {
    it("redirects to the login page when signed out", async () => {
        getCurrentUser.mockResolvedValue(null);
        await expect(requirePermission("admin.access")).rejects.toThrow(
            "NEXT_REDIRECT",
        );
        expect(redirect).toHaveBeenCalledWith("/admin/login");
    });

    it("redirects to the forbidden page without the permission", async () => {
        getCurrentUser.mockResolvedValue(user("active", ["admin.access"]));
        await expect(requirePermission("users.manage")).rejects.toThrow(
            "NEXT_REDIRECT",
        );
        expect(redirect).toHaveBeenCalledWith("/admin/forbidden");
    });

    it("signs a disabled user out", async () => {
        getCurrentUser.mockResolvedValue(user("disabled", ["admin.access"]));
        await expect(requirePermission("admin.access")).rejects.toThrow(
            "NEXT_REDIRECT",
        );
        expect(redirect).toHaveBeenCalledWith(
            "/admin/auth/sign-out?reason=disabled",
        );
    });

    it("returns the user when allowed", async () => {
        const u = user("active", ["admin.access"]);
        getCurrentUser.mockResolvedValue(u);
        await expect(requirePermission("admin.access")).resolves.toEqual(u);
        expect(redirect).not.toHaveBeenCalled();
    });
});

describe("requireActiveUser", () => {
    it("redirects to the login page when signed out", async () => {
        getCurrentUser.mockResolvedValue(null);
        await expect(requireActiveUser()).rejects.toThrow("NEXT_REDIRECT");
        expect(redirect).toHaveBeenCalledWith("/admin/login");
    });

    it.each([
        ["disabled", true, "disabled"],
        ["invited", true, "not_invited"],
        ["active", false, "not_invited"],
    ])(
        "signs out a %s user (profile: %s) with reason %s",
        async (status, withProfile, reason) => {
            getCurrentUser.mockResolvedValue(user(status, [], withProfile));
            await expect(requireActiveUser()).rejects.toThrow("NEXT_REDIRECT");
            expect(redirect).toHaveBeenCalledWith(
                `/admin/auth/sign-out?reason=${reason}`,
            );
        },
    );

    it("returns an active user even without permissions (Staff, no responsibility)", async () => {
        const u = user("active", []);
        getCurrentUser.mockResolvedValue(u);
        await expect(requireActiveUser()).resolves.toEqual(u);
        expect(redirect).not.toHaveBeenCalled();
    });
});

describe("deniedResponse", () => {
    it.each([
        [401, "unauthenticated"],
        [403, "forbidden"],
    ] as const)("answers %i with a JSON error", async (status, error) => {
        const response = deniedResponse(status);
        expect(response.status).toBe(status);
        expect(await response.json()).toEqual({ error });
    });
});
