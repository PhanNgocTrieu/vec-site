"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { DateTimeField } from "@/components/admin/DateTimeFields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { cn } from "@/lib/utils";
import {
    PLAN_DESCRIPTION_MAX,
    PLAN_LOCATION_MAX,
    PLAN_TITLE_MAX,
    planSchema,
    type PlanInput,
} from "@/lib/validation/plans";
import { createPlan, updatePlan, type PlanResult } from "./actions";

type Choice = { value: string; label: string };

/** Add a plan (no planId) or edit one. Back to its page when saved. */
export function PlanForm({
    planId,
    defaults,
    groups,
}: {
    planId?: string;
    defaults: PlanInput;
    groups: Choice[];
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<PlanResult | null>(null);
    const {
        register,
        handleSubmit,
        control,
        formState: { errors },
    } = useForm<PlanInput>({
        resolver: zodResolver(planSchema),
        defaultValues: defaults,
    });
    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            if (planId) {
                const res = await updatePlan(planId, values);
                setResult(res);
                if (res.ok) {
                    router.push(`/admin/plans/${planId}?done=saved`);
                    router.refresh();
                }
            } else {
                const res = await createPlan(values);
                setResult(res);
                if (res.ok) router.push(`/admin/plans/${res.id}?done=added`);
            }
        });
    });

    const fid = (name: string) => `${id}-${name}`;
    const error = (name: string, message?: string) =>
        message && (
            <p id={`${fid(name)}-error`} className="text-destructive text-sm">
                {t(`errors.${message}`)}
            </p>
        );
    const aria = (name: string, message?: string) =>
        message
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${fid(name)}-error`,
              }
            : {};
    const text = (name: "titleEn" | "titleVi" | "location", max: number) => {
        const message = errors[name]?.message;
        return (
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid(name)}>{t(`fields.${name}`)}</Label>
                <Input
                    id={fid(name)}
                    maxLength={max}
                    className="h-11"
                    {...aria(name, message)}
                    {...register(name)}
                />
                {error(name, message)}
            </div>
        );
    };
    const area = (name: "descriptionEn" | "descriptionVi") => {
        const message = errors[name]?.message;
        return (
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid(name)}>{t(`fields.${name}`)}</Label>
                <textarea
                    id={fid(name)}
                    rows={5}
                    maxLength={PLAN_DESCRIPTION_MAX}
                    className={cn(NATIVE_FIELD, "min-h-28 w-full py-2")}
                    {...aria(name, message)}
                    {...register(name)}
                />
                {error(name, message)}
            </div>
        );
    };
    const time = (name: "startsAt" | "endsAt") => {
        const message = errors[name]?.message;
        return (
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid(name)}>{t(`fields.${name}`)}</Label>
                <DateTimeField
                    control={control}
                    name={name}
                    id={fid(name)}
                    label={t(`fields.${name}`)}
                    {...aria(name, message)}
                />
                {error(name, message)}
            </div>
        );
    };

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t(planId ? "editHeading" : "newHeading")}
            className="border-line bg-surface rounded-card flex flex-col gap-5 border p-4 md:p-6"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
                {text("titleEn", PLAN_TITLE_MAX)}
                {text("titleVi", PLAN_TITLE_MAX)}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                {area("descriptionEn")}
                {area("descriptionVi")}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                {time("startsAt")}
                {time("endsAt")}
            </div>
            <p className="text-muted-foreground -mt-2 text-sm">
                {t("timeHint")}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
                {text("location", PLAN_LOCATION_MAX)}
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={fid("groupId")}>
                        {t("fields.groupId")}
                    </Label>
                    <select
                        id={fid("groupId")}
                        className={cn(NATIVE_FIELD, "h-11 w-full")}
                        {...register("groupId")}
                    >
                        <option value="">{t("wholeChurch")}</option>
                        {groups.map((g) => (
                            <option key={g.value} value={g.value}>
                                {g.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            <div>
                <Button type="submit" className="h-11 px-5" pending={pending}>
                    {planId ? t("save") : t("add")}
                </Button>
            </div>
        </form>
    );
}
