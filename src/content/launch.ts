// What still stops the public site from launching (002 plan D3): placeholders in messages or
// content, and no giving fund yet. Used by `pnpm check:launch` and, later, robots.txt (D4).
import type { Church } from "./church.ts";
import type { Fund } from "./giving.ts";
import { isPlaceholder } from "./placeholder.ts";

type Messages = { [key: string]: unknown };

function placeholderKeys(messages: Messages, prefix = ""): string[] {
    return Object.entries(messages).flatMap(([key, value]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        if (typeof value === "string") {
            return isPlaceholder(value) ? [path] : [];
        }
        return value && typeof value === "object"
            ? placeholderKeys(value as Messages, path)
            : [];
    });
}

export function launchProblems(input: {
    messages: Record<string, Messages>;
    church: Church;
    funds: Fund[];
}): string[] {
    const problems: string[] = [];
    for (const [locale, messages] of Object.entries(input.messages)) {
        for (const key of placeholderKeys(messages)) {
            problems.push(`messages/${locale}.json: ${key} has no content yet`);
        }
    }
    for (const field of ["address", "email", "phone"] as const) {
        if (isPlaceholder(input.church[field])) {
            problems.push(`src/content/church.ts: ${field} has no content yet`);
        }
    }
    if (!isPlaceholder(input.church.address) && !input.church.addressComplete) {
        problems.push(
            "src/content/church.ts: address is not complete (addressComplete is false)",
        );
    }
    if (input.church.serviceTimes.length === 0) {
        problems.push("src/content/church.ts: no service times");
    }
    if (input.funds.length === 0) {
        problems.push("src/content/giving.ts: no giving fund");
    }
    return problems;
}
