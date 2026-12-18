import { z } from "zod";
import { fromTimeInput, isTimeInput, toTimeInput } from "@/lib/events/time";

// When content goes on the public site (decision 22): never (draft), now, or at a time
// (scheduled). Stored as one publish_at column; times are typed in Vietnam time.

export const PUBLISH_MODES = ["draft", "now", "at"] as const;
export type PublishMode = (typeof PUBLISH_MODES)[number];
export type PublishState = "draft" | "scheduled" | "published";

export const publishFields = {
    publishMode: z.enum(PUBLISH_MODES),
    publishAt: z.string().trim(),
};

/** Refine for a schema with publishFields: a time is needed to schedule. */
export const publishTimeValid = (v: {
    publishMode: PublishMode;
    publishAt: string;
}) => v.publishMode !== "at" || isTimeInput(v.publishAt);

/** The publish_at column from the form; "now" keeps an earlier publish time. */
export function publishAtFrom(
    v: { publishMode: PublishMode; publishAt: string },
    current: string | null,
    now = new Date(),
): string | null {
    if (v.publishMode === "draft") return null;
    if (v.publishMode === "at") return fromTimeInput(v.publishAt);
    return current && new Date(current) <= now ? current : now.toISOString();
}

export function publishState(
    publishAt: string | null,
    now = new Date(),
): PublishState {
    if (!publishAt) return "draft";
    return new Date(publishAt) > now ? "scheduled" : "published";
}

/** Form values for a stored publish_at. */
export function publishDefaults(publishAt: string | null, now = new Date()) {
    const state = publishState(publishAt, now);
    return {
        publishMode: (state === "draft"
            ? "draft"
            : state === "scheduled"
              ? "at"
              : "now") as PublishMode,
        publishAt: state === "scheduled" ? toTimeInput(publishAt!) : "",
    };
}
