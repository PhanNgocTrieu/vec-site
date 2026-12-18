"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { prepareContentUpload } from "@/lib/content/actions";
import {
    CONTENT_BUCKET,
    contentFileSrc,
    contentTypeOf,
    FOLDER_ACCEPT,
    MIME,
    type ContentFolder,
} from "@/lib/content/files";
import { uploadToSignedLink } from "@/lib/storage/upload-client";
import { cn } from "@/lib/utils";

/**
 * An image (posts, ministries) or a PDF (books) of a content item: shown, replaced or
 * removed. A chosen file uploads at once; the form saves its path with the rest and the
 * server checks the file then.
 */
export function ContentFileField({
    folder,
    label,
    hint,
    value,
    fileName,
    onChange,
}: {
    folder: ContentFolder;
    label: string;
    hint: string;
    value: string | null;
    /** Books: the original name, shown instead of a preview. */
    fileName?: string | null;
    onChange: (path: string | null, fileName: string | null) => void;
}) {
    const t = useTranslations("Content");
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setError(null);
        startTransition(async () => {
            const link = await prepareContentUpload(
                folder,
                file.name,
                file.size,
            );
            if (!link.ok) return setError(t(`fileErrors.${link.error}`));
            const type = contentTypeOf(file.name)!;
            const done = await uploadToSignedLink(
                CONTENT_BUCKET,
                link,
                file,
                MIME[type],
            );
            if (!done) return setError(t("fileErrors.failed"));
            onChange(link.path, file.name);
        });
    };

    return (
        <div className="flex flex-col gap-2">
            <span id={`${id}-label`} className="text-sm font-medium">
                {label}
            </span>
            {value &&
                (folder === "books" ? (
                    <a
                        href={`${contentFileSrc(value)}?name=${encodeURIComponent(fileName ?? "book.pdf")}`}
                        className="text-heading text-sm break-all underline underline-offset-4"
                    >
                        {fileName ?? t("file")}
                    </a>
                ) : (
                    // A private image from our own route: next/image would add nothing.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={contentFileSrc(value)}
                        alt={t("imagePreview")}
                        className="border-line max-h-48 w-auto self-start rounded-md border object-contain"
                    />
                ))}
            <div className="flex flex-wrap gap-2">
                <input
                    id={`${id}-file`}
                    type="file"
                    accept={FOLDER_ACCEPT[folder]}
                    className="peer sr-only"
                    aria-labelledby={`${id}-label ${id}-choose`}
                    aria-describedby={`${id}-hint`}
                    disabled={pending}
                    onChange={choose}
                />
                <label
                    id={`${id}-choose`}
                    htmlFor={`${id}-file`}
                    className={cn(
                        buttonVariants({ variant: "outline", size: "lg" }),
                        "peer-focus-visible:ring-ring h-10 cursor-pointer px-4 peer-focus-visible:ring-2",
                        pending && "pointer-events-none opacity-50",
                    )}
                >
                    {pending
                        ? t("uploading")
                        : value
                          ? t("replace")
                          : t("choose")}
                </label>
                {value && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="lg"
                        className="h-10 px-4"
                        onClick={() => onChange(null, null)}
                    >
                        {t("removeFile")}
                    </Button>
                )}
            </div>
            <p id={`${id}-hint`} className="text-muted-foreground text-sm">
                {hint}
            </p>
            {error && (
                <p role="alert" className="text-destructive text-sm">
                    {error}
                </p>
            )}
        </div>
    );
}
