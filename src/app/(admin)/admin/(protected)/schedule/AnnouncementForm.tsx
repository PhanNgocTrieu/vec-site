"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    ANNOUNCEMENTS_BUCKET,
    announcementSrc,
    MAX_ANNOUNCEMENT_BYTES,
} from "@/lib/sermons/announcement-files";
import { shrinkImage } from "@/lib/sermons/shrink-image";
import { uploadToSignedLink } from "@/lib/storage/upload-client";
import { cn } from "@/lib/utils";
import {
    ANNOUNCEMENT_MAX,
    announcementSchema,
    type AnnouncementInput,
} from "@/lib/validation/sermons";
import type { AnnouncementCard } from "./AnnouncementBoard";
import {
    prepareAnnouncementUpload,
    saveAnnouncement,
    type ImageChange,
} from "./announcements/actions";

/** Sends a chosen image; its new file name, or why not. */
async function upload(
    file: File,
): Promise<{ path: string } | { error: "badImage" | "failed" }> {
    const image = await shrinkImage(file);
    if (!image || image.size > MAX_ANNOUNCEMENT_BYTES)
        return { error: "badImage" };
    const link = await prepareAnnouncementUpload();
    if (!link.ok) return { error: "failed" };
    const sent = await uploadToSignedLink(
        ANNOUNCEMENTS_BUCKET,
        link,
        image,
        "image/jpeg",
    );
    return sent ? { path: link.path } : { error: "failed" };
}

/** The form of the popup that adds a card to a Sunday (`card` empty) or changes one. */
export function AnnouncementForm({
    sunday,
    day,
    card,
    onSending,
    onSaved,
}: {
    sunday: string;
    day: string;
    card?: AnnouncementCard;
    /** The popup stays open while this is true. */
    onSending: (sending: boolean) => void;
    onSaved: () => void;
}) {
    const t = useTranslations("SermonSchedule.announcements");
    const [file, setFile] = useState<File | null>(null);
    const [removed, setRemoved] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<AnnouncementInput>({
        resolver: zodResolver(announcementSchema),
        defaultValues: {
            title: card?.title ?? "",
            time: card?.time ?? "",
            location: card?.location ?? "",
            content: card?.content ?? "",
        },
    });

    const save = async (values: AnnouncementInput) => {
        let image: ImageChange = removed ? "none" : "keep";
        if (file) {
            const sent = await upload(file);
            if ("error" in sent) return sent.error;
            image = sent;
        } else if (!card) image = "none";
        const res = await saveAnnouncement(
            card ? { id: card.id } : { sunday },
            values,
            image,
        );
        return res.ok ? null : res.error;
    };
    const onSubmit = handleSubmit(async (values) => {
        setError(null);
        setSending(true);
        onSending(true);
        const refused = await save(values).catch(() => "failed");
        setSending(false);
        onSending(false);
        if (refused) setError(refused);
        else onSaved();
    });

    const field = (name: keyof AnnouncementInput) => {
        const id = `announcement-${name}`;
        const message = errors[name]?.message;
        const hint = name === "time";
        const props = {
            id,
            maxLength: ANNOUNCEMENT_MAX[name],
            "aria-invalid": message ? (true as const) : undefined,
            "aria-describedby": message
                ? `${id}-error`
                : hint
                  ? `${id}-hint`
                  : undefined,
            ...register(name),
        };
        return (
            <div className="flex flex-col gap-2">
                <Label htmlFor={id}>{t(`fields.${name}`)}</Label>
                {name === "content" ? (
                    <textarea
                        rows={5}
                        className={cn(NATIVE_FIELD, "w-full py-2")}
                        {...props}
                    />
                ) : (
                    <Input required={name === "title"} {...props} />
                )}
                {message ? (
                    <p id={`${id}-error`} className="text-destructive text-sm">
                        {t(`errors.${message}`)}
                    </p>
                ) : (
                    hint && (
                        <p
                            id={`${id}-hint`}
                            className="text-muted-foreground text-sm"
                        >
                            {t("timeHint")}
                        </p>
                    )
                )}
            </div>
        );
    };
    const heading = card ? t("edit") : t("add");

    return (
        <>
            <DialogHeader>
                <DialogTitle>
                    {t("onDay", { action: heading, day })}
                </DialogTitle>
            </DialogHeader>
            <form
                onSubmit={onSubmit}
                noValidate
                aria-label={heading}
                className="flex flex-col gap-4"
            >
                {error && (
                    <p
                        role="alert"
                        className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                    >
                        {t(`errors.${error}`)}
                    </p>
                )}
                {field("title")}
                {field("time")}
                {field("location")}
                {field("content")}
                <div className="flex flex-col gap-2">
                    <Label htmlFor="announcement-image">
                        {t("fields.image")}
                    </Label>
                    {card?.path && !removed && !file && (
                        <div className="flex items-center gap-3">
                            {/* A private image from our own route: next/image would add nothing. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={announcementSrc(card.id, card.path)}
                                alt={card.title}
                                className="border-line h-20 w-28 rounded-md border object-contain"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setRemoved(true)}
                            >
                                {t("removeImage")}
                            </Button>
                        </div>
                    )}
                    <Input
                        id="announcement-image"
                        type="file"
                        accept="image/*"
                        className="h-auto py-2"
                        onChange={(e) => {
                            setError(null);
                            setFile(e.target.files?.[0] ?? null);
                        }}
                    />
                </div>
                <DialogFooter>
                    <Button type="submit" pending={sending}>
                        {t("save")}
                    </Button>
                </DialogFooter>
            </form>
        </>
    );
}
