import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs, signedInClient } from "./helpers/supabase-session";

// Announcement images on the Schedule (spec decision 79): by Sunday, added and deleted by
// who fills in the schedule, seen by every admin.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const BUCKET = "announcements";
const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
);
const image = (name: string) => ({ name, mimeType: "image/png", buffer: PNG });

test("announcement images are added to a Sunday, opened large, and deleted; Staff only look", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    // A month of its own per project, so parallel runs do not share images.
    const month = testInfo.project.name === "desktop" ? "2042-06" : "2042-08";
    const inMonth = `to_char(sunday, 'YYYY-MM') = '${month}'`;
    const rows = () =>
        queryLocal<{ id: string; sunday: string; file_path: string }>(
            `select id, sunday::text, file_path from public.schedule_announcements where ${inMonth} order by created_at`,
        );
    const clear = async () => {
        const left = queryLocal<{ file_path: string }>(
            `delete from public.schedule_announcements where ${inMonth} returning file_path`,
        ).map((r) => r.file_path);
        if (left.length === 0) return;
        const { supabase: core } = await signedInClient(fakeUsers.deacon);
        await core.storage.from(BUCKET).remove(left);
    };
    await clear();
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto(`/admin/schedule?month=${month}`);
        await hydrated(page, "[data-sunday] input");
        const card = page.getByRole("region", { name: /^Announcements/ });
        await expect(card).toContainText("No announcements this month.");

        await card.getByRole("button", { name: "Add announcements" }).click();
        const dialog = page.getByRole("dialog");
        const upload = dialog.getByRole("button", { name: "Upload" });
        await upload.click();
        await expect(dialog.getByRole("alert")).toHaveText(
            "Choose at least one image.",
        );
        // The second Sunday; one of the files is not an image: the others go in.
        await dialog.getByLabel("Sunday").selectOption({ index: 1 });
        await dialog.getByLabel("Images").setInputFiles([
            image("one.png"),
            {
                name: "notes.png",
                mimeType: "image/png",
                buffer: Buffer.from("not an image"),
            },
            image("two.png"),
        ]);
        await upload.click();
        await expect(dialog.getByRole("alert")).toContainText(
            "Could not add: notes.png.",
        );
        await dialog.getByRole("button", { name: "Close" }).click();
        const tiles = card.locator("[data-announcement]");
        await expect(tiles).toHaveCount(2);
        const saved = rows();
        expect(saved).toHaveLength(2);
        await expect(
            card.locator(`[data-announcement-day="${saved[0].sunday}"]`),
        ).toHaveCount(1);

        // Another one, then the "added" message.
        await card.getByRole("button", { name: "Add announcements" }).click();
        await dialog.getByLabel("Images").setInputFiles(image("three.png"));
        await upload.click();
        await expect(
            page
                .getByRole("status")
                .filter({ hasText: "Announcements added." }),
        ).toBeVisible();
        await expect(dialog).toBeHidden();
        await expect(tiles).toHaveCount(3);
        await expect(page).toHaveURL(new RegExp(`month=${month}$`));

        // Large, then the next one; closing goes back to the image last seen.
        const first = tiles.first().getByRole("button").first();
        await first.click();
        await expect(dialog).toContainText("1 / 3");
        const large = dialog.getByRole("img");
        await expect(large).toHaveJSProperty("complete", true);
        expect(
            await large.evaluate((el: HTMLImageElement) => el.naturalWidth),
        ).toBeGreaterThan(0);
        await page.keyboard.press("ArrowRight");
        await expect(dialog).toContainText("2 / 3");
        await dialog.getByRole("button", { name: "Next image" }).click();
        await expect(dialog).toContainText("3 / 3");
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(tiles.nth(2).getByRole("button").first()).toBeFocused();

        // The image is a JPEG for signed-in admin users only.
        const target = rows()[0];
        const src = `/admin/schedule/announcements/${target.id}`;
        const file = await page.request.get(src);
        expect(file.status()).toBe(200);
        expect(file.headers()["content-type"]).toBe("image/jpeg");
        const anonymous = await fetch(`${baseURL}${src}`, {
            redirect: "manual",
        });
        expect(anonymous.status).not.toBe(200);

        // Deleting takes the file away too.
        const gone = await page
            .locator(`#announcement-${target.id}`)
            .getByRole("img")
            .getAttribute("alt");
        await card.getByRole("button", { name: `Delete ${gone}` }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete" })
            .click();
        await expect(
            page
                .getByRole("status")
                .filter({ hasText: "Announcement deleted." }),
        ).toBeVisible();
        await expect(tiles).toHaveCount(2);
        expect(
            queryLocal<{ n: number }>(
                `select count(*)::int as n from storage.objects where bucket_id = '${BUCKET}' and name = '${target.file_path}'`,
            )[0].n,
        ).toBe(0);

        // Staff look at them, in their language, with nothing to add or delete.
        await context.clearCookies();
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await page.goto(`/admin/schedule?month=${month}`);
        const staffTiles = page.locator("[data-announcement]");
        await expect(staffTiles).toHaveCount(2);
        await expect(staffTiles.getByRole("button")).toHaveCount(2);
        await expect(
            page.getByRole("button", { name: /^(Add|Delete|Thêm|Xoá)/ }),
        ).toHaveCount(0);
    } finally {
        await clear();
    }
});
