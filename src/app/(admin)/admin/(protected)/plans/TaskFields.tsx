"use client";

import { useTranslations } from "next-intl";
import type { Control, UseFormRegister, FieldErrors } from "react-hook-form";
import { DateField } from "@/components/admin/DateTimeFields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import {
    PLAN_DESCRIPTION_MAX,
    TASK_TITLE_MAX,
    type TaskInput,
} from "@/lib/validation/plans";

type Choice = { value: string; label: string };

/** The fields of a task, for adding one and for editing one: a title, a description, a
 *  deadline and the PIC (the last two optional). */
export function TaskFields({
    id,
    register,
    control,
    errors,
    pics,
}: {
    id: string;
    register: UseFormRegister<TaskInput>;
    control: Control<TaskInput>;
    errors: FieldErrors<TaskInput>;
    pics: Choice[];
}) {
    const t = useTranslations("Plans");
    const error = (name: keyof TaskInput) =>
        errors[name]?.message && (
            <p className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    return (
        <>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-title`}>{t("task.title")}</Label>
                <Input
                    id={`${id}-title`}
                    maxLength={TASK_TITLE_MAX}
                    className="h-10"
                    aria-invalid={errors.title ? true : undefined}
                    {...register("title")}
                />
                {error("title")}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-description`}>
                    {t("task.description")}
                </Label>
                <textarea
                    id={`${id}-description`}
                    rows={3}
                    maxLength={PLAN_DESCRIPTION_MAX}
                    className={cn(NATIVE_FIELD, "min-h-20 w-full py-2")}
                    {...register("description")}
                />
                {error("description")}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${id}-deadline`}>
                        {t("task.deadline")}
                    </Label>
                    <DateField
                        control={control}
                        name="deadline"
                        id={`${id}-deadline`}
                        label={t("task.deadline")}
                    />
                    {error("deadline")}
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${id}-pic`}>{t("task.pic")}</Label>
                    <NativeSelect
                        id={`${id}-pic`}
                        className="w-full"
                        {...register("picId")}
                    >
                        <option value="">{t("task.noPicOption")}</option>
                        {pics.map((p) => (
                            <option key={p.value} value={p.value}>
                                {p.label}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
            </div>
        </>
    );
}
