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
import { NativeSelect } from "@/components/ui/native-select";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    POST_KINDS,
    postSchema,
    type PostInput,
} from "@/lib/validation/content";
import { savePost, type ContentActionError } from "./actions";

/** Write a post (no postId) or change one: kind, titles and text in both languages,
 * cover image, when it goes on the public site. */
export function PostForm({
    postId,
    defaults,
}: {
    postId?: string;
    defaults: PostInput;
}) {
    const t = useTranslations("Posts");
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
    } = useForm<PostInput>({
        resolver: zodResolver(postSchema),
        defaultValues: defaults,
    });
    const mode = useWatch({ control, name: "publishMode" });
    const cover = useWatch({ control, name: "coverPath" });

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        setSaved(false);
        startTransition(async () => {
            const res = await savePost(postId ?? null, values);
            if (!res.ok) return setFormError(res.error);
            if (postId) {
                reset(values);
                setSaved(true);
                router.refresh();
            } else {
                router.push("/admin/posts?done=added");
            }
        });
    });

    const error = (name: keyof PostInput) =>
        errors[name]?.message && (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {tc(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof PostInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${name}-error`,
              }
            : {};

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={postId ? t("editForm") : t("addTitle")}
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
                    {(["Vi", "En"] as const).map((lang) => (
                        <fieldset
                            key={lang}
                            className="border-line flex flex-col gap-3 rounded-md border p-4"
                        >
                            <legend className="px-1 text-sm font-semibold">
                                {tc(`languages.${lang}`)}
                            </legend>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor={`title${lang}`}>
                                    {t("fields.title")}
                                </Label>
                                <Input
                                    id={`title${lang}`}
                                    maxLength={200}
                                    className="h-10"
                                    {...invalid(`title${lang}`)}
                                    {...register(`title${lang}`)}
                                />
                                {error(`title${lang}`)}
                            </div>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor={`body${lang}`}>
                                    {t("fields.body")}
                                </Label>
                                <textarea
                                    id={`body${lang}`}
                                    rows={8}
                                    maxLength={20000}
                                    className={`${NATIVE_FIELD} w-full py-2`}
                                    {...invalid(`body${lang}`)}
                                    {...register(`body${lang}`)}
                                />
                                {error(`body${lang}`)}
                            </div>
                        </fieldset>
                    ))}
                    <p className="text-muted-foreground text-sm">
                        {tc("languageHint")}
                    </p>
                </div>
                <div className={EDITOR_SIDE}>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="kind">{t("fields.kind")}</Label>
                        <NativeSelect
                            id="kind"
                            className="w-full"
                            {...register("kind")}
                        >
                            {POST_KINDS.map((k) => (
                                <option key={k} value={k}>
                                    {t(`kinds.${k}`)}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                    <ContentFileField
                        folder="posts"
                        label={t("fields.cover")}
                        hint={tc("imageHint")}
                        value={cover}
                        onChange={(path) =>
                            setValue("coverPath", path, { shouldDirty: true })
                        }
                    />
                    <PublishFields
                        mode={mode}
                        modeField={register("publishMode")}
                        control={control}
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
                            {postId ? tc("save") : t("create")}
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}
