"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
    ANNOUNCEMENT_MAX_SIDE,
    ANNOUNCEMENTS_BUCKET,
    MAX_ANNOUNCEMENT_BYTES,
} from "@/lib/sermons/announcement-files";
import { uploadToSignedLink } from "@/lib/storage/upload-client";
import {
    addAnnouncement,
    prepareAnnouncementUpload,
} from "./announcements/actions";

/**
 * Shrinks an image to a JPEG in the browser: photos and posters of several MB send and
 * show quickly, and the place a photo was taken is not kept. Null when the browser
 * cannot read the file.
 */
async function shrinkImage(file: File): Promise<Blob | null> {
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(
            1,
            ANNOUNCEMENT_MAX_SIDE / Math.max(bitmap.width, bitmap.height),
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) return null;
        // JPEG has no transparency: see-through parts become white, not black.
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        return await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.88),
        );
    } catch {
        return null;
    }
}

/** One image to its Sunday; false when it could not be added. */
async function send(sunday: string, file: File): Promise<boolean> {
    const image = await shrinkImage(file);
    if (!image || image.size > MAX_ANNOUNCEMENT_BYTES) return false;
    const link = await prepareAnnouncementUpload();
    if (!link.ok) return false;
    if (
        !(await uploadToSignedLink(
            ANNOUNCEMENTS_BUCKET,
            link,
            image,
            "image/jpeg",
        ))
    )
        return false;
    return (await addAnnouncement(sunday, link.path)).ok;
}

/** The "+" of the announcements: one or more images for a Sunday of the month shown. */
export function AddAnnouncements({
    month,
    sundays,
    defaultSunday,
}: {
    month: string;
    sundays: { value: string; label: string }[];
    defaultSunday: string;
}) {
    const t = useTranslations("SermonSchedule.announcements");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [sunday, setSunday] = useState(defaultSunday);
    const [files, setFiles] = useState<File[]>([]);
    const [error, setError] = useState<string | null>(null);
    // Only while the images are being sent, not while the page then reloads its list.
    const [sending, setSending] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (files.length === 0) return setError(t("errors.fileRequired"));
        setError(null);
        setSending(true);
        const refused: File[] = [];
        // One after the other, so they keep the order they were chosen in.
        for (const file of files) {
            const added = await send(sunday, file).catch(() => false);
            if (!added) refused.push(file);
        }
        setSending(false);
        if (refused.length === 0) {
            setOpen(false);
            setFiles([]);
            router.push(
                `/admin/schedule?month=${month}&done=announcementAdded`,
            );
            return;
        }
        // The others are in: only the refused ones are sent again.
        setFiles(refused);
        setError(
            t("errors.refused", {
                files: refused.map((f) => f.name).join(", "),
            }),
        );
        router.refresh();
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (sending) return;
                setOpen(next);
                setError(null);
                setFiles([]);
                setSunday(defaultSunday);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    type="button"
                    size="icon"
                    aria-label={t("add")}
                    title={t("add")}
                >
                    <Plus aria-hidden />
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t("close")} aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("add")}</DialogTitle>
                </DialogHeader>
                <form
                    onSubmit={submit}
                    noValidate
                    aria-label={t("add")}
                    className="flex flex-col gap-4"
                >
                    {error && (
                        <p
                            role="alert"
                            className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm break-words"
                        >
                            {error}
                        </p>
                    )}
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="announcement-sunday">
                            {t("sunday")}
                        </Label>
                        <NativeSelect
                            id="announcement-sunday"
                            className="w-full"
                            value={sunday}
                            onChange={(e) => setSunday(e.target.value)}
                        >
                            {sundays.map((s) => (
                                <option key={s.value} value={s.value}>
                                    {s.label}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="announcement-files">
                            {t("images")}
                        </Label>
                        <Input
                            id="announcement-files"
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={sending}
                            aria-describedby="announcement-files-hint"
                            className="h-auto py-2"
                            onChange={(e) => {
                                setError(null);
                                setFiles([...(e.target.files ?? [])]);
                            }}
                        />
                        <p
                            id="announcement-files-hint"
                            className="text-muted-foreground text-sm"
                        >
                            {t("imagesHint")}
                        </p>
                    </div>
                    <DialogFooter>
                        <Button type="submit" pending={sending}>
                            {t("upload")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
