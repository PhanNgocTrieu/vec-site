import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// Documents (spec 3.2, decision 21): uploaded files in two parts with categories. Head
// Unit / Core Team upload, edit and delete; Staff read and download.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");
// DoneToast drops `?done=` from the URL at once, so it is optional in URL checks.

const PDF = Buffer.from(
    "%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n",
);

test("upload a record, find it, download it, edit and delete it", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const title = `Fake meeting notes ${testInfo.project.name} ${Date.now()}`;
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/documents?part=record");
    await page.getByRole("link", { name: "Tải tài liệu lên" }).click();
    await expect(page).toHaveURL(/\/admin\/documents\/new\?part=record$/);
    await expect(page.getByRole("combobox", { name: "Phần" })).toHaveValue(
        "record",
    );

    // A file whose bytes do not match its name is refused.
    await page.getByLabel("File", { exact: true }).setInputFiles({
        name: "notes.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("not a pdf at all"),
    });
    await page
        .getByRole("combobox", { name: "Loại" })
        .selectOption({ label: "Biên bản họp" });
    await page.getByLabel("Tiêu đề").fill(title);
    await page.getByRole("button", { name: "Tải lên" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "Không nhận loại file này",
    );

    await page.getByLabel("File", { exact: true }).setInputFiles({
        name: "notes.pdf",
        mimeType: "application/pdf",
        buffer: PDF,
    });
    await page.getByLabel("Ngày", { exact: true }).fill("06/12/2026");
    await page.getByRole("button", { name: "Tải lên" }).click();
    await expect(page).toHaveURL(
        /\/admin\/documents\?part=record(&done=added)?$/,
    );
    const row = page.locator("[data-document]:visible").filter({
        hasText: title,
    });
    await expect(row).toBeVisible();
    await expect(row).toContainText("PDF");

    // Filtering by another category hides it.
    await page.getByRole("link", { name: "Ghi chép nhóm nhỏ" }).click();
    await expect(
        page.locator("[data-document]:visible").filter({ hasText: title }),
    ).toHaveCount(0);

    const [{ id }] = queryLocal<{ id: string }>(
        `select id from public.documents where title = '${title}'`,
    );
    // The download is the file itself, under its name.
    const file = await page.request.get(`/admin/documents/${id}/file`);
    expect(file.status()).toBe(200);
    expect((await file.body()).toString()).toContain("%PDF-1.4");

    await page.goto(`/admin/documents/${id}`);
    await page.getByLabel("Tiêu đề").fill(`${title} (sửa)`);
    await page.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByRole("status")).toHaveText("Đã lưu.");
    await page.getByRole("button", { name: "Xoá" }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Xoá" })
        .click();
    await expect(page).toHaveURL(
        /\/admin\/documents\?part=record(&done=deleted)?$/,
    );
    expect(
        queryLocal<{ n: number }>(
            `select count(*)::int as n from storage.objects where bucket_id = 'documents'
               and name in (select file_path from public.documents where id = '${id}')`,
        )[0].n,
    ).toBe(0);
});

test("Staff read documents but do not upload", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/documents");
    await expect(
        page.getByRole("heading", { level: 1, name: "Documents" }),
    ).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Upload a document" }),
    ).toHaveCount(0);
    await page.goto("/admin/documents/new");
    await expect(page).toHaveURL(/\/admin\/forbidden/);
});

test("the leadership adds, renames and deletes a document type; one in use is kept", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const name = `Loại thử ${testInfo.project.name} ${Date.now()}`;
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/functions/document-types");
    await page.getByRole("link", { name: "Thêm loại" }).click();
    await hydrated(page, "main form");
    await page.getByLabel("Phần").selectOption("record");
    await page.getByLabel("Tên tiếng Việt").fill(name);
    await page.getByRole("button", { name: "Thêm loại" }).click();
    await expect(page).toHaveURL(
        /\/admin\/functions\/document-types(\?done=added)?$/,
    );
    await page
        .getByRole("link", { name })
        .locator("visible=true")
        .first()
        .click();
    await hydrated(page, "main form");
    await page.getByLabel("Tên tiếng Việt").fill(`${name} (sửa)`);
    await page.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByRole("status")).toHaveText("Đã lưu.");

    // The new type is offered when uploading a record.
    await page.goto("/admin/documents/new?part=record");
    await expect(page.getByRole("combobox", { name: "Loại" })).toContainText(
        `${name} (sửa)`,
    );

    // A type with a document is refused (a row of this run's own type, then removed).
    const [{ id: typeId }] = queryLocal<{ id: string }>(
        `select id from public.document_types where name_vi = '${name} (sửa)'`,
    );
    const [{ id: docId }] = queryLocal<{ id: string }>(
        `insert into public.documents (part, type_id, title, file_path, file_name, file_size)
         values ('record', '${typeId}', 'Fake ${name}', gen_random_uuid() || '.pdf', 'x.pdf', 1)
         returning id`,
    );
    await page.goto(`/admin/functions/document-types/${typeId}`);
    await hydrated(page, "main form");
    await page.getByRole("button", { name: "Xóa" }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Xóa" })
        .click();
    await expect(
        page.getByRole("alert").filter({ hasText: "không xóa được" }),
    ).toBeVisible();
    queryLocal(
        `delete from public.documents where id = '${docId}' returning id`,
    );

    // An unused one is deleted.
    await page.goto("/admin/functions/document-types");
    await page
        .getByRole("link", { name: `${name} (sửa)` })
        .locator("visible=true")
        .first()
        .click();
    await page.getByRole("button", { name: "Xóa" }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Xóa" })
        .click();
    await expect(page).toHaveURL(
        /\/admin\/functions\/document-types(\?done=deleted)?$/,
    );
    expect(
        queryLocal<{ n: number }>(
            `select count(*)::int as n from public.document_types where name_vi like '${name}%'`,
        )[0].n,
    ).toBe(0);
});
