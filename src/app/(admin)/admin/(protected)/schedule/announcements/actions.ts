"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { contentBytesMatch } from "@/lib/content/files";
import {
    ANNOUNCEMENT_PATH,
    ANNOUNCEMENTS_BUCKET,
} from "@/lib/sermons/announcement-files";
import {
    readUploadedHead,
    removeUploaded,
    signedUpload,
} from "@/lib/storage/signed-upload";
import { createClient } from "@/lib/supabase/server";
import { sundaySchema } from "@/lib/validation/sermons";

type Failed = { ok: false; error: "forbidden" | "notFound" | "failed" };

/**
 * Step 1 of adding an image (sermons.manage): a new file name and a signed link the
 * browser uploads to. Nothing shows until addAnnouncement() has checked the file.
 */
export async function prepareAnnouncementUpload(): Promise<
    { ok: true; path: string; token: string } | Failed
> {
    await requirePermission("sermons.manage");
    const link = await signedUpload(
        await createClient(),
        ANNOUNCEMENTS_BUCKET,
        `${crypto.randomUUID()}.jpg`,
    );
    return link ? { ok: true, ...link } : { ok: false, error: "failed" };
}

/** Step 2 (sermons.manage): checks the image and puts it under its Sunday. */
export async function addAnnouncement(
    sunday: string,
    path: string,
): Promise<{ ok: true } | Failed> {
    await requirePermission("sermons.manage");
    if (!ANNOUNCEMENT_PATH.test(String(path)))
        return { ok: false, error: "failed" };
    const supabase = await createClient();
    const day = sundaySchema.safeParse(sunday);
    const file = await readUploadedHead(supabase, ANNOUNCEMENTS_BUCKET, path);
    if (day.success && file && contentBytesMatch("jpg", file.head)) {
        const { error } = await supabase
            .from("schedule_announcements")
            .insert({ sunday: day.data, file_path: path });
        if (!error) return { ok: true };
        console.error("Add announcement failed:", error.code ?? "unknown");
    }
    await removeUploaded(supabase, ANNOUNCEMENTS_BUCKET, [path]);
    return { ok: false, error: "failed" };
}

/** Deletes an image and its file (sermons.manage); the audit log keeps who and when. */
export async function deleteAnnouncement(
    id: string,
): Promise<{ ok: true } | Failed> {
    await requirePermission("sermons.manage");
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("schedule_announcements")
        .delete()
        .eq("id", id)
        .select("file_path");
    if (error) {
        console.error("Delete announcement failed:", error.code ?? "unknown");
        return { ok: false, error: "failed" };
    }
    if (!data.length) return { ok: false, error: "notFound" };
    await removeUploaded(supabase, ANNOUNCEMENTS_BUCKET, [data[0].file_path]);
    return { ok: true };
}
