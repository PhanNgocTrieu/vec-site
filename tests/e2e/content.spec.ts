import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Operation content (spec 3.3, decision 22): posts, ministries, sermons and books,
// bilingual, with an image or PDF uploaded straight to Storage and a publish state.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// A real 1×1 PNG, so the preview loads without a console error.
const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
);
const PDF = Buffer.from(
    "%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n",
);

const objectCount = (path: string | null) =>
    queryLocal<{ n: number }>(
        `select count(*)::int as n from storage.objects
          where bucket_id = 'content' and name = '${path}'`,
    )[0].n;

/** The list after a save or delete: the toast, on the right tab (the toast drops `?done`). */
async function landed(page: Page, path: RegExp, toast: string) {
    await expect(page).toHaveURL(path);
    await expect(
        page.getByRole("main").getByRole("status").first(),
    ).toContainText(toast);
}

async function confirmDelete(page: Page, label: string) {
    await page.getByRole("button", { name: label }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: label })
        .click();
}

test("write a post with a cover, schedule it, publish it and delete it", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const title = `Fake notice ${testInfo.project.name} ${Date.now()}`;
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin/posts");
    await page.getByRole("link", { name: "Write a post" }).click();

    // A title is needed in at least one language.
    await page.getByRole("button", { name: "Save post" }).click();
    await expect(
        page.getByText("Enter a title in at least one language."),
    ).toBeVisible();

    await page
        .getByRole("combobox", { name: "Kind" })
        .selectOption({ label: "Poster" });
    await page
        .getByRole("group", { name: "English" })
        .getByLabel("Title")
        .fill(title);
    await page.locator('input[type="file"]').setInputFiles({
        name: "cover.png",
        mimeType: "image/png",
        buffer: PNG,
    });
    await expect(
        page.getByRole("img", { name: "Current image" }),
    ).toBeVisible();
    await page.getByLabel("Schedule").check();
    await page
        .getByLabel("Publish on (Vietnam time)", { exact: true })
        .fill("01/01/2099");
    await page
        .getByLabel("Publish on (Vietnam time), time", { exact: true })
        .fill("08:00");
    await page.getByRole("button", { name: "Save post" }).click();
    await landed(page, /\/admin\/posts(\?|$)/, "Saved.");
    const row = page.locator("[data-post]:visible").filter({ hasText: title });
    await expect(row).toContainText("Scheduled");
    await expect(row).toContainText("Poster");

    const [post] = queryLocal<{ id: string; cover_path: string }>(
        `select id, cover_path from public.posts where title_en = '${title}'`,
    );
    expect(objectCount(post.cover_path)).toBe(1);
    const image = await page.request.get(
        `/admin/content-file/${post.cover_path}`,
    );
    expect(image.status()).toBe(200);

    await page.goto(`/admin/posts/${post.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByLabel("Schedule")).toBeChecked();
    await page.getByLabel("Publish now").check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
        "Saved.",
    );
    await page.goto("/admin/posts");
    await expect(
        page.locator("[data-post]:visible").filter({ hasText: title }),
    ).toContainText("Published");

    await page.goto(`/admin/posts/${post.id}`);
    await confirmDelete(page, "Delete");
    await landed(page, /\/admin\/posts(\?|$)/, "Deleted.");
    expect(objectCount(post.cover_path)).toBe(0);
});

test("add a ministry run by a department, in Vietnamese, then delete it", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const name = `Mục vụ giả ${testInfo.project.name} ${Date.now()}`;
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/ministries");
    await page.getByRole("link", { name: "Thêm mục vụ" }).click();
    await page
        .getByRole("group", { name: "Tiếng Việt" })
        .getByLabel("Tên")
        .fill(name);
    await page
        .getByRole("group", { name: "Tiếng Việt" })
        .getByLabel("Mô tả")
        .fill("Phục vụ cộng đồng.");
    await page.getByRole("combobox", { name: "Ban ngành" }).selectOption({
        index: 1,
    });
    await page.getByRole("button", { name: "Lưu mục vụ" }).click();
    await landed(page, /\/admin\/ministries(\?|$)/, "Đã lưu.");
    const card = page.locator("[data-ministry]").filter({ hasText: name });
    await expect(card).toContainText("Bản nháp");
    await expect(card).toContainText("phụ trách");

    await card.getByRole("link", { name }).click();
    await expect(
        page.getByRole("heading", {
            name: "Kế hoạch sắp tới của ban phụ trách",
        }),
    ).toBeVisible();
    await confirmDelete(page, "Xoá");
    await landed(page, /\/admin\/ministries(\?|$)/, "Đã xoá.");
    await expect(
        page.locator("[data-ministry]").filter({ hasText: name }),
    ).toHaveCount(0);
});

test("add a sermon and a book with a PDF, then delete them", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const stamp = `${testInfo.project.name} ${Date.now()}`;
    await signInAs(context, fakeUsers.sysadmin, baseURL!);

    await page.goto("/admin/resources");
    await page.getByRole("link", { name: "Add sermon" }).click();
    await page
        .getByRole("group", { name: "English" })
        .getByLabel("Title")
        .fill(`Fake sermon ${stamp}`);
    await page.getByLabel("Preacher").fill("Fake Preacher");
    await page.getByLabel("Date preached", { exact: true }).fill("13/12/2026");
    await page.getByLabel("Video link").fill("http://example.com/v");
    await page.getByRole("button", { name: "Save sermon" }).click();
    await expect(
        page.getByText("Enter a link that starts with https://."),
    ).toBeVisible();
    await page.getByLabel("Video link").fill("https://example.com/v");
    await page.getByLabel("Publish now").check();
    await page.getByRole("button", { name: "Save sermon" }).click();
    await landed(page, /tab=sermons/, "Saved.");
    const sermon = page
        .locator("[data-resource]:visible")
        .filter({ hasText: `Fake sermon ${stamp}` });
    await expect(sermon).toContainText("Fake Preacher");
    await expect(sermon).toContainText("Published");

    await page.goto("/admin/resources/books/new");
    await page.getByLabel("Title").fill(`Fake book ${stamp}`);
    await page.getByLabel("Author").fill("Fake Author");
    await page.locator('input[type="file"]').setInputFiles({
        name: "fake-book.pdf",
        mimeType: "application/pdf",
        buffer: PDF,
    });
    await expect(
        page.getByRole("link", { name: "fake-book.pdf" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Save book" }).click();
    await landed(page, /tab=books/, "Saved.");
    const book = page
        .locator("[data-resource]:visible")
        .filter({ hasText: `Fake book ${stamp}` });
    await expect(book).toContainText("PDF");
    await expect(book).toContainText("Draft");

    const [row] = queryLocal<{ id: string; file_path: string }>(
        `select id, file_path from public.books where title = 'Fake book ${stamp}'`,
    );
    const file = await page.request.get(
        `/admin/content-file/${row.file_path}?name=fake-book.pdf`,
    );
    expect((await file.body()).toString()).toContain("%PDF-1.4");

    await page.goto(`/admin/resources/books/${row.id}`);
    await confirmDelete(page, "Delete");
    await landed(page, /tab=books/, "Deleted.");
    expect(objectCount(row.file_path)).toBe(0);

    await page.goto("/admin/resources?tab=sermons");
    await sermon.getByRole("link").click();
    await confirmDelete(page, "Delete");
    await landed(page, /tab=sermons/, "Deleted.");
});
