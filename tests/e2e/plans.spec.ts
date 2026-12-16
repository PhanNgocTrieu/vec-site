import { expect, type Page, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// 009 T004, T005 (US1–US3): the Plans page and one plan with its activities, tasks,
// statuses and notes. Each test adds its own plans (titles carry a tag) and removes them.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const worshipId = () =>
    queryLocal<{ id: string }>(
        `select id from public.groups where name_en = 'Worship Team' and kind = 'ministry'`,
    )[0].id;

/** Removes the test's plans; activities, tasks and notes go with them (cascade). */
function dropPlans(tag: string) {
    queryLocal(
        `delete from public.ministry_plans where title like 'Fake E2E plan ${tag}%' returning id`,
    );
}

async function addPlan(page: Page, title: string) {
    await page.goto("/admin/plans/new");
    await hydrated(page, "main form");
    await page
        .getByLabel("Group", { exact: true })
        .selectOption({ label: "Worship Team" });
    await page.getByLabel("Name").fill(title);
    await page.getByLabel("Starts").fill("2030-05-01");
    await page.getByLabel("Ends").fill("2030-05-31");
    await page.getByRole("button", { name: "Add the plan" }).click();
}

test("the Worship Team lead adds a plan and finds it by its group; others cannot add one", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    const title = `Fake E2E plan ${tag}`;
    dropPlans(tag);
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        // An end before the start is refused in the form.
        await page.goto("/admin/plans/new");
        await hydrated(page, "main form");
        await page.getByLabel("Starts").fill("2030-05-10");
        await page.getByLabel("Ends").fill("2030-05-01");
        await page.getByRole("button", { name: "Add the plan" }).click();
        await expect(
            page.getByText("The end cannot be before the start."),
        ).toBeVisible();

        await addPlan(page, title);
        await expect(page.getByText("Plan added.")).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

        // The list, filtered by the group (US3).
        await page.goto(`/admin/plans?group=${worshipId()}`);
        await expect(page.getByLabel("Group", { exact: true })).toHaveValue(
            worshipId(),
        );
        await expect(
            page
                .getByRole("list", { name: "Plans" })
                .getByRole("link", { name: title }),
        ).toBeVisible();

        // The group page links to its plans.
        await page.goto(`/admin/groups/${worshipId()}`);
        await page
            .getByRole("main")
            .getByRole("link", { name: "Plans", exact: true })
            .click();
        await expect(page).toHaveURL(
            new RegExp(`/admin/plans\\?group=${worshipId()}$`),
        );

        // The server refuses a plan from someone who edits no group: the form opened as
        // the lead is sent with Staff's session.
        await page.goto("/admin/plans/new");
        await hydrated(page, "main form");
        await page
            .getByLabel("Group", { exact: true })
            .selectOption({ label: "Worship Team" });
        await page.getByLabel("Name").fill(`${title} refused`);
        await page.getByLabel("Starts").fill("2030-06-01");
        await page.getByLabel("Ends").fill("2030-06-02");
        await context.clearCookies();
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await page.getByRole("button", { name: "Add the plan" }).click();
        await expect(page.getByRole("main").getByRole("alert")).toHaveText(
            "You cannot change the plans of this group.",
        );
        expect(
            queryLocal(
                `select 1 from public.ministry_plans where title = '${title} refused'`,
            ),
        ).toHaveLength(0);

        // Staff sees no add button, and the add page sends them away.
        await page.goto("/admin/plans");
        await expect(
            page.getByRole("heading", { level: 1, name: "Plans" }),
        ).toBeVisible();
        await expect(
            page.getByRole("link", { name: "Add a plan" }),
        ).toHaveCount(0);
        await page.goto("/admin/plans/new");
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
    } finally {
        dropPlans(tag);
    }
});

test("a task given to Media: Media opens only that plan, says what it waits on, then finishes it", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    const title = `Fake E2E plan ${tag}`;
    const task = `Fake E2E slides ${tag}`;
    dropPlans(tag);
    try {
        // Another plan of the same group, with no task for Media.
        const otherId = queryLocal<{ id: string }>(
            `insert into public.ministry_plans (group_id, title, starts_on, ends_on) values ('${worshipId()}', '${title} other', '2030-05-01', '2030-05-02') returning id`,
        )[0].id;

        await signInAs(context, fakeUsers.secretary, baseURL!);
        await addPlan(page, title);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
        const planUrl = page.url().replace(/\?.*$/, "");

        // An activity, then a task in it given to Media.
        const activities = page.getByRole("region", { name: "Activities" });
        const newActivity = activities.getByRole("form", {
            name: "New activity",
        });
        await newActivity.getByLabel("Activity").fill("Fake rehearsal");
        await newActivity.getByLabel("Due date").fill("2030-05-20");
        await newActivity.getByRole("button", { name: "Add activity" }).click();
        const rehearsal = activities.getByRole("article", {
            name: "Fake rehearsal",
        });
        await expect(rehearsal).toBeVisible();
        await rehearsal
            .getByRole("button", { name: "Add task: Fake rehearsal" })
            .click();
        const newTask = rehearsal.getByRole("form", { name: "New task" });
        await newTask.getByLabel("Task").fill(task);
        await newTask.getByLabel("Due date").fill("2030-05-18");
        await newTask.getByLabel("Fake Media", { exact: true }).check();
        await newTask.getByRole("button", { name: "Add task" }).click();
        await expect(rehearsal.getByText(task)).toBeVisible();
        const progress = page.getByRole("region", { name: "Progress" });
        await expect(progress).toContainText("0 of 1 tasks done");

        // Media opens the plan with their task, not the group's other plan.
        await context.clearCookies();
        await signInAs(context, fakeUsers.media, baseURL!);
        await page.goto(`/admin/plans/${otherId}`);
        await expect(
            page.getByRole("heading", { level: 1, name: "Page not found" }),
        ).toBeVisible();
        await page.goto(planUrl);
        await hydrated(page, "main select");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
        // Media follows the plan; they do not edit it.
        await expect(
            page.getByRole("button", { name: "Edit plan" }),
        ).toHaveCount(0);

        // Waiting needs a note.
        const item = page.locator("[data-task]", { hasText: task });
        const status = page.getByLabel(`Status: ${task}`);
        await status.selectOption({ label: "Waiting" });
        await page.getByRole("button", { name: "Save status" }).click();
        await expect(item.getByRole("alert")).toHaveText(
            "Say what this task is waiting on.",
        );
        await page
            .getByLabel("What is it waiting on?")
            .fill("Fake: no projector yet");
        await page.getByRole("button", { name: "Save status" }).click();
        await expect(
            item.getByRole("button", { name: "Save status" }),
        ).toHaveCount(0);
        await expect(status).toHaveValue("blocked");
        await expect(progress).toContainText("1 waiting");

        // The note shows with its author.
        const notes = item.getByRole("button", { name: `1 note: ${task}` });
        await notes.click();
        const thread = page.locator(
            `#${await notes.getAttribute("aria-controls")}`,
        );
        await expect(thread.getByText("Fake: no projector yet")).toBeVisible();
        await expect(thread.getByText(/^Fake Media ·/)).toBeVisible();

        // Done: the progress moves.
        await status.selectOption({ label: "Done" });
        await page.getByRole("button", { name: "Save status" }).click();
        await expect(progress).toContainText("1 of 1 tasks done");
    } finally {
        dropPlans(tag);
    }
});
