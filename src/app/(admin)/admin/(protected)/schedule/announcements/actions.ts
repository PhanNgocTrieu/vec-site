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
import {
    announcementSchema,
    sundaySchema,
    type AnnouncementInput,
} from "@/lib/validation/sermons";

type Failed = {
    ok: false;
    error: "invalid" | "badImage" | "notFound" | "failed";
};
export type AnnouncementResult = { ok: true } | Failed;

/** What happens to a card's image on save: a new upload, none, or the one it has. */
export type ImageChange = { path: string } | "none" | "keep";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const isUuid = (id: string) => z.uuid().safeParse(id).success;
const newPath = () => `${crypto.randomUUID()}.jpg`;

function failure(code: string | undefined, context: string): Failed {
    console.error(`${context} announcement failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/**
 * Step 1 of adding an image (sermons.manage): a new file name and a signed link the
 * browser uploads to. Nothing points to it until the card is saved.
 */
export async function prepareAnnouncementUpload(): Promise<
    { ok: true; path: string; token: string } | Failed
> {
    await requirePermission("sermons.manage");
    const link = await signedUpload(
        await createClient(),
        ANNOUNCEMENTS_BUCKET,
        newPath(),
    );
    return link ? { ok: true, ...link } : { ok: false, error: "failed" };
}

/** Whether an uploaded file is there and really a JPEG. */
async function isUploadedJpeg(supabase: Supabase, path: string) {
    const file = await readUploadedHead(supabase, ANNOUNCEMENTS_BUCKET, path);
    return file !== null && contentBytesMatch("jpg", file.head);
}

/**
 * Adds a card to a Sunday, or changes one (sermons.manage). An image that was replaced or
 * removed is deleted; so is a new one when the card is refused.
 */
export async function saveAnnouncement(
    target: { sunday: string } | { id: string },
    input: AnnouncementInput,
    image: ImageChange,
): Promise<AnnouncementResult> {
    await requirePermission("sermons.manage");
    const upload = typeof image === "object" ? String(image.path) : null;
    if (upload !== null && !ANNOUNCEMENT_PATH.test(upload))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const refuse = async (refused: Failed): Promise<Failed> => {
        if (upload)
            await removeUploaded(supabase, ANNOUNCEMENTS_BUCKET, [upload]);
        return refused;
    };
    const parsed = announcementSchema.safeParse(input);
    if (!parsed.success) return refuse({ ok: false, error: "invalid" });
    if (upload && !(await isUploadedJpeg(supabase, upload)))
        return refuse({ ok: false, error: "badImage" });
    const card = {
        title: parsed.data.title,
        time_text: parsed.data.time || null,
        location: parsed.data.location || null,
        content: parsed.data.content || null,
        // undefined leaves the column as it is.
        file_path: image === "keep" ? undefined : upload,
    };

    if ("sunday" in target) {
        const sunday = sundaySchema.safeParse(target.sunday);
        if (!sunday.success) return refuse({ ok: false, error: "invalid" });
        const { error } = await supabase
            .from("schedule_announcements")
            .insert({ ...card, sunday: sunday.data });
        return error ? refuse(failure(error.code, "Add")) : { ok: true };
    }

    if (!isUuid(target.id)) return refuse({ ok: false, error: "notFound" });
    const { data: before } = await supabase
        .from("schedule_announcements")
        .select("file_path")
        .eq("id", target.id)
        .maybeSingle();
    const { data, error } = await supabase
        .from("schedule_announcements")
        .update(card)
        .eq("id", target.id)
        .select("id");
    if (error) return refuse(failure(error.code, "Change"));
    if (!data.length) return refuse({ ok: false, error: "notFound" });
    if (image !== "keep" && before?.file_path)
        await removeUploaded(supabase, ANNOUNCEMENTS_BUCKET, [
            before.file_path,
        ]);
    return { ok: true };
}

/** Moves a card to another Sunday (sermons.manage). */
export async function moveAnnouncement(
    id: string,
    sunday: string,
): Promise<AnnouncementResult> {
    await requirePermission("sermons.manage");
    const day = sundaySchema.safeParse(sunday);
    if (!isUuid(id) || !day.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("schedule_announcements")
        .update({ sunday: day.data })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Move");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/**
 * Copies a card to another Sunday (sermons.manage). The copy has its own image file, so
 * changing or deleting one card never touches the other.
 */
export async function copyAnnouncement(
    id: string,
    sunday: string,
): Promise<AnnouncementResult> {
    await requirePermission("sermons.manage");
    const day = sundaySchema.safeParse(sunday);
    if (!isUuid(id) || !day.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data: card, error: readError } = await supabase
        .from("schedule_announcements")
        .select("title, time_text, location, content, file_path")
        .eq("id", id)
        .maybeSingle();
    if (readError) return failure(readError.code, "Copy");
    if (!card) return { ok: false, error: "notFound" };
    const path = card.file_path && newPath();
    if (card.file_path && path) {
        const { error } = await supabase.storage
            .from(ANNOUNCEMENTS_BUCKET)
            .copy(card.file_path, path);
        if (error) return failure("image", "Copy");
    }
    const { error } = await supabase
        .from("schedule_announcements")
        .insert({ ...card, file_path: path, sunday: day.data });
    if (!error) return { ok: true };
    if (path) await removeUploaded(supabase, ANNOUNCEMENTS_BUCKET, [path]);
    return failure(error.code, "Copy");
}

/** Deletes a card and its image (sermons.manage); the audit log keeps who and when. */
export async function deleteAnnouncement(
    id: string,
): Promise<AnnouncementResult> {
    await requirePermission("sermons.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("schedule_announcements")
        .delete()
        .eq("id", id)
        .select("file_path");
    if (error) return failure(error.code, "Delete");
    if (!data.length) return { ok: false, error: "notFound" };
    if (data[0].file_path)
        await removeUploaded(supabase, ANNOUNCEMENTS_BUCKET, [
            data[0].file_path,
        ]);
    return { ok: true };
}
