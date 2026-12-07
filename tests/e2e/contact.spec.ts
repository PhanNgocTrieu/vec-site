import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { FAKE_CONTACT_INBOX } from "../../fake-data/fixtures/contact";
import { readSupabaseLocal } from "../../scripts/supabase-local.mts";

// 002 T009: the contact page and form (US5). Every email goes to the same fake inbox in
// Mailpit, so each test uses its own visitor name and finds its email by subject. Each test
// also sends from its own IP (x-forwarded-for), so the per-source limit is its own.

const local = readSupabaseLocal();
test.skip(!local, "needs Supabase local (Mailpit and the rate-limit table)");
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const MIN_FILL_MS = 3000;

type Message = {
    ID: string;
    To: { Address: string }[];
    ReplyTo: { Address: string }[];
    Subject: string;
    Text: string;
    HTML: string;
};

async function bySubject(text: string): Promise<{ ID: string }[]> {
    const query = encodeURIComponent(`subject:"${text}"`);
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${query}`);
    return ((await res.json()) as { messages: { ID: string }[] }).messages;
}

async function waitForSubject(text: string): Promise<Message> {
    const deadline = Date.now() + 25_000;
    while (Date.now() < deadline) {
        const [first] = await bySubject(text);
        if (first) {
            const res = await fetch(`${MAILPIT}/api/v1/message/${first.ID}`);
            return (await res.json()) as Message;
        }
        await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`No email with "${text}" in the subject`);
}

function visitor() {
    const id = randomUUID().slice(0, 8);
    return {
        name: `Visitor ${id}`,
        email: `visitor-${id}@vision-fake.test`,
        ip: `198.51.100.${Math.floor(Math.random() * 250) + 1}-${id}`,
    };
}

async function openForm(page: Page, path: string, ip: string) {
    await page.setExtraHTTPHeaders({ "x-forwarded-for": ip });
    await page.goto(path);
    const opened = Date.now();
    return {
        /** The form refuses (silently) what is sent in under 3 seconds. */
        waitMinimum: async () => {
            const left = MIN_FILL_MS + 200 - (Date.now() - opened);
            if (left > 0) await page.waitForTimeout(left);
        },
    };
}

async function fill(
    page: Page,
    v: { name: string; email: string },
    labels = {
        name: "Your name",
        email: "Your email",
        topic: "Topic",
        topicValue: "prayer",
        message: "Message",
        consent: /I agree/,
    },
) {
    await page.getByLabel(labels.name, { exact: true }).fill(v.name);
    await page.getByLabel(labels.email, { exact: true }).fill(v.email);
    await page
        .getByLabel(labels.topic, { exact: true })
        .selectOption(labels.topicValue);
    await page
        .getByLabel(labels.message, { exact: true })
        .fill("Please pray for my family.");
    await page.getByRole("checkbox", { name: labels.consent }).check();
}

test("contact page: details, title, both languages", async ({ page }) => {
    await page.goto("/contact");
    await expect(page).toHaveTitle("Contact us | Vision English Church");
    const main = page.getByRole("main");
    await expect(
        main.getByRole("heading", { name: "Reach us directly" }),
    ).toBeVisible();
    await expect(main.getByRole("link", { name: /@/ })).toHaveAttribute(
        "href",
        /^mailto:/,
    );
    await page.getByRole("link", { name: "Tiếng Việt" }).click();
    await expect(page).toHaveURL(/\/vi\/contact$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(
        page.getByRole("main").getByRole("heading", { name: "Gửi tin nhắn" }),
    ).toBeVisible();
});

test("errors are shown on each field in the page's language, nothing is sent", async ({
    page,
}) => {
    const v = visitor();
    await openForm(page, "/vi/contact", v.ip);
    await page.getByLabel("Email của bạn").fill("not-an-email");
    await page.getByRole("button", { name: "Gửi tin nhắn" }).click();
    for (const [label, message] of [
        ["Họ tên", "Vui lòng nhập họ tên."],
        ["Email của bạn", "Vui lòng nhập đúng địa chỉ email."],
        ["Chủ đề", "Vui lòng chọn chủ đề."],
        ["Nội dung", "Vui lòng nhập nội dung."],
    ]) {
        const field = page.getByLabel(label, { exact: true });
        await expect(field).toHaveAttribute("aria-invalid", "true");
        await expect(field).toHaveAccessibleDescription(
            new RegExp(message.replace(".", "\\.")),
        );
    }
    await expect(page.getByRole("main")).toContainText(
        "Vui lòng đồng ý với chính sách quyền riêng tư.",
    );
});

test("a valid message reaches the inbox as plain text, reply-to the visitor", async ({
    page,
}) => {
    const v = visitor();
    const form = await openForm(page, "/vi/contact", v.ip);
    await fill(page, v, {
        name: "Họ tên",
        email: "Email của bạn",
        topic: "Chủ đề",
        topicValue: "prayer",
        message: "Nội dung",
        consent: /Tôi đồng ý/,
    });
    await form.waitMinimum();
    await page.getByRole("button", { name: "Gửi tin nhắn" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
        "Cảm ơn bạn, tin nhắn đã được gửi.",
    );

    const email = await waitForSubject(v.name);
    expect(email.To.map((t) => t.Address)).toEqual([FAKE_CONTACT_INBOX]);
    expect(email.ReplyTo.map((t) => t.Address)).toEqual([v.email]);
    expect(email.Subject).toBe(
        `[Website] Xin cầu nguyện / Prayer request – ${v.name}`,
    );
    expect(email.Text).toContain("Ngôn ngữ / Language: Tiếng Việt");
    expect(email.Text).toContain("Please pray for my family.");
    expect(email.HTML).toBe("");
});

test("clicking Send twice sends one email", async ({ page }) => {
    const v = visitor();
    const form = await openForm(page, "/contact", v.ip);
    await fill(page, v);
    await form.waitMinimum();
    await page.getByRole("button", { name: "Send message" }).dblclick();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
        "Thank you, your message has been sent.",
    );
    await waitForSubject(v.name);
    await page.waitForTimeout(1000);
    expect(await bySubject(v.name)).toHaveLength(1);
});

test("a filled honeypot looks sent but sends nothing", async ({ page }) => {
    const v = visitor();
    const form = await openForm(page, "/contact", v.ip);
    await fill(page, v);
    // Bots fill every field, including the hidden one.
    await page
        .locator("#website")
        .fill("https://spam.example", { force: true });
    await form.waitMinimum();
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(
        "Thank you, your message has been sent.",
    );
    await page.waitForTimeout(2000);
    expect(await bySubject(v.name)).toHaveLength(0);
});

test("the sixth message in an hour from one source is refused", async ({
    page,
    isMobile,
}) => {
    test.skip(isMobile, "one run is enough (the counter is shared)");
    test.setTimeout(60_000);
    const v = visitor();
    const form = await openForm(page, "/contact", v.ip);
    await form.waitMinimum();
    for (let i = 1; i <= 6; i++) {
        await fill(page, { ...v, name: `${v.name} #${i}` });
        await page.getByRole("button", { name: "Send message" }).click();
        if (i <= 5) {
            await expect(
                page.getByRole("main").getByRole("status"),
            ).toBeVisible();
            await page
                .getByRole("button", { name: "Send another message" })
                .click();
        }
    }
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        "You have sent too many messages. Please try again later.",
    );
    // What was typed stays in the form.
    await expect(page.getByLabel("Your name", { exact: true })).toHaveValue(
        `${v.name} #6`,
    );
    expect(await bySubject(`${v.name} #6`)).toHaveLength(0);
});
