"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { DateTimeField } from "@/components/admin/DateTimeFields";
import { PersonSelect } from "@/components/admin/PersonSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import {
    PLAN_DESCRIPTION_MAX,
    PLAN_ADDRESS_MAX,
    PLAN_OBJECT_MAX,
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
    categories,
    pics,
}: {
    planId?: string;
    defaults: PlanInput;
    categories: Choice[];
    pics: Choice[];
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
    const text = (name: "title" | "address" | "object", max: number) => {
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
    const area = (name: "description" | "situation" | "goal") => {
        const message = errors[name]?.message;
        return (
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid(name)}>{t(`fields.${name}`)}</Label>
                {name !== "description" && (
                    <p
                        id={`${fid(name)}-hint`}
                        className="text-muted-foreground text-sm"
                    >
                        {t(`hints.${name}`)}
                    </p>
                )}
                <textarea
                    id={fid(name)}
                    rows={5}
                    maxLength={PLAN_DESCRIPTION_MAX}
                    className={cn(NATIVE_FIELD, "min-h-28 w-full py-2")}
                    {...(name !== "description" && !message
                        ? { "aria-describedby": `${fid(name)}-hint` }
                        : {})}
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
            {text("title", PLAN_TITLE_MAX)}
            <div className="grid gap-4 md:grid-cols-2">
                {area("situation")}
                {area("goal")}
            </div>
            {area("description")}
            <div className="grid gap-4 md:grid-cols-2">
                {time("startsAt")}
                {time("endsAt")}
            </div>
            <p className="text-muted-foreground -mt-2 text-sm">
                {t("timeHint")}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
                {text("address", PLAN_ADDRESS_MAX)}
                {text("object", PLAN_OBJECT_MAX)}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={fid("categoryId")}>
                        {t("fields.categoryId")}
                    </Label>
                    <NativeSelect
                        id={fid("categoryId")}
                        className="h-11 w-full"
                        {...register("categoryId")}
                    >
                        <option value="">{t("noCategory")}</option>
                        {categories.map((c) => (
                            <option key={c.value} value={c.value}>
                                {c.label}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={fid("picId")}>{t("fields.picId")}</Label>
                    <Controller
                        control={control}
                        name="picId"
                        render={({ field }) => (
                            <PersonSelect
                                id={fid("picId")}
                                className="h-11"
                                none={t("noPic")}
                                options={pics.map((p) => ({
                                    id: p.value,
                                    name: p.label,
                                }))}
                                {...field}
                            />
                        )}
                    />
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
