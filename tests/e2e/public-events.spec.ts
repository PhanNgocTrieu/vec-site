import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// 005 T012 (US4, plan D13, D14, S2): the public event pages and their sign-up form. Each
// test adds its own published event and removes it afterwards, and sends from its own IP
// (x-forwarded-for), so the per-source limit is its own.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const MIN_FILL_MS = 3000;

type Fixture = { id: string; slug: string; title: string };

function addEvent(
    tag: string,
    { capacity, question }: { capacity: number; question?: boolean },
): Fixture {
    const slug = `fake-public-${tag}`;
    const title = `Fake public event ${tag}`;
    dropEvent(slug);
    const questions = question
        ? `[{"id": "diet", "labelEn": "Fake: food needs?", "labelVi": "Giả: yêu cầu ăn uống?", "required": true}]`
        : "[]";
    const [row] = queryLocal<{ id: string }>(
        `insert into public.events (slug, title_en, title_vi, location, starts_at, is_public, published_at, registration_enabled, capacity, questions)
         values ('${slug}', '${title}', 'Sự kiện công khai giả ${tag}', 'Fake hall', now() + interval '20 days', true, now(), true, ${capacity}, '${questions}')
         returning id`,
    );
    return { id: row!.id, slug, title };
}

function dropEvent(slug: string) {
    queryLocal(
        `delete from public.event_registrations where event_id in (select id from public.events where slug = '${slug}') returning id`,
    );
    queryLocal(`delete from public.events where slug = '${slug}' returning id`);
}

const newTag = (project: string) =>
    `${project}-${Math.random().toString(36).slice(2, 7)}`;

async function openForm(page: Page, path: string) {
    await page.setExtraHTTPHeaders({
        "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 250) + 1}-${randomUUID().slice(0, 8)}`,
    });
    await page.goto(path);
    await hydrated(page, "main form");
    const opened = Date.now();
    // The form refuses (silently) what is sent in under 3 seconds.
    return async () => {
        const left = MIN_FILL_MS + 200 - (Date.now() - opened);
        if (left > 0) await page.waitForTimeout(left);
    };
}

const labels = {
    en: {
        name: "Full name",
        email: "Email",
        consent: /I agree/,
        submit: "Sign up",
    },
    vi: {
        name: "Họ tên",
        email: "Email",
        consent: /Tôi đồng ý/,
        submit: "Đăng ký",
    },
} as const;

async function signUp(
    page: Page,
    path: string,
    who: { name: string; email: string },
    locale: "en" | "vi" = "en",
    answer?: string,
) {
    const waitMinimum = await openForm(page, path);
    const form = page.locator("main form");
    const l = labels[locale];
    await form.getByLabel(l.name).fill(who.name);
    await form.getByLabel(l.email, { exact: true }).fill(who.email);
    if (answer !== undefined)
        await form.getByLabel(/food needs|ăn uống/).fill(answer);
    await form.getByLabel(l.consent).check();
    await waitMinimum();
    await form.getByRole("button", { name: l.submit }).click();
}

test("a visitor signs up in English and in Vietnamese", async ({
    page,
}, testInfo) => {
    const tag = newTag(testInfo.project.name);
    const event = addEvent(tag, { capacity: 10, question: true });
    try {
        // English: the required question is checked before sending.
        const waitMinimum = await openForm(page, `/events/${event.slug}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            event.title,
        );
        const form = page.locator("main form");
        await form.getByLabel("Full name").fill("Fake Visitor One");
        await form
            .getByLabel("Email", { exact: true })
            .fill(`one-${tag}@vision-fake.test`);
        await form.getByLabel(/I agree/).check();
        await waitMinimum();
        await form.getByRole("button", { name: "Sign up" }).click();
        await expect(
            page.getByText("Please answer this question."),
        ).toBeVisible();
        await form.getByLabel(/food needs/).fill("None");
        await form.getByRole("button", { name: "Sign up" }).click();
        await expect(page.getByRole("status")).toContainText(
            "You are signed up",
        );

        // Vietnamese page, Vietnamese title and answers.
        await signUp(
            page,
            `/vi/events/${event.slug}`,
            { name: "Khách Giả Hai", email: `two-${tag}@vision-fake.test` },
            "vi",
            "Chay",
        );
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            `Sự kiện công khai giả ${tag}`,
        );
        await expect(page.getByRole("status")).toContainText("Bạn đã đăng ký");

        const rows = queryLocal<{
            full_name: string;
            status: string;
            source: string;
            consent: boolean;
            diet: string;
        }>(
            `select full_name, status, source, consent_on is not null as consent, answers ->> 'diet' as diet
             from public.event_registrations where event_id = '${event.id}' order by created_at`,
        );
        expect(rows).toEqual([
            {
                full_name: "Fake Visitor One",
                status: "registered",
                source: "public",
                consent: true,
                diet: "None",
            },
            {
                full_name: "Khách Giả Hai",
                status: "registered",
                source: "public",
                consent: true,
                diet: "Chay",
            },
        ]);
    } finally {
        dropEvent(event.slug);
    }
});

test("a full event puts the visitor on the waiting list; signing up again says so", async ({
    page,
}, testInfo) => {
    const tag = newTag(testInfo.project.name);
    const event = addEvent(tag, { capacity: 1 });
    const path = `/events/${event.slug}`;
    try {
        const first = {
            name: "Fake First",
            email: `first-${tag}@vision-fake.test`,
        };
        await signUp(page, path, first);
        await expect(page.getByRole("status")).toContainText(
            "You are signed up",
        );
        await signUp(page, path, {
            name: "Fake Second",
            email: `second-${tag}@vision-fake.test`,
        });
        await expect(page.getByRole("status")).toContainText(
            "You are on the waiting list",
        );
        // The same email again (any case): nothing new is added.
        await signUp(page, path, {
            name: "Fake First Again",
            email: first.email.toUpperCase(),
        });
        await expect(page.getByRole("status")).toContainText(
            "You have already signed up",
        );
        expect(
            queryLocal<{ status: string }>(
                `select status from public.event_registrations where event_id = '${event.id}' order by created_at`,
            ).map((r) => r.status),
        ).toEqual(["registered", "waitlisted"]);
    } finally {
        dropEvent(event.slug);
    }
});

test("an event edited in the admin shows its new version on the public page", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = newTag(testInfo.project.name);
    const event = addEvent(tag, { capacity: 10 });
    try {
        await page.goto(`/events/${event.slug}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            event.title,
        );

        await signInAs(context, fakeUsers.media, baseURL!);
        await page.goto(`/admin/events/${event.id}`);
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Edit event" });
        await form
            .getByLabel("Title (English)")
            .fill(`${event.title} (changed)`);
        await form.getByRole("button", { name: "Save" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            `${event.title} (changed)`,
        );

        await page.goto(`/events/${event.slug}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            `${event.title} (changed)`,
        );
    } finally {
        dropEvent(event.slug);
    }
});

test("the events page lists upcoming published public events only", async ({
    page,
}) => {
    await page.goto("/events");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Events");
    const concert = page.locator('[data-event="fake-christmas-concert"]');
    await expect(concert).toContainText("Christmas concert (fake)");
    // Past (Easter picnic) and internal (worship night) events are not listed.
    await expect(page.locator('[data-event="fake-easter-picnic"]')).toHaveCount(
        0,
    );
    await expect(page.locator('[data-event="fake-worship-night"]')).toHaveCount(
        0,
    );
    await concert.getByRole("link").click();
    await expect(page).toHaveURL(/\/events\/fake-christmas-concert$/);
    await expect(page.getByLabel(/food needs/)).toBeVisible();

    // The internal event has no public page. On a production build the first visit to an
    // address that was not built ahead streams the not-found page (status 200, noindex);
    // later visits answer 404 (plan S2). The page itself is what visitors see.
    await page.goto("/events/fake-worship-night");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Page not found",
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /noindex/,
    );
});
