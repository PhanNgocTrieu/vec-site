import AxeBuilder from "@axe-core/playwright";
import { test, type Page } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";
import { fakeUsers } from "@fake-data/fixtures/users";
import en from "../../messages/en.json";
import { signInAs } from "../e2e/helpers/supabase-session";

// Text report of pages for a quick UI check without reading screenshots (cheap for an
// AI agent). Run through `pnpm check:ui` (scripts/check-ui.mts), which sets these vars.
const paths = (process.env.UI_PATHS ?? "/").split("\n").filter(Boolean);
const as = process.env.UI_AS as keyof typeof fakeUsers | undefined;
const report = process.env.UI_REPORT!;
const maxLines = Number(process.env.UI_MAX_LINES ?? 80);
const screenshot = process.env.UI_SCREENSHOT === "1";

const out = (line = "") => appendFileSync(report, `${line}\n`);

// next-intl shows a missing message as its key ("Admin.nav.groups"). Any text on the
// page shaped like a key of one of our namespaces is a missing translation.
const NAMESPACES = Object.keys(en);
const KEY_PATTERN = new RegExp(
    `\\b(?:${NAMESPACES.join("|")})(?:\\.[A-Za-z0-9_]+)+\\b`,
    "g",
);

/** Untranslated message keys in the whole page (menu, header, dialogs included). */
async function rawMessageKeys(page: Page) {
    const text = await page.locator("body").innerText();
    return [...new Set(text.match(KEY_PATTERN) ?? [])].slice(0, 10);
}

/** Elements wider than the viewport, and text cut off by its box. */
async function layoutProblems(page: Page) {
    return page.evaluate(() => {
        const describe = (el: Element) => {
            const id = el.id ? `#${el.id}` : "";
            const cls =
                typeof el.className === "string" && el.className
                    ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}`
                    : "";
            const text = (el.textContent ?? "").trim().slice(0, 40);
            return `${el.tagName.toLowerCase()}${id}${cls} "${text}"`;
        };
        const doc = document.documentElement;
        const vw = doc.clientWidth;
        const wide: string[] = [];
        const clipped: string[] = [];
        for (const el of document.body.querySelectorAll("*")) {
            const style = getComputedStyle(el);
            if (style.display === "none" || style.visibility === "hidden")
                continue;
            const box = el.getBoundingClientRect();
            // Skip empty boxes and screen-reader-only text (1px or clipped away on
            // purpose, e.g. a skip link whose padding makes its box bigger).
            if (box.width <= 1 || box.height <= 1) continue;
            if (
                style.clip === "rect(0px, 0px, 0px, 0px)" ||
                style.clipPath === "inset(50%)"
            )
                continue;
            // Only the outermost culprit: skip children of an element already listed.
            if (
                box.right > vw + 1 &&
                !(el.parentElement && wide.includes(describe(el.parentElement)))
            )
                wide.push(describe(el));
            const hides =
                style.overflowX === "hidden" ||
                style.textOverflow === "ellipsis";
            if (
                hides &&
                el.scrollWidth > el.clientWidth + 1 &&
                el.childElementCount === 0
            )
                clipped.push(describe(el));
        }
        return {
            overflowPx: doc.scrollWidth - vw,
            wide: wide.slice(0, 5),
            clipped: clipped.slice(0, 5),
        };
    });
}

test("inspect", async ({ page, context, baseURL }, info) => {
    test.setTimeout(60_000 * paths.length);
    if (as) {
        if (!fakeUsers[as])
            throw new Error(
                `Unknown --as ${as}. One of: ${Object.keys(fakeUsers).join(", ")}`,
            );
        await signInAs(context, fakeUsers[as], baseURL!);
        if (process.env.UI_DARK === "1")
            await context.addCookies([
                { name: "vec_admin_theme", value: "dark", url: baseURL! },
            ]);
    }

    const consoleErrors: string[] = [];
    const badResponses: string[] = [];
    // React's dev-only profiling message, not a page problem (absent in a production build).
    const devNoise = /Failed to execute 'measure' on 'Performance'/;
    page.on("console", (m) => {
        if (m.type() === "error" && !devNoise.test(m.text()))
            consoleErrors.push(m.text().slice(0, 200));
    });
    page.on("pageerror", (e) => consoleErrors.push(e.message.slice(0, 200)));
    page.on("response", (r) => {
        if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`);
    });

    const vp = page.viewportSize();
    out(
        `# UI check: ${info.project.name} ${vp?.width}x${vp?.height}, as ${as ?? "(signed out)"}`,
    );

    let problems = 0;
    for (const path of paths) {
        consoleErrors.length = 0;
        badResponses.length = 0;
        const res = await page.goto(path);
        await page.waitForLoadState("networkidle");

        out();
        out(`## ${path}`);
        const finalPath =
            new URL(page.url()).pathname + new URL(page.url()).search;
        out(
            `status ${res?.status()}${finalPath !== path ? `, ended at ${finalPath}` : ""}; title "${await page.title()}"`,
        );

        const layout = await layoutProblems(page);
        const keys = await rawMessageKeys(page);
        const axe = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
        const serious = axe.violations.filter(
            (v) => v.impact === "serious" || v.impact === "critical",
        );

        const issues: string[] = [];
        if (layout.overflowPx > 0)
            issues.push(
                `horizontal scroll ${layout.overflowPx}px; too wide: ${layout.wide.join(" | ")}`,
            );
        if (keys.length) issues.push(`untranslated: ${keys.join(", ")}`);
        if (layout.clipped.length)
            issues.push(`text cut off: ${layout.clipped.join(" | ")}`);
        for (const v of serious)
            issues.push(
                `axe ${v.impact} ${v.id} (${v.nodes.length}): ${v.nodes[0]?.target.join(" ")}`,
            );
        for (const e of consoleErrors) issues.push(`console: ${e}`);
        for (const r of badResponses) issues.push(`response ${r}`);

        problems += issues.length;
        out(issues.length ? "problems:" : "problems: none");
        for (const i of issues) out(`- ${i}`);

        // The page as the accessibility tree sees it: roles, names, text. Much smaller
        // than a screenshot and enough to check content, labels and order.
        const root = page.locator("main").first();
        const tree = (await root.count())
            ? await root.ariaSnapshot()
            : await page.locator("body").ariaSnapshot();
        const lines = tree.split("\n");
        out(
            `content (${lines.length} lines${lines.length > maxLines ? `, first ${maxLines}; --full for all` : ""}):`,
        );
        out(lines.slice(0, maxLines).join("\n"));

        out(
            "DBG " +
                (await page.evaluate(
                    () =>
                        document.documentElement.className +
                        " | " +
                        getComputedStyle(document.body).backgroundColor,
                )),
        );
        if (screenshot) {
            mkdirSync("test-results/ui-inspect", { recursive: true });
            const file = `test-results/ui-inspect/${info.project.name}${path.replace(/[^a-z0-9]+/gi, "-")}.png`;
            await page.screenshot({ path: file, fullPage: true });
            out(`screenshot: ${file}`);
        }
    }
    out();
    out(problems ? `${problems} problem(s) found.` : "No problems found.");
});
