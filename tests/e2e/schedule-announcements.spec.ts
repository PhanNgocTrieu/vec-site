import { expect, test, type Locator, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs, signedInClient } from "./helpers/supabase-session";

// The Schedule's logistics by month and announcement cards by Sunday (spec decision 80):
// written by who fills in the schedule, seen by every admin.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const BUCKET = "announcements";
const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
);

/** A seeded cell group (fake-data/seed/04-groups.sql). */
const GROUP = {
    id: "dddddddd-0000-4000-8000-000000000001",
    name: "Nhóm Hải Châu (giả)",
};

/** Opens the page as the user, ready to be used. */
async function open(page: Page, month: string) {
    await page.goto(`/admin/schedule?month=${month}`);
    await hydrated(page, "[data-sunday]");
}

test("logistics has one cell group per month, twelve months a year", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const year = testInfo.project.name === "desktop" ? 2051 : 2053;
    const clear = () =>
        queryLocal(
            `delete from public.schedule_logistics where extract(year from month) = ${year} returning month`,
        );
    clear();
    try {
        await signInAs(context, fakeUsers.deacon, baseURL!);
        await open(page, `${year}-06`);
        const card = page.getByRole("region", { name: `Hậu cần · ${year}` });
        await expect(card.locator("[data-logistics]")).toHaveCount(12);
        const march = card.getByLabel("Hậu cần, Tháng 3");
        // Cell groups only: no members, no departments.
        await expect(march.locator("option")).toHaveCount(
            1 +
                queryLocal<{ n: number }>(
                    "select count(*)::int as n from public.groups where kind = 'small_group' and archived_at is null",
                )[0].n,
        );
        await march.selectOption({ label: GROUP.name });
        await expect
            .poll(() =>
                queryLocal<{ row: string }>(
                    `select concat_ws('|', month, group_id) as row from public.schedule_logistics where extract(year from month) = ${year}`,
                ).map((r) => r.row),
            )
            .toEqual([`${year}-03-01|${GROUP.id}`]);
        // Another month of the same year shows it; another year does not.
        await open(page, `${year}-01`);
        await expect(march).toHaveValue(GROUP.id);
        await card.getByRole("link", { name: "Năm sau" }).click();
        await expect(page).toHaveURL(new RegExp(`month=${year + 1}-01$`));
        await expect(
            page
                .getByRole("region", { name: `Hậu cần · ${year + 1}` })
                .getByLabel("Hậu cần, Tháng 3"),
        ).toHaveValue("");

        // Staff read it, with nothing to type into.
        await context.clearCookies();
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await page.goto(`/admin/schedule?month=${year}-06`);
        await expect(
            page.locator(`[data-logistics="${year}-03-01"]`),
        ).toContainText(/Nhóm Hải Châu|Hai Chau group/);
        await expect(page.locator("[data-logistics] select")).toHaveCount(0);
    } finally {
        clear();
    }
});

test("announcement cards are added, opened, edited, copied, moved and deleted; Staff only look", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.slow();
    const desktop = testInfo.project.name === "desktop";
    // Months of its own per project, so parallel runs do not share cards.
    const [month, after] = desktop
        ? ["2042-06", "2042-07"]
        : ["2042-08", "2042-09"];
    const inMonths = `to_char(sunday, 'YYYY-MM') in ('${month}', '${after}')`;
    const rows = () =>
        queryLocal<{ id: string; row: string; file_path: string | null }>(
            `select id, concat_ws('|', sunday, title, time_text, location) as row, file_path
             from public.schedule_announcements where ${inMonths} order by sunday, created_at`,
        );
    const files = () =>
        queryLocal<{ n: number }>(
            `select count(*)::int as n from storage.objects o where bucket_id = '${BUCKET}'
             and name in (select file_path from public.schedule_announcements where ${inMonths})`,
        )[0].n;
    const clear = async () => {
        const left = queryLocal<{ file_path: string | null }>(
            `delete from public.schedule_announcements where ${inMonths} returning file_path`,
        ).flatMap((r) => r.file_path ?? []);
        if (left.length === 0) return;
        const { supabase: core } = await signedInClient(fakeUsers.deacon);
        await core.storage.from(BUCKET).remove(left);
    };
    await clear();
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await open(page, month);
        const columns = page.locator("[data-announcement-day]");
        const sundays = await columns.evaluateAll((all) =>
            all.map((c) => (c as HTMLElement).dataset.announcementDay!),
        );
        expect(sundays.length).toBe(
            await page.locator("[data-sunday]").count(),
        );
        const cardsOf = (i: number) =>
            columns.nth(i).locator("[data-announcement]");
        const toast = (text: string) =>
            page.getByRole("status").filter({ hasText: text });
        const dialog = page.getByRole("dialog");
        const act = async (card: Locator, ...path: string[]) => {
            await card.getByRole("button", { name: /^Actions for/ }).click();
            for (const name of path)
                await page.getByRole("menuitem", { name }).last().click();
        };

        // Only the title is required.
        await columns
            .first()
            .getByRole("button", { name: /^Add announcement/ })
            .click();
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog.getByText("Enter a title.")).toBeVisible();
        await dialog.getByLabel("Title").fill("Fake picnic");
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(toast("Announcement saved.")).toBeVisible();
        await expect(cardsOf(0)).toHaveCount(1);
        await expect(page).toHaveURL(new RegExp(`month=${month}$`));

        // Open it, then edit: a time, a place and an image. A file that is no image is refused.
        await cardsOf(0)
            .getByRole("button", { name: "Fake picnic" })
            .first()
            .click();
        await expect(
            dialog.getByRole("heading", { name: "Fake picnic" }),
        ).toBeVisible();
        await expect(dialog.getByText("Location")).toHaveCount(0);
        await dialog.getByRole("button", { name: "Edit" }).click();
        await dialog.getByLabel("Date and time").fill("Sat 7/6, 08:00");
        await dialog.getByLabel("Location").fill("Fake park");
        await dialog
            .getByLabel("Content")
            .fill("Bring a fake lunch.\nGames after noon.");
        await dialog.getByLabel("Image").setInputFiles({
            name: "notes.png",
            mimeType: "image/png",
            buffer: Buffer.from("not an image"),
        });
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog.getByRole("alert")).toContainText(
            "This image could not be read.",
        );
        await dialog.getByLabel("Image").setInputFiles({
            name: "poster.png",
            mimeType: "image/png",
            buffer: PNG,
        });
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog).toBeHidden();
        await expect
            .poll(() => rows().map((r) => r.row))
            .toEqual([`${sundays[0]}|Fake picnic|Sat 7/6, 08:00|Fake park`]);
        await cardsOf(0)
            .getByRole("button", { name: "Fake picnic" })
            .first()
            .click();
        await expect(dialog).toContainText("Sat 7/6, 08:00");
        await expect(dialog).toContainText("Fake park");
        // Line breaks are kept.
        await expect(dialog.getByText("Bring a fake lunch.")).toHaveText(
            "Bring a fake lunch.\nGames after noon.",
            { useInnerText: true },
        );
        const picture = dialog.getByRole("img");
        await expect
            .poll(() =>
                picture.evaluate((el: HTMLImageElement) => el.naturalWidth),
            )
            .toBeGreaterThan(0);
        const src = (await picture.getAttribute("src"))!;
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        const file = await page.request.get(src);
        expect(file.headers()["content-type"]).toBe("image/jpeg");
        const anonymous = await fetch(`${baseURL}${src}`, {
            redirect: "manual",
        });
        expect(anonymous.status).not.toBe(200);

        // Copy to next week: a card of its own, with its own image.
        await act(cardsOf(0), "Copy to next week");
        await expect(cardsOf(1)).toHaveCount(1);
        await expect(cardsOf(0)).toHaveCount(1);
        const paths = rows().map((r) => r.file_path);
        expect(new Set(paths).size).toBe(2);
        expect(
            queryLocal<{ n: number }>(
                `select count(distinct content)::int as n from public.schedule_announcements
                 where ${inMonths} and content like 'Bring a fake lunch.%'
                 having count(*) = 2`,
            ),
        ).toEqual([{ n: 1 }]);
        expect(files()).toBe(2);

        // Move the copy one week on: dragged with a mouse, from the menu on a phone.
        // Several mouse moves, as by hand: a single one may not be seen as dragging over.
        if (desktop) await cardsOf(1).dragTo(columns.nth(2), { steps: 10 });
        else {
            const third = await columns.nth(2).getByRole("heading").innerText();
            await cardsOf(1)
                .getByRole("button", { name: /^Actions for/ })
                .click();
            await page.getByRole("menuitem", { name: "Move to…" }).click();
            await page
                .getByRole("menuitem", { name: third, exact: true })
                .click();
        }
        await expect(cardsOf(2)).toHaveCount(1);
        await expect(cardsOf(1)).toHaveCount(0);
        await expect
            .poll(() => rows().map((r) => r.row.split("|")[0]))
            .toEqual([sundays[0], sundays[2]]);

        // Deleting one leaves the other, and takes its image away.
        await act(cardsOf(0), "Delete");
        const confirm = page.getByRole("alertdialog");
        await expect(confirm).toContainText("Delete “Fake picnic”?");
        await confirm.getByRole("button", { name: "Delete" }).click();
        await expect(toast("Announcement deleted.")).toBeVisible();
        await expect(cardsOf(0)).toHaveCount(0);
        await expect(cardsOf(2)).toHaveCount(1);
        expect(files()).toBe(1);
        expect(
            queryLocal<{ n: number }>(
                `select count(*)::int as n from storage.objects where bucket_id = '${BUCKET}' and name in ('${paths.join("','")}')`,
            )[0].n,
        ).toBe(1);

        // The last week goes on in the next month.
        queryLocal(
            `update public.schedule_announcements set sunday = '${sundays.at(-1)}' where ${inMonths} returning id`,
        );
        await open(page, month);
        await act(cardsOf(sundays.length - 1), "Copy to next week");
        await expect(toast("Announcement copied.")).toBeVisible();
        await open(page, after);
        await expect(cardsOf(0)).toHaveCount(1);

        // Staff open cards, with nothing to add or change.
        await context.clearCookies();
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await open(page, after);
        await expect(cardsOf(0).getByRole("button")).toHaveCount(1);
        await expect(columns.getByRole("button")).toHaveCount(1);
        await cardsOf(0).getByRole("button").click();
        await expect(dialog).toContainText("Fake park");
        await expect(
            dialog.getByRole("button", { name: /^(Edit|Sửa)$/ }),
        ).toHaveCount(0);
    } finally {
        await clear();
    }
});
