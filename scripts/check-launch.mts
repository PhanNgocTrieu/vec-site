// Lists what still stops the public site from launching (002 plan D3): placeholders and no
// giving fund. Usage: pnpm check:launch. Must pass before launch (milestone A); CI only warns.
import { readFileSync } from "node:fs";
import { church } from "../src/content/church.ts";
import { funds } from "../src/content/giving.ts";
import { launchProblems } from "../src/content/launch.ts";

const read = (locale: string) =>
    JSON.parse(readFileSync(`messages/${locale}.json`, "utf8"));

const problems = launchProblems({
    messages: { en: read("en"), vi: read("vi") },
    church,
    funds,
});

if (problems.length) {
    for (const p of problems) console.error(`TODO  ${p}`);
    console.error(`\nNot ready to launch: ${problems.length} item(s) left.`);
    process.exit(1);
}
console.log("Ready to launch: no placeholders left, giving funds set.");
