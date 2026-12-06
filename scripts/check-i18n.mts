// Checks messages/*.json against messages/en.json. Usage: pnpm check:i18n
// Fails on keys that exist only in a translation, and on untranslated keys of the public site
// (002 plan D2); warns on other untranslated keys (admin: English is shown).
import { readdirSync, readFileSync } from "node:fs";
import { compareMessages, isPublicKey } from "./i18n-keys.mts";

const dir = "messages";
const source = JSON.parse(readFileSync(`${dir}/en.json`, "utf8"));
let failed = false;

for (const file of readdirSync(dir).filter(
    (f) => f.endsWith(".json") && f !== "en.json",
)) {
    const translation = JSON.parse(readFileSync(`${dir}/${file}`, "utf8"));
    const { extra, missing } = compareMessages(source, translation);

    for (const key of extra) {
        console.error(`ERROR ${file}: "${key}" is not in en.json`);
        failed = true;
    }
    for (const key of missing) {
        if (isPublicKey(key)) {
            console.error(
                `ERROR ${file}: "${key}" is not translated (public pages need both languages)`,
            );
            failed = true;
        } else {
            console.warn(
                `WARN  ${file}: "${key}" is not translated (English is shown)`,
            );
        }
    }
    if (extra.length === 0 && missing.length === 0) {
        console.log(`OK    ${file}`);
    }
}

process.exit(failed ? 1 : 0);
