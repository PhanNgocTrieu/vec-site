import { expect, test } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers, type FakeUser } from "@fake-data/fixtures/users";
import { openMenuSection } from "./helpers/admin-menu";
import { signInAs } from "./helpers/supabase-session";
import {
    createTestUser,
    deleteTestUser,
    profileLocale,
    userMetadata,
} from "./helpers/test-users";

// 001 T019: admin shell. Menu by permission, forbidden page, Staff without a
// responsibility, mobile drawer, header (name, language, sign-out), and accounts
// removed while signed in.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const DASHBOARD = "/admin";
const PEOPLE = "/admin/people";
const USERS = "/admin/users";
const CELL_GROUPS = "/admin/cell-groups";
const DEPARTMENTS = "/admin/departments";
const PLANS = "/admin/plans";
const SERMONS = "/admin/sermons";
const FINANCE = "/admin/finance";
const LEDGER = "/admin/finance";
const REQUESTS = "/admin/invoices";
const LEADERS = "/admin/leaders";
const ORG_CHART = "/admin/org-chart";
const ROLES = "/admin/functions/roles";
const DOCUMENTS = "/admin/documents";
const POSTS = "/admin/posts";
const MINISTRIES = "/admin/ministries";
const RESOURCES = "/admin/resources";
const HOME_PAGE = "/admin/pages/home";
const ABOUT_US = "/admin/pages/about";
const VISIT_US = "/admin/pages/visit";
const CONTACT = "/admin/pages/contact";
const EVENTS = "/admin/events";
const CALENDAR = "/admin/calendar";
const FUNCTIONS_DEPARTMENTS = "/admin/functions/departments";
const DOCUMENT_TYPES = "/admin/functions/document-types";
const PLAN_CATEGORIES = "/admin/functions/plan-categories";
const FINANCE_SETTINGS = "/admin/finance/settings";

// The menu in the sections of spec-structure.md 3: Dashboard (with Calendar below it), Management, Operation,
// Invoice, Functions, Settings. Head Unit and Core Team manage
// everything but users; Staff read and send expense requests; System admin everything.
const LEADERSHIP = [
    DASHBOARD,
    CALENDAR,
    PEOPLE,
    LEADERS,
    ORG_CHART,
    FINANCE,
    DEPARTMENTS,
    PLANS,
    SERMONS,
    CELL_GROUPS,
    DOCUMENTS,
    POSTS,
    MINISTRIES,
    RESOURCES,
    HOME_PAGE,
    ABOUT_US,
    VISIT_US,
    CONTACT,
    EVENTS,
    REQUESTS,
    ROLES,
    FUNCTIONS_DEPARTMENTS,
    DOCUMENT_TYPES,
    PLAN_CATEGORIES,
];
const STAFF = [
    DASHBOARD,
    CALENDAR,
    PEOPLE,
    LEADERS,
    ORG_CHART,
    FINANCE,
    DEPARTMENTS,
    PLANS,
    SERMONS,
    CELL_GROUPS,
    DOCUMENTS,
    POSTS,
    MINISTRIES,
    RESOURCES,
    HOME_PAGE,
    ABOUT_US,
    VISIT_US,
    CONTACT,
    EVENTS,
    REQUESTS,
    ROLES,
    FUNCTIONS_DEPARTMENTS,
    DOCUMENT_TYPES,
    PLAN_CATEGORIES,
];
const expectedMenus: [keyof typeof fakeUsers, string[]][] = [
    ["pastoral", LEADERSHIP],
    ["coreLeader", LEADERSHIP],
    ["deacon", LEADERSHIP],
    ["leader", STAFF],
    ["staffNoResponsibility", STAFF],
    ["treasurer", STAFF],
    ["sysadmin", [...LEADERSHIP, USERS]],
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
    // Staff read; adding people, plans or funds and managing users need more.
    for (const path of [
        USERS,
        `${PEOPLE}/new`,
        `${PLANS}/new`,
        FINANCE_SETTINGS,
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

test("the Head Unit edits people but does not open Users", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto(`${PEOPLE}/bbbbbbbb-0000-4000-8000-000000000003`);
    await expect(
        page.getByRole("link", { name: "Edit Lê Hoàng Long" }),
    ).toBeVisible();
    await page.goto(USERS);
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});

test("the forbidden page follows the user's language", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto(USERS);
    await expect(
        page.getByRole("heading", { name: "Không có quyền truy cập" }),
    ).toBeVisible();
    // Finance settings are allowed for Core Team.
    await page.goto(FINANCE_SETTINGS);
    await expect(page).toHaveURL(/\/admin\/finance\/settings$/);
});

// Personnel open the admin without a responsibility: the dashboard does not say
// "contact the administrator".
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
        // Sections fold (010 US7): open Settings before its entries can be used.
        await openMenuSection(aside, "Settings");
        await aside.getByRole("link", { name: "Users" }).click();
        await expect(page).toHaveURL(/\/admin\/users$/);
        await openMenuSection(aside, "Management");
        const management = aside.getByRole("list", { name: "Management" });
        await expect(management.getByRole("link")).toHaveText([
            "Members",
            "Leader team",
            "Org chart",
            "Finance",
            "Departments",
            "Programs",
            "Sermon schedule",
            "Cell groups",
            "Documents",
        ]);
        await management.getByRole("link", { name: "Departments" }).click();
        await expect(page).toHaveURL(/\/admin\/departments$/);
        await expect(
            management.getByRole("link", { name: "Departments" }),
        ).toHaveAttribute("aria-current", "page");
        return;
    }

    await expect(page.locator("aside")).toBeHidden();
    await openMenu.click();
    const drawer = page.getByRole("dialog");
    // Every entry, most of them in folded sections (010 US7), and the signed-in
    // person at the bottom, opening Personal information.
    await expect(drawer.locator("a")).toHaveCount(26);
    await expect(drawer.getByRole("link")).toHaveText([
        "Dashboard",
        "Calendar",
        /Fake System Admin/,
    ]);
    await expect(
        drawer.getByRole("link", {
            name: "Fake System Admin (personal information)",
        }),
    ).toHaveAttribute("href", "/admin/account");
    await expect(
        drawer.getByRole("button", { name: "Management" }),
    ).toHaveAttribute("aria-expanded", "false");
    await openMenuSection(drawer, "Management");
    await drawer.getByRole("link", { name: "Members" }).click();
    await expect(page).toHaveURL(/\/admin\/people$/);
    await expect(drawer).toBeHidden();
    await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
});

test("menu sections fold, open with the current page and stay as left (010 US7)", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop sidebar");
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    // A page in Management: only its section is open the first time.
    await page.goto(LEDGER);
    const aside = page.locator("aside");
    const heading = (name: string) =>
        aside.getByRole("button", { name: new RegExp(`^${name}`) });
    await expect(heading("Management")).toHaveAttribute(
        "aria-expanded",
        "true",
    );
    await expect(heading("Invoice")).toHaveAttribute("aria-expanded", "false");
    await expect(aside.getByRole("link", { name: "Finance" })).toHaveAttribute(
        "aria-current",
        "page",
    );
    await expect(
        aside.getByRole("link", { name: "Expense requests" }),
    ).toBeHidden();

    // Opening Invoice and going to its page: both stay open.
    await openMenuSection(aside, "Invoice");
    await aside.getByRole("link", { name: "Expense requests" }).click();
    await expect(page).toHaveURL(/\/admin\/invoices$/);
    await expect(heading("Invoice")).toHaveAttribute("aria-expanded", "true");
    await expect(heading("Management")).toHaveAttribute(
        "aria-expanded",
        "true",
    );

    // Folding Management is remembered across a reload.
    await heading("Management").click();
    await expect(heading("Management")).toHaveAttribute(
        "aria-expanded",
        "false",
    );
    await page.reload();
    await expect(heading("Management")).toHaveAttribute(
        "aria-expanded",
        "false",
    );
    await expect(heading("Invoice")).toHaveAttribute("aria-expanded", "true");

    // Reaching a page of a folded section from elsewhere opens it.
    await page.goto(PEOPLE);
    await expect(heading("Management")).toHaveAttribute(
        "aria-expanded",
        "true",
    );

    // Keyboard: the heading folds with Enter.
    await heading("Invoice").focus();
    await page.keyboard.press("Enter");
    await expect(heading("Invoice")).toHaveAttribute("aria-expanded", "false");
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

test("the header shows the name; the menu's footer switches language; sign out", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`shell-header-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await signInAs(context, { email, id }, baseURL!);
    const mobile = testInfo.project.name === "mobile";
    // The language switch sits at the bottom of the sidebar, or of the drawer on phones.
    const menu = async () => {
        if (!mobile) return page.locator("aside");
        await page.getByRole("button", { name: /Open menu|Mở menu/ }).click();
        return page.getByRole("dialog");
    };

    await page.goto("/admin");
    await expect(page.getByRole("banner")).toContainText("Test Person");

    let languages = (await menu()).getByRole("group", { name: "Language" });
    await expect(
        languages.getByRole("button", { name: "English" }),
    ).toHaveAttribute("aria-pressed", "true");
    await languages.getByRole("button", { name: "Tiếng Việt" }).click();
    if (mobile && (await page.getByRole("dialog").isVisible()))
        await page.keyboard.press("Escape");
    await expect(
        page.getByRole("heading", { name: "Tổng quan" }),
    ).toBeVisible();
    expect(await profileLocale(id)).toBe("vi");
    expect((await userMetadata(id)).locale).toBe("vi");
    await page.reload();
    await expect(
        page.getByRole("heading", { name: "Tổng quan" }),
    ).toBeVisible();

    languages = (await menu()).getByRole("group", { name: "Ngôn ngữ" });
    await expect(
        languages.getByRole("button", { name: "Tiếng Việt" }),
    ).toHaveAttribute("aria-pressed", "true");
    await languages.getByRole("button", { name: "English" }).click();
    // The open drawer hides the page from assistive technology: close it first.
    if (mobile && (await page.getByRole("dialog").isVisible()))
        await page.keyboard.press("Escape");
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

test("an account removed while signed in is signed out on its next step", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`shell-removed-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await signInAs(context, { email, id }, baseURL!);
    await page.goto("/admin");
    await expect(
        page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();

    // Removed (the Auth account and its profile are deleted) while the session is open.
    await deleteTestUser(email);
    // Next step: the link to personal information in the header (client-side navigation).
    await page
        .getByRole("banner")
        .getByRole("link", { name: /personal information/ })
        .click();
    await expect(page).toHaveURL(/\/admin\/login\?error=not_invited$/);
    // The session is gone, not just hidden.
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
});

test("the header switches between light and dark mode and remembers it", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin");
    const html = page.locator("html");
    await expect(html).not.toHaveClass(/dark/);
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(html).toHaveClass(/dark/);
    // The choice is kept in a cookie: it survives a reload.
    await page.reload();
    await expect(html).toHaveClass(/dark/);
    await page.getByRole("button", { name: "Switch to light mode" }).click();
    await expect(html).not.toHaveClass(/dark/);
});

test("the sidebar footer shows the system version", async ({
    page,
    context,
    baseURL,
    isMobile,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin");
    if (isMobile) {
        await page.getByRole("button", { name: /menu/i }).first().click();
    }
    await expect(page.locator("[data-app-version]").first()).toContainText(
        /Version \d+\.\d+\.\d+/,
    );
});
