"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { DateField } from "@/components/admin/DateTimeFields";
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
import { sermonSchema, type SermonInput } from "@/lib/validation/content";
import type { ContentActionError } from "../posts/actions";
import { saveSermon } from "./actions";
import { fieldBits } from "./fieldBits";

/** Add a sermon (no sermonId) or change one. */
export function SermonForm({
    sermonId,
    defaults,
}: {
    sermonId?: string;
    defaults: SermonInput;
}) {
    const t = useTranslations("Sermons");
    const tc = useTranslations("Content");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [formError, setFormError] = useState<ContentActionError | null>(null);
    const [saved, setSaved] = useState(false);
    const {
        register,
        handleSubmit,
        control,
        reset,
        formState: { errors, isDirty },
    } = useForm<SermonInput>({
        resolver: zodResolver(sermonSchema),
        defaultValues: defaults,
    });
    const mode = useWatch({ control, name: "publishMode" });
    const { error, invalid } = fieldBits(errors, tc);

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        setSaved(false);
        startTransition(async () => {
            const res = await saveSermon(sermonId ?? null, values);
            if (!res.ok) return setFormError(res.error);
            if (sermonId) {
                reset(values);
                setSaved(true);
                router.refresh();
            } else {
                router.push("/admin/resources?tab=sermons&done=added");
            }
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={sermonId ? t("editForm") : t("addTitle")}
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
                                <Label htmlFor={`summary${lang}`}>
                                    {t("fields.summary")}
                                </Label>
                                <textarea
                                    id={`summary${lang}`}
                                    rows={4}
                                    maxLength={5000}
                                    className={`${NATIVE_FIELD} w-full py-2`}
                                    {...invalid(`summary${lang}`)}
                                    {...register(`summary${lang}`)}
                                />
                                {error(`summary${lang}`)}
                            </div>
                        </fieldset>
                    ))}
                    <p className="text-muted-foreground text-sm">
                        {tc("languageHint")}
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="preacher">
                                {t("fields.preacher")}
                            </Label>
                            <Input
                                id="preacher"
                                maxLength={120}
                                className="h-10"
                                {...invalid("preacher")}
                                {...register("preacher")}
                            />
                            {error("preacher")}
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="preachedOn">
                                {t("fields.preachedOn")}
                            </Label>
                            <DateField
                                control={control}
                                name="preachedOn"
                                id="preachedOn"
                                label={t("fields.preachedOn")}
                                {...invalid("preachedOn")}
                            />
                            {error("preachedOn")}
                        </div>
                    </div>
                    {(["videoUrl", "audioUrl"] as const).map((name) => (
                        <div key={name} className="flex flex-col gap-2">
                            <Label htmlFor={name}>{t(`fields.${name}`)}</Label>
                            <Input
                                id={name}
                                type="url"
                                inputMode="url"
                                placeholder="https://"
                                maxLength={500}
                                className="h-10"
                                {...invalid(name)}
                                {...register(name)}
                            />
                            {error(name)}
                        </div>
                    ))}
                </div>
                <div className={EDITOR_SIDE}>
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
                            {sermonId ? tc("save") : t("create")}
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}
