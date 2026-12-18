import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// The public event pages (no sign-up). A test that needs its own event adds a published
// one and removes it afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

type Fixture = { id: string; slug: string; title: string };

function addEvent(tag: string): Fixture {
    const slug = `fake-public-${tag}`;
    const title = `Fake public event ${tag}`;
    dropEvent(slug);
    const [row] = queryLocal<{ id: string }>(
        `insert into public.events (slug, title_en, title_vi, location, starts_at, is_public, published_at)
         values ('${slug}', '${title}', 'Sự kiện công khai giả ${tag}', 'Fake hall', now() + interval '20 days', true, now())
         returning id`,
    );
    return { id: row!.id, slug, title };
}

function dropEvent(slug: string) {
    queryLocal(`delete from public.events where slug = '${slug}' returning id`);
}

const newTag = (project: string) =>
    `${project}-${Math.random().toString(36).slice(2, 7)}`;

test("an event edited in the admin shows its new version on the public page", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = newTag(testInfo.project.name);
    const event = addEvent(tag);
    try {
        await page.goto(`/events/${event.slug}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            event.title,
        );

        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/events/${event.id}/edit`);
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
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Christmas concert (fake)",
    );
    await expect(page.locator("main form")).toHaveCount(0);

    // A past event keeps its page, marked as over.
    await page.goto("/events/fake-easter-picnic");
    await expect(page.getByRole("main")).toContainText("This event is over.");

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
