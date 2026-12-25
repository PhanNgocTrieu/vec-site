import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// Plans (spec decisions 28-31): the timing chart, a plan with tasks, a PIC and subtasks,
// progress from the subtasks, and who may change what. Each run adds its own plan.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const PLAN = "99999999-0000-4000-8000-000000000201";
const REHEARSAL_TASK = "99999999-0000-4000-8000-000000000301";
const HALL_TASK = "99999999-0000-4000-8000-000000000302";

test("a plan manager adds a plan with a task and subtasks; the PIC's progress shows on the list and the chart", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    const title = `Fake E2E plan ${tag}`;
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto("/admin/plans?year=2030");
        await expect(
            page.getByRole("heading", { level: 1, name: "Programs" }),
        ).toBeVisible();
        await expect(page.getByText("No programs in 2030.")).toBeVisible();
        await page.getByRole("link", { name: "Add program" }).click();
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Add program" });
        await form.getByLabel("Title", { exact: true }).fill(title);
        await form.getByLabel("Category").selectOption({ label: "Worship" });
        await form.getByLabel("Object (who it is for)").fill("Whole church");
        await form.getByLabel("Starts", { exact: true }).fill("01/06/2030");
        await form.getByLabel("Starts, time", { exact: true }).fill("09:00");
        // The end before the start is refused.
        await form.getByLabel("Ends", { exact: true }).fill("01/05/2030");
        await form.getByLabel("Ends, time", { exact: true }).fill("10:00");
        await form.getByRole("button", { name: "Add program" }).click();
        await expect(form).toContainText("The end is before the start.");
        await form.getByLabel("Ends", { exact: true }).fill("30/06/2030");
        // A typed date counts once the field is left.
        await form.getByLabel("Ends", { exact: true }).press("Tab");
        await form.getByRole("button", { name: "Add program" }).click();
        await expect(page.getByText("Program added.")).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

        // A task with its PIC.
        await hydrated(page, 'main button[aria-label="Add a task"]');
        // Adding always goes through a button: "+" opens a popup with the form.
        await page.getByRole("button", { name: "Add a task" }).click();
        const add = page.getByRole("dialog").getByRole("form", {
            name: "Add a task",
        });
        await add.getByLabel("Task").fill("Book the venue");
        await add
            .getByLabel("Person in charge (PIC)")
            .selectOption({ label: "Fake Deacon" });
        await add.getByRole("button", { name: "Add task" }).click();
        // The plan lists its tasks in a table; a task opens on its own page.
        const row = page.locator("[data-task-row]:visible").filter({
            hasText: "Book the venue",
        });
        await expect(row).toContainText("Fake Deacon");
        await row
            .getByRole("link", { name: "Book the venue", exact: true })
            .click();
        await expect(page).toHaveURL(/\/tasks\//);
        await hydrated(page, "[data-task]");
        const task = page.locator("[data-task]").filter({
            hasText: "Book the venue",
        });
        await expect(task).toContainText("PIC: Fake Deacon");
        await expect(task.getByRole("progressbar")).toHaveAttribute(
            "aria-valuenow",
            "0",
        );

        // Two subtasks, one given to a member who needs no account.
        await task.getByRole("button", { name: "Add a subtask" }).click();
        const sub = task.getByRole("form", { name: "Add a subtask" });
        await sub.getByLabel("Subtask").fill("Phone the hall");
        await sub
            .getByLabel("Given to (optional)")
            .selectOption({ label: "Trần Thị Bích" });
        await sub.getByRole("button", { name: "Add", exact: true }).click();
        await expect(task).toContainText("Phone the hall");
        await expect(task).toContainText("given to Trần Thị Bích");
        await task.getByRole("button", { name: "Add a subtask" }).click();
        await task
            .getByRole("form", { name: "Add a subtask" })
            .getByLabel("Subtask")
            .fill("Pay the deposit");
        await task
            .getByRole("form", { name: "Add a subtask" })
            .getByRole("button", { name: "Add", exact: true })
            .click();
        await expect(task).toContainText("Pay the deposit");

        // Ticking one of two: 50%.
        await task
            .getByRole("checkbox", { name: "Phone the hall: done" })
            .click();
        await expect(task.getByRole("progressbar")).toHaveAttribute(
            "aria-valuenow",
            "50",
        );

        // Notes to discuss.
        await task
            .getByLabel("Notes: what needs discussing")
            .fill("Ask if the hall has a piano.");
        await task
            .getByRole("button", { name: "Save status and notes" })
            .click();
        await expect(task.getByRole("status")).toHaveText("Saved.");
        expect(
            queryLocal<{ notes: string }>(
                `select notes from public.plan_tasks where title = 'Book the venue'
                   and plan_id in (select id from public.plans where title = '${title}')`,
            )[0].notes,
        ).toBe("Ask if the hall has a piano.");

        // The list and the chart.
        await page.goto("/admin/plans?year=2030");
        const chart = page.locator("[data-chart-plan]").filter({
            hasText: title,
        });
        await expect(chart).toBeVisible();
        // The chart row shows the name only; the dates are in the popup.
        await chart.getByRole("button", { name: title }).click();
        const popup = page.getByRole("dialog", { name: title });
        await expect(popup.locator("[data-plan-starts]")).not.toBeEmpty();
        await expect(popup.locator("[data-plan-ends]")).not.toBeEmpty();
        await expect(popup).toContainText("Worship");
        await expect(popup).toContainText("Whole church");
        await expect(popup.locator("[data-popup-task]")).toContainText(
            "Book the venue",
        );
        // "Open the program" leaves the page; Back shows the chart without the popup.
        await popup.getByRole("link", { name: "Open the program" }).click();
        await expect(page).toHaveURL(/\/admin\/plans\/[0-9a-f-]{36}$/);
        await page.goBack();
        await expect(chart).toBeVisible();
        await expect(popup).toBeHidden();
        const bar = await chart.locator("[data-chart-bar]").boundingBox();
        expect(bar?.width ?? 0).toBeGreaterThan(10);
        await page.goto("/admin/plans?tab=list");
        // 50% of the tasks done: the status is In Progress.
        await expect(
            page.locator("[data-plan]:visible").filter({ hasText: title }),
        ).toContainText("In Progress");

        // Deleting the plan takes its tasks with it.
        await page
            .getByRole("link", { name: title })
            .locator("visible=true")
            .first()
            .click();
        await page.getByRole("button", { name: "Delete the program" }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete", exact: true })
            .click();
        await expect(page).toHaveURL(/\/admin\/plans(\?done=deleted)?$/);
        expect(
            queryLocal<{ n: number }>(
                `select count(*)::int as n from public.plans where title = '${title}'`,
            )[0].n,
        ).toBe(0);
    } finally {
        queryLocal(
            `delete from public.plans where title = '${title}' returning id`,
        );
    }
});

test("a PIC works on their own task only; another reader only reads", async ({
    page,
    context,
    baseURL,
    browser,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "same on a phone");
    // "Book the hall" belongs to Fake Staff No Responsibility, who is not a plan manager.
    await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
    await page.goto(`/admin/plans/${PLAN}`);
    await expect(page.locator("[data-task-row]:visible")).toHaveCount(2);
    // The button opens the subtasks under the task, and closes them again.
    const toggle = page
        .getByRole("button", { name: "Show the subtasks of Rehearsals (fake)" })
        .locator("visible=true");
    await hydrated(page, "[data-task-row]");
    await toggle.click();
    await expect(page.locator("[data-subtask-list]:visible")).toContainText(
        "First rehearsal (fake)",
    );
    await page
        .getByRole("button", { name: "Hide the subtasks of Rehearsals (fake)" })
        .locator("visible=true")
        .click();
    await expect(page.locator("[data-subtask-list]:visible")).toHaveCount(0);
    await page.goto(`/admin/plans/${PLAN}/tasks/${HALL_TASK}`);
    const own = page
        .locator("[data-task]")
        .filter({ hasText: "Book the hall" });
    await expect(own).toContainText("PIC: Fake Staff No Responsibility");
    await hydrated(page, "[data-task]");
    await own.getByLabel("Status").selectOption("done");
    await own.getByRole("button", { name: "Save status and notes" }).click();
    await expect(own.getByRole("status")).toHaveText("Saved.");
    expect(
        queryLocal<{ status: string }>(
            `select status from public.plan_tasks where id = '${HALL_TASK}'`,
        )[0].status,
    ).toBe("done");
    // Not a manager: no way to add tasks, edit or delete the plan.
    await expect(page.getByRole("button", { name: "Add a task" })).toHaveCount(
        0,
    );
    await expect(
        page.getByRole("button", { name: "Delete the program" }),
    ).toHaveCount(0);
    // The other task is not theirs: read only.
    await page.goto(`/admin/plans/${PLAN}/tasks/${REHEARSAL_TASK}`);
    const other = page.locator("[data-task]").filter({ hasText: "Rehearsals" });
    await expect(
        other.getByRole("button", { name: "Save status and notes" }),
    ).toHaveCount(0);
    await expect(
        other.getByRole("button", { name: "Add a subtask" }),
    ).toHaveCount(0);
    await page.goto("/admin/plans/new");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);

    queryLocal(
        `update public.plan_tasks set status = 'in_progress' where id = '${HALL_TASK}' returning id`,
    );

    // A reader who is nobody's PIC.
    const reader = await browser.newContext();
    await signInAs(reader, fakeUsers.leader, baseURL!);
    const readerPage = await reader.newPage();
    await readerPage.goto(`/admin/plans/${PLAN}/tasks/${HALL_TASK}`);
    await expect(
        readerPage.getByRole("button", { name: "Save status and notes" }),
    ).toHaveCount(0);
    await reader.close();
});

test("plan categories are set in Functions and the list filters by status", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "same on a phone");
    const name = `Fake category ${Math.random().toString(36).slice(2, 7)}`;
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto("/admin/functions/plan-categories");
        await expect(
            page.getByRole("heading", { level: 1, name: "Program categories" }),
        ).toBeVisible();
        await page.getByRole("link", { name: "Add category" }).click();
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Add a program category" });
        await form.getByLabel("Name in English").fill(name);
        await form.getByRole("button", { name: "Add category" }).click();
        await expect(page.getByText("Category added.")).toBeVisible();
        await expect(
            page.locator("[data-category]:visible").filter({ hasText: name }),
        ).toHaveCount(1);
        await page
            .getByRole("link", { name })
            .locator("visible=true")
            .first()
            .click();
        await page.getByRole("button", { name: "Delete", exact: true }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete", exact: true })
            .click();
        await expect(page.getByText("Category deleted.")).toBeVisible();

        // The list: only plans in the chosen status (a plan's status comes from its tasks).
        await page.goto("/admin/plans?tab=list&status=done");
        await expect(
            page.locator("[data-plan]:visible").filter({
                hasText: "Church retreat (fake)",
            }),
        ).toHaveCount(1);
        await expect(
            page.locator("[data-plan]:visible").filter({
                hasText: "Christmas programme (fake)",
            }),
        ).toHaveCount(0);
    } finally {
        queryLocal(
            `delete from public.plan_categories where name_en = '${name}' returning id`,
        );
    }
});

test("a program has a situation and a goal at the top, and program frames edited in the list", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    const title = `Fake E2E frame ${tag}`;
    const [plan] = queryLocal<{ id: string }>(
        `insert into public.plans (title, starts_at, ends_at)
         values ('${title}', '2035-07-01 08:00+07', '2035-07-02 17:00+07') returning id`,
    );
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);

        // Situation and goal: written on the edit form, shown at the top.
        await page.goto(`/admin/plans/${plan.id}/edit`);
        await hydrated(page, "main form");
        await page.getByLabel("Situation").fill("Fake: the youth are tired.");
        await page.getByLabel("Goal").fill("Fake: rest and pray together.");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page).not.toHaveURL(/\/edit$/);
        await expect(page.locator('[data-purpose="situation"]')).toContainText(
            "Fake: the youth are tired.",
        );
        await expect(page.locator('[data-purpose="goal"]')).toContainText(
            "Fake: rest and pray together.",
        );

        // Program frames: "+" adds a frame with one blank row, typed into directly.
        await expect(page.getByText("No program frame yet")).toBeVisible();
        const addFrame = 'main button[aria-label="Add program frame"]';
        await hydrated(page, addFrame);
        await page.locator(addFrame).click();
        const frame = page.locator("[data-program-frame]");
        const rows = frame.locator("[data-frame-item]");
        await expect(frame.getByLabel("Frame name")).toHaveValue("Day 1");
        await expect(rows).toHaveCount(1);
        await expect(page.getByRole("dialog")).toHaveCount(0);
        const cell = (field: string, n: number) =>
            page.getByLabel(`${field}, row ${n}`, { exact: true });
        await expect(cell("Item", 1)).toHaveValue("");

        // An end before the start is refused and not saved.
        await cell("Start", 1).fill("09:30");
        await cell("End", 1).fill("09:00");
        await cell("Item", 1).focus();
        await expect(
            frame.getByText("The end is before the start."),
        ).toBeVisible();
        await cell("End", 1).fill("10:00");
        await cell("Item", 1).fill("Fake ice breaker");
        await cell("Details", 1).fill("Fake name game in circles.");
        await cell("PIC", 1).selectOption({ label: "Worship Team" });
        await cell("Note", 1).fill("Fake: bring a ball.");
        await cell("Note", 1).blur();

        // Rows keep the order given: a second row, moved above the first.
        await frame.getByRole("button", { name: "Add row: Day 1" }).click();
        await expect(rows).toHaveCount(2);
        await cell("Item", 2).fill("Fake worship");
        await cell("Item", 2).blur();
        await frame
            .getByRole("button", { name: "Move up: Fake worship" })
            .click();
        await expect(cell("Item", 1)).toHaveValue("Fake worship");

        // Everything was saved.
        await expect
            .poll(() =>
                queryLocal<{ row: string }>(
                    `select concat_ws('|', title, start_time, end_time, details, note, (pic_group_id is not null)) as row
                     from public.plan_program_items where plan_id = '${plan.id}' order by sort_order`,
                ).map((r) => r.row),
            )
            .toEqual([
                "Fake worship|f",
                "Fake ice breaker|09:30:00|10:00:00|Fake name game in circles.|Fake: bring a ball.|t",
            ]);
        await page.reload();
        await expect(cell("Item", 2)).toHaveValue("Fake ice breaker");

        // A second day, then delete a row and a frame.
        await hydrated(page, addFrame);
        await page.locator(addFrame).click();
        await expect(frame).toHaveCount(2);
        await page
            .getByRole("button", { name: "Delete: Fake worship" })
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete" })
            .click();
        await expect(frame.first().locator("[data-frame-item]")).toHaveCount(1);
        await page.getByRole("button", { name: "Delete frame: Day 2" }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete" })
            .click();
        await expect(frame).toHaveCount(1);
    } finally {
        queryLocal(
            `delete from public.plans where id = '${plan.id}' returning id`,
        );
    }
});

test("the program sheet popup shows the running order and saves as an image or a PDF", async ({
    page,
    context,
    request,
    baseURL,
}, testInfo) => {
    // Seeded (fake-data/seed): one frame with one row, and a PIC.
    const planId = "99999999-0000-4000-8000-000000000203";
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto(`/admin/plans/${planId}`);
    await hydrated(page, "main button[data-sheet-open]");
    await page.getByRole("button", { name: "View program" }).click();

    const dialog = page.getByRole("dialog", { name: "Program sheet" });
    const sheet = dialog.locator("[data-program-sheet]");
    await expect(
        sheet.getByRole("heading", { name: "Worship team night (fake)" }),
    ).toBeVisible();
    await expect(sheet).toContainText("Date & time");
    await expect(sheet).toContainText("Fake church room");
    await expect(sheet.locator("[data-sheet-item]")).toHaveCount(1);
    await expect(sheet.locator("[data-sheet-item]")).toContainText(
        "19:30–20:30",
    );
    await expect(sheet.locator("[data-sheet-item]")).toContainText(
        "Worship (fake)",
    );
    await expect(
        sheet.locator('[data-sheet-cell="details"]:visible'),
    ).toContainText("Full band.");
    await expect(
        sheet.locator('[data-sheet-cell="picId"]:visible'),
    ).toContainText("Trần Thị Bích");
    await expect(sheet.locator("[data-sheet-contact]")).toContainText(
        "Fake Staff No Responsibility",
    );

    // Image: a PNG file named after the program.
    const imageHref = await dialog
        .getByRole("link", { name: "Download image" })
        .getAttribute("href");
    const image = await page.request.get(imageHref!);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
    expect(image.headers()["content-disposition"]).toContain("attachment");
    const png = await image.body();
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    await testInfo.attach("program-sheet.png", {
        body: png,
        contentType: "image/png",
    });

    // PDF: the print page opens in a new tab, without the menu when printed.
    const printLink = dialog.getByRole("link", { name: "Print / PDF" });
    await expect(printLink).toHaveAttribute("target", "_blank");
    await page.goto((await printLink.getAttribute("href"))!);
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: "Worship team night (fake)",
        }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
    await hydrated(page, "main button:not([aria-label])");
    // Printed on A4 landscape (842 × 595 points).
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString(
        "latin1",
    );
    expect(pdf).toMatch(/MediaBox\s*\[\s*0 0 841\.\d+ 594\.\d+/);

    // The image is for signed-in admins only.
    const anonymous = await request.get(imageHref!, { maxRedirects: 0 });
    expect(anonymous.headers()["content-type"]).not.toBe("image/png");
});
