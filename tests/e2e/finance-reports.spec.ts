import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs, signedInClient } from "./helpers/supabase-session";

// Finance (spec 3.2, decision 76): report files by month. Head Unit / Core Team upload,
// edit and delete; Staff read and download. Each project works in its own past year, which
// holds nothing else.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const BUCKET = "finance-reports";
const PDF = Buffer.from(
    "%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n",
);
const XLSX_MIME =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** The first bytes of a ZIP file, which every .xlsx is. */
const XLSX = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0, 0, 0, 0, 0]);

test("upload a report under a month, download, move and delete it", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const title = `Báo cáo thử ${testInfo.project.name} ${Date.now()}`;
    const year = testInfo.project.name === "mobile" ? 2002 : 2001;
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto(`/admin/finance?year=${year}`);
    await hydrated(page, "main");
    await expect(
        page.getByRole("heading", { level: 1, name: "Tài chính" }),
    ).toBeVisible();
    // A past year lists its 12 months, with or without a file.
    await expect(page.locator("[data-month]")).toHaveCount(12);

    await page.getByRole("button", { name: "Tải báo cáo lên" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Tháng").selectOption("3");
    await expect(dialog.getByLabel("Năm")).toHaveValue(String(year));
    await dialog.getByRole("button", { name: "Tải lên" }).click();
    await expect(dialog.getByText("Nhập tiêu đề.")).toBeVisible();
    await dialog.getByLabel("Tiêu đề").fill(title);
    await dialog.getByRole("button", { name: "Tải lên" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Chọn file để tải lên.");

    // A file whose bytes do not match its name is refused.
    await dialog.getByLabel("File", { exact: true }).setInputFiles({
        name: "thang-3.xlsx",
        mimeType: XLSX_MIME,
        buffer: Buffer.from("not an Excel file at all"),
    });
    await dialog.getByRole("button", { name: "Tải lên" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Không nhận file");

    await dialog.getByLabel("File", { exact: true }).setInputFiles({
        name: "thang-3.xlsx",
        mimeType: XLSX_MIME,
        buffer: XLSX,
    });
    await dialog.getByRole("button", { name: "Tải lên" }).click();
    await expect(page.getByRole("status")).toHaveText("Đã tải báo cáo lên.");
    await expect(dialog).toBeHidden();
    const inMonth = (month: number) =>
        page
            .locator(`[data-month="${month}"] [data-report]`)
            .filter({ hasText: title });
    await expect(inMonth(3)).toContainText("XLSX");
    await expect(inMonth(3)).toContainText(fakeUsers.deacon.fullName);

    // The download is the file itself, under its own name.
    const [{ id, file_path }] = queryLocal<{ id: string; file_path: string }>(
        `select id, file_path from public.finance_reports where title = '${title}'`,
    );
    const file = await page.request.get(`/admin/finance/${id}/file`);
    expect(file.status()).toBe(200);
    expect(await file.body()).toEqual(XLSX);
    expect(file.headers()["content-disposition"]).toContain("thang-3.xlsx");

    // Edit: another month and a note; the file stays.
    await page.getByRole("button", { name: `Sửa ${title}` }).click();
    await dialog.getByLabel("Tháng").selectOption("4");
    await dialog.getByLabel("Ghi chú").fill("Bản đã duyệt");
    await dialog.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByRole("status")).toHaveText("Đã lưu báo cáo.");
    await expect(inMonth(4)).toContainText("Bản đã duyệt");
    await expect(inMonth(3)).toHaveCount(0);

    await page.getByRole("button", { name: `Xoá ${title}` }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Xoá" })
        .click();
    await expect(inMonth(4)).toHaveCount(0);
    expect(
        queryLocal<{ n: number }>(
            `select count(*)::int as n from storage.objects
              where bucket_id = '${BUCKET}' and name = '${file_path}'`,
        )[0].n,
    ).toBe(0);
});

test("Staff read and download reports but do not change them", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const title = `Fake yearly report ${testInfo.project.name} ${Date.now()}`;
    const year = testInfo.project.name === "mobile" ? 2004 : 2003;
    const path = `${randomUUID()}.pdf`;
    const { supabase: core } = await signedInClient(fakeUsers.deacon);
    const upload = await core.storage
        .from(BUCKET)
        .upload(path, PDF, { contentType: "application/pdf" });
    expect(upload.error).toBeNull();
    const added = await core.from("finance_reports").insert({
        month: `${year}-12-01`,
        title,
        file_path: path,
        file_name: "year.pdf",
        file_size: PDF.length,
    });
    expect(added.error).toBeNull();

    try {
        await signInAs(context, fakeUsers.leader, baseURL!);
        await page.goto(`/admin/finance?year=${year}`);
        const link = page.getByRole("link", { name: `Download ${title}` });
        await expect(link).toBeVisible();
        const file = await page.request.get((await link.getAttribute("href"))!);
        expect(file.status()).toBe(200);
        expect(await file.body()).toEqual(PDF);
        const main = page.getByRole("main");
        await expect(
            main.getByRole("button", { name: /Upload|Edit|Delete/ }),
        ).toHaveCount(0);

        // Neither the bucket nor the table takes anything from them.
        const { supabase: lead } = await signedInClient(fakeUsers.leader);
        const refused = await lead.storage
            .from(BUCKET)
            .upload(`${randomUUID()}.pdf`, PDF, {
                contentType: "application/pdf",
            });
        expect(refused.error).toMatchObject({ statusCode: "403" });
        const row = await lead.from("finance_reports").insert({
            month: `${year}-12-01`,
            title,
            file_path: `${randomUUID()}.pdf`,
            file_name: "x.pdf",
            file_size: 1,
        });
        expect(row.error?.code).toBe("42501");

        // The bucket is private: no public link works.
        const publicUrl = lead.storage.from(BUCKET).getPublicUrl(path)
            .data.publicUrl;
        expect((await fetch(publicUrl)).ok).toBe(false);
    } finally {
        await core.from("finance_reports").delete().eq("title", title);
        await core.storage.from(BUCKET).remove([path]);
    }
});

test("the bucket refuses other file types", async () => {
    const { supabase: core } = await signedInClient(fakeUsers.deacon);
    const text = await core.storage
        .from(BUCKET)
        .upload(`${randomUUID()}.pdf`, Buffer.from("hello"), {
            contentType: "text/plain",
        });
    expect(text.error).not.toBeNull();
});
