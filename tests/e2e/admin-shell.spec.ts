import { expect, test } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers, type FakeUser } from "@fake-data/fixtures/users";
import { openMenuSection } from "./helpers/admin-menu";
import { signInAs } from "./helpers/supabase-session";
import {
    createTestUser,
    deleteTestUser,
    profileLocale,
    updateProfile,
    userMetadata,
} from "./helpers/test-users";

// 001 T019: admin shell. Menu by permission, forbidden page, Staff without a
// responsibility, mobile drawer, header (name, language, sign-out), and accounts
// disabled while signed in (spec US3, US5; plan sections 4.2, 4.3).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const DASHBOARD = "/admin";
const MY_CELL_GROUPS = "/admin/my-cell-groups";
const MY_DEPARTMENTS = "/admin/my-departments";
const PEOPLE = "/admin/people";
const MEMBER_CHANGES = "/admin/member-changes";
const USERS = "/admin/users";
const TITLES = "/admin/titles";
const MILESTONE_TYPES = "/admin/settings/milestone-types";
const HOUSEHOLDS = "/admin/households";
const CELL_GROUPS = "/admin/cell-groups";
const DEPARTMENTS = "/admin/departments";
const ORG_CHART = "/admin/org-chart";
const AUDIT = "/admin/audit-log";
const ACCOUNT = "/admin/account";
// Every user's own milestones (004 T035, plan D32).
const MY_MILESTONES = "/admin/my-milestones";
// Style guide (010 US6): System admin only, through users.manage (plan D13).
const STYLE_GUIDE = "/admin/style-guide";
// 006 T007–T009: the Finance section, between Management and Self.
const FINANCE = "/admin/finance";
const COUNTS = "/admin/finance/counts";
const LEDGER = "/admin/finance/ledger";
const REQUESTS = "/admin/finance/requests";
const REPORTS = "/admin/finance/reports";
const PERIODS = "/admin/finance/periods";
const FINANCE_SETTINGS = "/admin/finance/settings";
// 005 T007: the Attendance & events section, between Management and Finance. Take
// attendance only for group leads and deputies; every admin position reads newcomers
// (spec v0.8); the start date is System admin's.
const ATTENDANCE = "/admin/attendance";
const SUNDAY = "/admin/attendance/sunday";
const SUMMARY = "/admin/attendance/summary";
const NEWCOMERS = "/admin/newcomers";
const EVENTS = "/admin/events";
// 009 plan D14: every admin user has Plans, under Ministries in Church.
const PLANS = "/admin/plans";
const ATTENDANCE_SETTINGS = "/admin/settings/attendance";

// 004 T030 (US13, plan D27): menu order top, Management, Self, System; Households open
// from the Members page; Groups split into Cell groups and Departments.
const expectedMenus: [keyof typeof fakeUsers, string[]][] = [
    // Head Unit and Core Team Leader (004 T019): no Users page, no shared configuration;
    // they review change requests (T024).
    [
        "pastoral",
        [
            DASHBOARD,
            ORG_CHART,
            MEMBER_CHANGES,
            PEOPLE,
            CELL_GROUPS,
            DEPARTMENTS,
            SUMMARY,
            NEWCOMERS,
            PLANS,
            FINANCE,
            COUNTS,
            LEDGER,
            REQUESTS,
            REPORTS,
            PERIODS,
            FINANCE_SETTINGS,
            ACCOUNT,
            MY_MILESTONES,
            AUDIT,
        ],
    ],
    [
        "coreLeader",
        [
            DASHBOARD,
            ORG_CHART,
            MEMBER_CHANGES,
            PEOPLE,
            CELL_GROUPS,
            DEPARTMENTS,
            SUMMARY,
            NEWCOMERS,
            PLANS,
            FINANCE,
            COUNTS,
            LEDGER,
            REQUESTS,
            REPORTS,
            PERIODS,
            FINANCE_SETTINGS,
            ACCOUNT,
            MY_MILESTONES,
            // Every cell group reports to the Core Team Leader (Care, T031).
            MY_CELL_GROUPS,
            AUDIT,
        ],
    ],
    [
        "deacon",
        [
            DASHBOARD,
            ORG_CHART,
            // Reviews requests about the groups reporting to him (T034, plan D31).
            MEMBER_CHANGES,
            PEOPLE,
            CELL_GROUPS,
            DEPARTMENTS,
            ATTENDANCE,
            SUMMARY,
            NEWCOMERS,
            EVENTS,
            PLANS,
            FINANCE,
            COUNTS,
            LEDGER,
            REQUESTS,
            REPORTS,
            PERIODS,
            FINANCE_SETTINGS,
            ACCOUNT,
            MY_MILESTONES,
            // Leads Sơn Trà (PIC); Media and Translation report to him (Care).
            MY_CELL_GROUPS,
            MY_DEPARTMENTS,
            AUDIT,
        ],
    ],
    // Group leads and deputies: My cell groups / My departments by their own groups (004
    // T031), the name lookup and groups read-only (T026, plan D24), no other member pages
    // or org chart (T021, D18).
    [
        "leader",
        [
            DASHBOARD,
            PEOPLE,
            CELL_GROUPS,
            DEPARTMENTS,
            ATTENDANCE,
            SUMMARY,
            NEWCOMERS,
            EVENTS,
            PLANS,
            FINANCE,
            REQUESTS,
            ACCOUNT,
            MY_MILESTONES,
            MY_CELL_GROUPS,
        ],
    ],
    [
        "staffNoResponsibility",
        [
            DASHBOARD,
            NEWCOMERS,
            PLANS,
            FINANCE,
            REQUESTS,
            ACCOUNT,
            MY_MILESTONES,
        ],
    ],
    // The fake Treasurer has the group lead position but no person record: no "my" lists.
    [
        "treasurer",
        [
            DASHBOARD,
            ORG_CHART,
            PEOPLE,
            CELL_GROUPS,
            DEPARTMENTS,
            NEWCOMERS,
            PLANS,
            FINANCE,
            COUNTS,
            LEDGER,
            REQUESTS,
            REPORTS,
            PERIODS,
            FINANCE_SETTINGS,
            ACCOUNT,
            MY_MILESTONES,
        ],
    ],
    [
        "secretary",
        [
            DASHBOARD,
            ORG_CHART,
            PEOPLE,
            CELL_GROUPS,
            DEPARTMENTS,
            ATTENDANCE,
            SUNDAY,
            SUMMARY,
            NEWCOMERS,
            EVENTS,
            PLANS,
            FINANCE,
            REQUESTS,
            ACCOUNT,
            MY_MILESTONES,
            // The fake Secretary's person leads Worship Team (PIC, T031). Milestone types:
            // System admin only (T035).
            MY_DEPARTMENTS,
        ],
    ],
    [
        "media",
        [
            DASHBOARD,
            ORG_CHART,
            NEWCOMERS,
            EVENTS,
            PLANS,
            FINANCE,
            REQUESTS,
            ACCOUNT,
            MY_MILESTONES,
        ],
    ],
    [
        "counter",
        [
            DASHBOARD,
            ORG_CHART,
            NEWCOMERS,
            PLANS,
            FINANCE,
            COUNTS,
            REQUESTS,
            ACCOUNT,
            MY_MILESTONES,
        ],
    ],
    [
        "sysadmin",
        [
            DASHBOARD,
            ORG_CHART,
            // No Change requests: System admin no longer reviews (T034, plan D31).
            PEOPLE,
            CELL_GROUPS,
            DEPARTMENTS,
            NEWCOMERS,
            PLANS,
            FINANCE,
            REQUESTS,
            ACCOUNT,
            MY_MILESTONES,
            TITLES,
            USERS,
            MILESTONE_TYPES,
            ATTENDANCE_SETTINGS,
            AUDIT,
            STYLE_GUIDE,
        ],
    ],
    [
        "multi",
        [
            DASHBOARD,
            ORG_CHART,
            NEWCOMERS,
            EVENTS,
            PLANS,
            FINANCE,
            COUNTS,
            REQUESTS,
            ACCOUNT,
            MY_MILESTONES,
        ],
    ],
];

test("each fake account sees exactly its menu", async ({
    browser,
    baseURL,
}, testInfo) => {
    // Shared seeded accounts and the desktop sidebar: run once.
    test.skip(testInfo.project.name !== "desktop", "runs once");
    for (const [key, hrefs] of expectedMenus) {
        const context = await browser.newContext();
        await signInAs(context, fakeUsers[key] as FakeUser, baseURL!);
        const page = await context.newPage();
        await page.goto("/admin");
        const links = page.locator("aside nav a");
        await expect(links, key).toHaveCount(hrefs.length);
        expect(
            await links.evaluateAll((as) =>
                as.map((a) => a.getAttribute("href")),
            ),
            key,
        ).toEqual(hrefs);
        await context.close();
    }
});

test("typing a URL without the permission shows the forbidden page", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    // Group leads open no profile, not even their own (004 T021; seed Lê Hoàng Long, the
    // fake Leader), no households and no org chart. People and Groups: lookup and
    // read-only view (T026).
    for (const path of [
        USERS,
        TITLES,
        AUDIT,
        `${PEOPLE}/bbbbbbbb-0000-4000-8000-000000000003`,
        HOUSEHOLDS,
        ORG_CHART,
        MEMBER_CHANGES,
    ]) {
        await page.goto(path);
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
        await expect(
            page.getByRole("heading", {
                name: "You do not have access to this page",
            }),
        ).toBeVisible();
    }
});

// 004 T027: unknown admin addresses and missing records show the admin 404 inside the
// shell, in the user's language, with `html lang` (the Next default page had neither).
for (const [key, lang, title] of [
    ["sysadmin", "en", "Page not found"],
    ["deacon", "vi", "Không tìm thấy trang"],
] as const) {
    test(`the admin 404 page is in the shell and in ${lang}`, async ({
        page,
        context,
        baseURL,
    }) => {
        await signInAs(context, fakeUsers[key], baseURL!);
        for (const path of [
            "/admin/no-such-page",
            "/admin/people/no/such/page",
            `${PEOPLE}/aaaaaaaa-0000-4000-8000-0000000000ff`,
        ]) {
            await page.goto(path);
            await expect(
                page.getByRole("heading", { level: 1, name: title }),
                path,
            ).toBeVisible();
            await expect(page.locator("html")).toHaveAttribute("lang", lang);
            await expect(page).toHaveTitle(title);
            await expect(
                page.locator(`aside nav a[href="${DASHBOARD}"]`),
            ).toHaveCount(1);
            await expect(
                page.locator(`main a[href="${DASHBOARD}"]`),
            ).toBeVisible();
        }
    });
}

test("a signed-out visitor to an unknown admin address goes to the login page", async ({
    page,
}) => {
    await page.goto("/admin/no-such-page");
    await expect(page).toHaveURL(/\/admin\/login$/);
});

test("the Head Unit suggests changes to people but opens neither Users nor milestone types (004 T021, T034)", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto(`${PEOPLE}/bbbbbbbb-0000-4000-8000-000000000003`);
    await expect(
        page.getByRole("link", { name: "Suggest changes for Lê Hoàng Long" }),
    ).toBeVisible();
    for (const path of [USERS, MILESTONE_TYPES]) {
        await page.goto(path);
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
    }
});

test("the forbidden page follows the user's language", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto(TITLES);
    await expect(
        page.getByRole("heading", { name: "Không có quyền truy cập" }),
    ).toBeVisible();
    // Audit log is allowed for a Deacon.
    await page.goto(AUDIT);
    await expect(page).toHaveURL(/\/admin\/audit-log$/);
});

// Since 006 (plan 3.2, decided 2026-12-11) Personnel open the admin without a
// responsibility: the dashboard no longer says "contact the administrator".
test("Personnel without a responsibility open the dashboard but not other areas", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
    await page.goto("/admin");
    await expect(
        page.getByRole("heading", { level: 1, name: "Dashboard" }),
    ).toBeVisible();
    await expect(
        page.getByText(
            "Your account has not been given a responsibility yet. Please contact the administrator.",
        ),
    ).toHaveCount(0);
    await page.goto(USERS);
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});

test("the menu is a sidebar on desktop and a drawer on mobile", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin");
    const openMenu = page.getByRole("button", { name: "Open menu" });

    if (testInfo.project.name === "desktop") {
        await expect(page.locator("aside")).toBeVisible();
        await expect(openMenu).toBeHidden();
        const aside = page.locator("aside");
        // Sections fold (010 US7): open System before its entries can be used.
        await openMenuSection(aside, "System");
        await aside.getByRole("link", { name: "Titles" }).click();
        await expect(page).toHaveURL(/\/admin\/titles$/);
        // Sections and the Serving group (004 T030, US13; Church since 010 US7).
        await openMenuSection(aside, "Church");
        await expect(
            aside.getByRole("list", { name: "System" }).getByRole("link"),
        ).toHaveText([
            "Titles",
            "Users",
            "Milestone types",
            "Attendance settings",
            "Audit log",
            "Style guide",
        ]);
        const serving = aside.getByRole("list", { name: "Serving" });
        await expect(serving.getByRole("link")).toHaveText([
            "Cell groups",
            "Departments",
        ]);
        await serving.getByRole("link", { name: "Departments" }).click();
        await expect(page).toHaveURL(/\/admin\/departments$/);
        await expect(
            serving.getByRole("link", { name: "Departments" }),
        ).toHaveAttribute("aria-current", "page");
        return;
    }

    await expect(page.locator("aside")).toBeHidden();
    await openMenu.click();
    const drawer = page.getByRole("dialog");
    // Seventeen entries (009 T004: Plans; 004 T030: no Households entry, Groups split in two; T035: My
    // milestones; T034: no Change requests for System admin; 010 T004: Style guide;
    // 006 T007: Finance overview; T012: Expense requests; 005 T007: Newcomers and
    // Attendance settings), most of them in folded sections (010 US7).
    await expect(drawer.locator("a")).toHaveCount(17);
    await expect(drawer.getByRole("link")).toHaveText([
        "Dashboard",
        "Org chart",
    ]);
    await expect(
        drawer.getByRole("button", { name: "Church" }),
    ).toHaveAttribute("aria-expanded", "false");
    await openMenuSection(drawer, "Self");
    await drawer.getByRole("link", { name: "Personal information" }).click();
    await expect(page).toHaveURL(/\/admin\/account$/);
    await expect(drawer).toBeHidden();
    await expect(
        page.getByRole("heading", { name: "Personal information" }),
    ).toBeVisible();
});

test("menu sections fold, open with the current page and stay as left (010 US7)", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop sidebar");
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    // A page in Finance: only its section is open the first time.
    await page.goto("/admin/finance/ledger");
    const aside = page.locator("aside");
    const heading = (name: string) =>
        aside.getByRole("button", { name: new RegExp(`^${name}`) });
    await expect(heading("Finance")).toHaveAttribute("aria-expanded", "true");
    await expect(heading("Church")).toHaveAttribute("aria-expanded", "false");
    await expect(heading("Self")).toHaveAttribute("aria-expanded", "false");
    await expect(aside.getByRole("link", { name: "Ledger" })).toHaveAttribute(
        "aria-current",
        "page",
    );
    await expect(aside.getByRole("link", { name: "Members" })).toBeHidden();

    // Opening Church and going to one of its pages: both stay open.
    await openMenuSection(aside, "Church");
    await aside.getByRole("link", { name: "Members" }).click();
    await expect(page).toHaveURL(/\/admin\/people$/);
    await expect(heading("Church")).toHaveAttribute("aria-expanded", "true");
    await expect(heading("Finance")).toHaveAttribute("aria-expanded", "true");

    // Folding Finance is remembered across a reload.
    await heading("Finance").click();
    await expect(heading("Finance")).toHaveAttribute("aria-expanded", "false");
    await page.reload();
    await expect(heading("Finance")).toHaveAttribute("aria-expanded", "false");
    await expect(heading("Church")).toHaveAttribute("aria-expanded", "true");

    // Reaching a page of a folded section from elsewhere opens it.
    await page.goto("/admin/account");
    await expect(heading("Self")).toHaveAttribute("aria-expanded", "true");

    // Keyboard: the heading folds with Enter.
    await heading("Self").focus();
    await page.keyboard.press("Enter");
    await expect(heading("Self")).toHaveAttribute("aria-expanded", "false");
});

test("the sidebar hides on wide screens and stays hidden (010 US7)", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop sidebar");
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin/people");
    const aside = page.locator("aside");
    const hide = page.getByRole("button", { name: "Hide menu" });
    await expect(aside).toBeVisible();
    await expect(hide).toHaveAttribute("aria-expanded", "true");
    const mainWidth = async () =>
        (await page.locator("main").boundingBox())!.width;
    const before = await mainWidth();

    await expect(async () => {
        await hide.click({ timeout: 1_000 });
        await expect(aside).toBeHidden({ timeout: 1_000 });
    }).toPass();
    const show = page.getByRole("button", { name: "Show menu" });
    await expect(show).toHaveAttribute("aria-expanded", "false");
    expect(await mainWidth()).toBeGreaterThan(before);

    // Kept on the next page and after a reload, drawn hidden by the server.
    await page.goto("/admin");
    await expect(aside).toBeHidden();
    await page.reload();
    await expect(aside).toBeHidden();

    await show.click();
    await expect(aside).toBeVisible();
    await page.reload();
    await expect(aside).toBeVisible();
});

test("the sidebar toggle is not shown on phones (010 US7)", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "mobile only");
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin");
    await expect(page.getByRole("button", { name: "Hide menu" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
});

test("the header shows the name, switches language and signs out", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`shell-header-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await signInAs(context, { email, id }, baseURL!);

    await page.goto("/admin");
    await expect(page.getByRole("banner")).toContainText("Test Person");

    await page.getByRole("button", { name: "Tiếng Việt" }).click();
    await expect(
        page.getByRole("heading", { name: "Tổng quan" }),
    ).toBeVisible();
    expect(await profileLocale(id)).toBe("vi");
    expect((await userMetadata(id)).locale).toBe("vi");
    await page.reload();
    await expect(
        page.getByRole("heading", { name: "Tổng quan" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "English" }).click();
    await expect(
        page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    expect(await profileLocale(id)).toBe("en");

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await deleteTestUser(email);
});

test("an account disabled while signed in is signed out on its next step", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`shell-disabled-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await signInAs(context, { email, id }, baseURL!);
    await page.goto("/admin");
    await expect(
        page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();

    await updateProfile(id, {
        status: "disabled",
        disabled_at: new Date().toISOString(),
    });
    // Next step: a click in the menu (client-side navigation), in the Self section
    // (folded, 010 US7).
    if (testInfo.project.name === "mobile") {
        await page.getByRole("button", { name: "Open menu" }).click();
    }
    const menu =
        testInfo.project.name === "mobile"
            ? page.getByRole("dialog")
            : page.locator("aside");
    await openMenuSection(menu, "Self");
    await menu.getByRole("link", { name: "Personal information" }).click();
    await expect(page).toHaveURL(/\/admin\/login\?error=disabled$/);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        "This account has been disabled. Contact the church administrator.",
    );
    // The session is gone, not just hidden.
    await updateProfile(id, { status: "active", disabled_at: null });
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await deleteTestUser(email);
});
