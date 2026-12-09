import { z } from "zod";

// Matches the check on public.group_comments (migration group_comments).
export const COMMENT_MAX = 2000;

/**
 * A group comment (004 US12), shared by the browser form and the server actions. Error
 * messages are keys under `GroupComments.errors` in messages/*.json.
 */
export const groupCommentSchema = z.object({
    body: z.string().trim().min(1, "empty").max(COMMENT_MAX, "tooLong"),
});

export type GroupCommentInput = z.input<typeof groupCommentSchema>;
