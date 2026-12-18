"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { cn } from "@/lib/utils";
import { AVATAR_SIZE, avatarSrc } from "@/lib/users/avatar";
import { removeAvatar, updateAvatar, type AvatarResult } from "./actions";

type Status = "saved" | "removed" | "unreadable" | "invalid" | "failed";

/**
 * Crops the middle square of a photo and shrinks it to a small JPEG in the browser, so
 * a phone photo of several MB uploads as a few dozen KB. Null when the browser cannot
 * read the file (not an image, or a format it does not decode).
 */
async function shrinkPhoto(file: File): Promise<Blob | null> {
    try {
        const bitmap = await createImageBitmap(file);
        const side = Math.min(bitmap.width, bitmap.height);
        const canvas = document.createElement("canvas");
        canvas.width = AVATAR_SIZE;
        canvas.height = AVATAR_SIZE;
        const context = canvas.getContext("2d");
        if (!context || side === 0) return null;
        context.drawImage(
            bitmap,
            (bitmap.width - side) / 2,
            (bitmap.height - side) / 2,
            side,
            side,
            0,
            0,
            AVATAR_SIZE,
            AVATAR_SIZE,
        );
        bitmap.close();
        return await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.85),
        );
    } catch {
        return null;
    }
}

/** My photo on Personal information (spec 3.7): choose one, or remove it. */
export function AvatarForm({
    userId,
    fullName,
    avatarPath,
}: {
    userId: string;
    fullName: string;
    avatarPath: string | null;
}) {
    const t = useTranslations("Account.avatar");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [path, setPath] = useState(avatarPath);
    const [status, setStatus] = useState<Status | null>(null);

    const done = (res: AvatarResult, success: Status) => {
        if (res.ok) {
            setPath(res.path);
            setStatus(success);
            // The header shows the photo too.
            router.refresh();
        } else {
            setStatus(res.error);
        }
    };

    const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setStatus(null);
        startTransition(async () => {
            const photo = await shrinkPhoto(file);
            if (!photo) {
                setStatus("unreadable");
                return;
            }
            const form = new FormData();
            form.append("photo", photo, "photo.jpg");
            done(await updateAvatar(form), "saved");
        });
    };

    const remove = () => {
        setStatus(null);
        startTransition(async () => done(await removeAvatar(), "removed"));
    };

    const success = status === "saved" || status === "removed";

    return (
        <section
            aria-labelledby="avatar-heading"
            className="flex flex-col gap-3"
        >
            <h3 id="avatar-heading" className="text-base font-semibold">
                {t("heading")}
            </h3>
            <div className="flex flex-wrap items-center gap-4">
                <InitialsAvatar
                    id={userId}
                    name={fullName}
                    size="xl"
                    src={avatarSrc(path)}
                />
                <div className="flex flex-wrap gap-2">
                    <input
                        id="avatar-file"
                        type="file"
                        accept="image/*"
                        className="peer sr-only"
                        disabled={pending}
                        onChange={choose}
                    />
                    <label
                        htmlFor="avatar-file"
                        aria-disabled={pending || undefined}
                        className={cn(
                            buttonVariants({ variant: "outline", size: "lg" }),
                            "peer-focus-visible:ring-ring h-10 cursor-pointer px-4 peer-focus-visible:ring-2",
                            pending && "pointer-events-none opacity-50",
                        )}
                    >
                        {path ? t("change") : t("choose")}
                    </label>
                    {path && (
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="lg"
                                    className="h-10 px-4"
                                    disabled={pending}
                                >
                                    {t("remove")}
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>
                                        {t("confirmTitle")}
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                        {t("confirmText")}
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>
                                        {t("cancel")}
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                        variant="destructive"
                                        onClick={remove}
                                    >
                                        {t("confirmRemove")}
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    )}
                </div>
            </div>
            <p className="text-muted-foreground text-sm">{t("hint")}</p>
            {status && (
                <p
                    role={success ? "status" : "alert"}
                    className={cn(
                        "rounded-md p-3 text-sm",
                        success
                            ? "bg-success-bg text-success-fg"
                            : "bg-danger-bg text-danger-fg",
                    )}
                >
                    {success ? t(status) : t(`errors.${status}`)}
                </p>
            )}
        </section>
    );
}
