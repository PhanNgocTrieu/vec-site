import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { signInWithCode } from "./helpers/login";
import {
    deleteTestUser,
    profileStatus,
    findUserId,
} from "./helpers/test-users";

// 001 T028: pnpm bootstrap:admin on Supabase local creates a System admin who can sign in.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const run = (args: string[]) =>
    execFileSync("node", ["scripts/bootstrap-admin.mts", ...args], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
    });

test("the first System admin is created and can sign in", async ({
    page,
}, testInfo) => {
    const email = fakeEmail(`bootstrap-${testInfo.project.name}`);
    await deleteTestUser(email);

    expect(
        run([email, "Fake Bootstrap Admin", "--position", "staff"]),
    ).toContain("Created the System admin.");
    // A second run changes nothing.
    expect(() =>
        run([email, "Fake Bootstrap Admin", "--position", "staff"]),
    ).toThrow(/already has an account/);

    await signInWithCode(page, email);
    await expect(
        page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    // System admin: the user, title and audit log pages open (Staff alone has none).
    for (const path of ["/admin/users", "/admin/titles", "/admin/audit-log"]) {
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
    const id = await findUserId(email);
    expect(await profileStatus(id!)).toBe("active");
    await deleteTestUser(email);
});
