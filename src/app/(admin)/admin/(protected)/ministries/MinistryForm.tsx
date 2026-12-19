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
import { ministrySchema, type MinistryInput } from "@/lib/validation/content";
import type { ContentActionError } from "../posts/actions";
import { saveMinistry } from "./actions";

/** Add a ministry (no ministryId) or change one. */
export function MinistryForm({
    ministryId,
    defaults,
    departments,
}: {
    ministryId?: string;
    defaults: MinistryInput;
    departments: { value: string; label: string }[];
}) {
    const t = useTranslations("Ministries");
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
    } = useForm<MinistryInput>({
        resolver: zodResolver(ministrySchema),
        defaultValues: defaults,
    });
    const mode = useWatch({ control, name: "publishMode" });
    const image = useWatch({ control, name: "imagePath" });

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        setSaved(false);
        startTransition(async () => {
            const res = await saveMinistry(ministryId ?? null, values);
            if (!res.ok) return setFormError(res.error);
            if (ministryId) {
                reset(values);
                setSaved(true);
                router.refresh();
            } else {
                router.push("/admin/ministries?done=added");
            }
        });
    });

    const error = (name: keyof MinistryInput) =>
        errors[name]?.message && (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {tc(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof MinistryInput) =>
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
            aria-label={ministryId ? t("editForm") : t("addTitle")}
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
                                <Label htmlFor={`name${lang}`}>
                                    {t("fields.name")}
                                </Label>
                                <Input
                                    id={`name${lang}`}
                                    maxLength={120}
                                    className="h-10"
                                    {...invalid(`name${lang}`)}
                                    {...register(`name${lang}`)}
                                />
                                {error(`name${lang}`)}
                            </div>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor={`description${lang}`}>
                                    {t("fields.description")}
                                </Label>
                                <textarea
                                    id={`description${lang}`}
                                    rows={5}
                                    maxLength={5000}
                                    className={`${NATIVE_FIELD} w-full py-2`}
                                    {...invalid(`description${lang}`)}
                                    {...register(`description${lang}`)}
                                />
                                {error(`description${lang}`)}
                            </div>
                        </fieldset>
                    ))}
                </div>
                <div className={EDITOR_SIDE}>
                    <div className="flex flex-col gap-4">
                        <div className="flex min-w-0 flex-col gap-2">
                            <Label htmlFor="groupId">
                                {t("fields.department")}
                            </Label>
                            <NativeSelect
                                id="groupId"
                                className="w-full"
                                aria-describedby="groupId-hint"
                                {...register("groupId")}
                            >
                                <option value="">{t("noDepartment")}</option>
                                {departments.map((d) => (
                                    <option key={d.value} value={d.value}>
                                        {d.label}
                                    </option>
                                ))}
                            </NativeSelect>
                            <p
                                id="groupId-hint"
                                className="text-muted-foreground text-sm"
                            >
                                {t("departmentHint")}
                            </p>
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="sortOrder">
                                {t("fields.sortOrder")}
                            </Label>
                            <Input
                                id="sortOrder"
                                inputMode="numeric"
                                className="h-10"
                                {...invalid("sortOrder")}
                                {...register("sortOrder")}
                            />
                            {error("sortOrder")}
                        </div>
                    </div>
                    <ContentFileField
                        folder="ministries"
                        label={t("fields.image")}
                        hint={tc("imageHint")}
                        value={image}
                        onChange={(path) =>
                            setValue("imagePath", path, { shouldDirty: true })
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
                            {ministryId ? tc("save") : t("create")}
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}
