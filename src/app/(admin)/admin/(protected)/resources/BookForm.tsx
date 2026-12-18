"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ContentFileField } from "@/components/admin/content/ContentFileField";
import {
    EDITOR_GRID,
    EDITOR_MAIN,
    EDITOR_SIDE,
} from "@/components/admin/content/editor-layout";
import { PublishFields } from "@/components/admin/content/PublishFields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { bookSchema, type BookInput } from "@/lib/validation/content";
import type { ContentActionError } from "../posts/actions";
import { saveBook } from "./actions";
import { fieldBits } from "./fieldBits";

/** Add a book (no bookId) or change one: a link, a PDF, or both. */
export function BookForm({
    bookId,
    defaults,
}: {
    bookId?: string;
    defaults: BookInput;
}) {
    const t = useTranslations("Books");
    const tc = useTranslations("Content");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [formError, setFormError] = useState<ContentActionError | null>(null);
    const [saved, setSaved] = useState(false);
    const {
        register,
        handleSubmit,
        control,
        setValue,
        reset,
        formState: { errors, isDirty },
    } = useForm<BookInput>({
        resolver: zodResolver(bookSchema),
        defaultValues: defaults,
    });
    const mode = useWatch({ control, name: "publishMode" });
    const filePath = useWatch({ control, name: "filePath" });
    const fileName = useWatch({ control, name: "fileName" });
    const { error, invalid } = fieldBits(errors, tc);

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        setSaved(false);
        startTransition(async () => {
            const res = await saveBook(bookId ?? null, values);
            if (!res.ok) return setFormError(res.error);
            if (bookId) {
                reset(values);
                setSaved(true);
                router.refresh();
            } else {
                router.push("/admin/resources?tab=books&done=added");
            }
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={bookId ? t("editForm") : t("addTitle")}
            className="flex flex-col gap-4"
        >
            {formError && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {tc(`errors.${formError}`)}
                </p>
            )}
            {saved && !isDirty && (
                <p
                    role="status"
                    className="bg-success-bg text-success-fg rounded-md p-3 text-sm"
                >
                    {tc("saved")}
                </p>
            )}
            <div className={EDITOR_GRID}>
                <div className={EDITOR_MAIN}>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="title">{t("fields.title")}</Label>
                            <Input
                                id="title"
                                maxLength={200}
                                className="h-10"
                                {...invalid("title")}
                                {...register("title")}
                            />
                            {error("title")}
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="author">{t("fields.author")}</Label>
                            <Input
                                id="author"
                                maxLength={120}
                                className="h-10"
                                {...invalid("author")}
                                {...register("author")}
                            />
                            {error("author")}
                        </div>
                    </div>
                    {(["Vi", "En"] as const).map((lang) => (
                        <div key={lang} className="flex flex-col gap-2">
                            <Label htmlFor={`description${lang}`}>
                                {t("fields.description", {
                                    language: tc(`languages.${lang}`),
                                })}
                            </Label>
                            <textarea
                                id={`description${lang}`}
                                rows={4}
                                maxLength={5000}
                                className={`${NATIVE_FIELD} w-full py-2`}
                                {...invalid(`description${lang}`)}
                                {...register(`description${lang}`)}
                            />
                            {error(`description${lang}`)}
                        </div>
                    ))}
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="linkUrl">{t("fields.link")}</Label>
                        <Input
                            id="linkUrl"
                            type="url"
                            inputMode="url"
                            placeholder="https://"
                            maxLength={500}
                            className="h-10"
                            {...invalid("linkUrl")}
                            {...register("linkUrl")}
                        />
                        {error("linkUrl")}
                    </div>
                </div>
                <div className={EDITOR_SIDE}>
                    <ContentFileField
                        folder="books"
                        label={t("fields.file")}
                        hint={tc("bookHint")}
                        value={filePath}
                        fileName={fileName}
                        onChange={(path, name) => {
                            setValue("filePath", path, { shouldDirty: true });
                            setValue("fileName", name, { shouldDirty: true });
                        }}
                    />
                    <PublishFields
                        mode={mode}
                        modeField={register("publishMode")}
                        atField={register("publishAt")}
                        atError={
                            errors.publishAt?.message &&
                            tc(`errors.${errors.publishAt.message}`)
                        }
                    />
                    <div>
                        <Button
                            type="submit"
                            size="lg"
                            className="h-11 w-full px-4"
                            pending={pending}
                        >
                            {bookId ? tc("save") : t("create")}
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}
