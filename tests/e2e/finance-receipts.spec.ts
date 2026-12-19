import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// Receipts and quotes go from the browser straight to Storage, so files above the 1 MB a
// server action takes are fine (up to the bucket's 10 MB). A recorder (Head Unit,
// English) records an entry with a 2 MB receipt, replaces it with a 2 MB PDF, and is
// refused a file whose bytes are not an image; a lead sends a request with a 2 MB quote.
// Each run uses its own fund; rows and files stay (fake data on Supabase local).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const CASH = "eeeeeeee-0000-4000-8000-000000000201";
const MB = 1024 * 1024;

const field = (page: Page, label: string, exact = false) =>
    page.getByLabel(label, { exact }).locator("visible=true");

/** A file of `size` bytes that starts with the signature of its type. */
function file(name: string, size: number, head: number[], mimeType: string) {
    const buffer = Buffer.alloc(size);
    buffer.set(head);
    return { name, mimeType, buffer };
}
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PDF_HEAD = [...Buffer.from("%PDF-1.4\n")];

const objectSize = (path: string) =>
    queryLocal<{ size: number }>(
        `select (metadata->>'size')::int as size from storage.objects
          where bucket_id = 'finance-files' and name = '${path}'`,
    )[0]?.size;

test("a recorder adds and replaces receipts above 1 MB; a file that is not an image is refused", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const run = `${testInfo.project.name}-${Date.now()}`;
    const [{ id: fund }] = queryLocal<{ id: string }>(
        `insert into public.funds (name_vi, sort_order) values ('Quỹ biên lai ${run}', 91) returning id`,
    );
    await signInAs(context, fakeUsers.pastoral, baseURL!);

    await page.goto("/admin/finance/entries/new");
    await hydrated(page, "#tx-form");
    await field(page, "Fund", true).selectOption(fund);
    await field(page, "Money account").selectOption(CASH);
    await field(page, "Amount (VND)").fill("200.000");
    await field(page, "Description (optional)").fill(`Receipt ${run}`);
    await field(page, "Receipt (optional)").setInputFiles(
        file("receipt.png", 2 * MB, PNG_HEAD, "image/png"),
    );
    await page.getByRole("button", { name: "Record", exact: true }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
        "Entry recorded.",
    );
    const id = new URL(page.url()).pathname.split("/").pop()!;
    const [first] = queryLocal<{ path: string }>(
        `select attachment_path as path from public.finance_transactions where id = '${id}'`,
    );
    expect(first.path).toMatch(new RegExp(`^transactions/${id}/.+\\.png$`));
    expect(objectSize(first.path)).toBe(2 * MB);
    await expect(
        page.getByRole("link", { name: "Open the receipt" }),
    ).toBeVisible();

    // Replaced by a 2 MB PDF; the earlier file stays in Storage.
    await hydrated(page, "#receipt-file");
    await field(page, "Replace the receipt").setInputFiles(
        file("receipt.pdf", 2 * MB, PDF_HEAD, "application/pdf"),
    );
    await page.getByRole("button", { name: "Upload" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
        "Receipt added.",
    );
    const [second] = queryLocal<{ path: string }>(
        `select attachment_path as path from public.finance_transactions where id = '${id}'`,
    );
    expect(second.path).toMatch(/\.pdf$/);
    expect(objectSize(first.path)).toBe(2 * MB);

    // Named .png, but its bytes are text: refused, and nothing changes.
    await hydrated(page, "#receipt-file");
    await field(page, "Replace the receipt").setInputFiles(
        file("fake.png", 1024, [...Buffer.from("hello")], "image/png"),
    );
    await page.getByRole("button", { name: "Upload" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "Only PDF, JPG or PNG files.",
    );
    const [after] = queryLocal<{ path: string }>(
        `select attachment_path as path from public.finance_transactions where id = '${id}'`,
    );
    expect(after.path).toBe(second.path);
});

test("a lead sends a request with a quote above 1 MB", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const purpose = `Quote ${testInfo.project.name}-${Date.now()}`;
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/invoices/new");
    await hydrated(page, "main form");
    await field(page, "What is the money for?").fill(purpose);
    await field(page, "About how much (VND)").fill("300,000");
    await field(page, "Quote or receipt (optional)").setInputFiles(
        file("quote.pdf", 2 * MB, PDF_HEAD, "application/pdf"),
    );
    await page.getByRole("button", { name: "Send the request" }).click();
    await expect(page.getByRole("status")).toContainText("Request sent.");
    await expect(page.getByRole("status")).not.toContainText("could not");
    const id = new URL(page.url()).pathname.split("/").pop()!;
    const [request] = queryLocal<{ path: string }>(
        `select attachment_path as path from public.expense_requests where id = '${id}'`,
    );
    expect(request.path).toMatch(
        new RegExp(`^expense-requests/${id}/.+\\.pdf$`),
    );
    expect(objectSize(request.path)).toBe(2 * MB);
});
