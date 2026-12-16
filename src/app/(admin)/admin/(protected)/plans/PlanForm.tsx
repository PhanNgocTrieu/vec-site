"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import type { MinistryResult } from "@/lib/ministries/errors";
import { cn } from "@/lib/utils";
import {
    PLAN_DESCRIPTION_MAX,
    PLAN_STATUSES,
    PLAN_TITLE_MAX,
    planSchema,
    type PlanInput,
} from "@/lib/validation/ministries";
import { createPlan, updatePlan } from "./actions";

export type Choice = { value: string; label: string };

/** Add a plan (no planId) or edit one (009 US1). Back to the plan when saved. */
export function PlanForm({
    planId,
    version,
    defaults,
    groups,
    people,
    onSaved,
}: {
    planId?: string;
    version?: number;
    defaults: PlanInput;
    groups: Choice[];
    people: Choice[];
    onSaved?: () => void;
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<MinistryResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<PlanInput>({
        resolver: zodResolver(planSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            if (planId) {
                const res = await updatePlan(planId, version ?? 0, values);
                setResult(res);
                if (res.ok) {
                    onSaved?.();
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
    const fieldError = (name: keyof PlanInput) => {
        const message = errors[name]?.message;
        return message ? (
            <p id={`${fid(name)}-error`} className="text-destructive text-sm">
                {t(`errors.${message}`)}
            </p>
        ) : null;
    };
    const aria = (name: keyof PlanInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${fid(name)}-error`,
              }
            : {};

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-5"
        >
            {!planId && (
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={fid("groupId")}>{t("fields.group")}</Label>
                    <select
                        id={fid("groupId")}
                        className={cn(NATIVE_FIELD, "h-11")}
                        {...aria("groupId")}
                        {...register("groupId")}
                    >
                        <option value="">{t("fields.pickGroup")}</option>
                        {groups.map((g) => (
                            <option key={g.value} value={g.value}>
                                {g.label}
                            </option>
                        ))}
                    </select>
                    {fieldError("groupId")}
                </div>
            )}
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid("title")}>{t("fields.title")}</Label>
                <Input
                    id={fid("title")}
                    maxLength={PLAN_TITLE_MAX}
                    className="h-11"
                    {...aria("title")}
                    {...register("title")}
                />
                {fieldError("title")}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid("description")}>
                    {t("fields.description")}
                </Label>
                <textarea
                    id={fid("description")}
                    rows={4}
                    maxLength={PLAN_DESCRIPTION_MAX}
                    className={cn(NATIVE_FIELD, "py-2")}
                    {...aria("description")}
                    {...register("description")}
                />
                {fieldError("description")}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={fid("startsOn")}>
                        {t("fields.startsOn")}
                    </Label>
                    <Input
                        id={fid("startsOn")}
                        type="date"
                        className="h-11"
                        {...aria("startsOn")}
                        {...register("startsOn")}
                    />
                    {fieldError("startsOn")}
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={fid("endsOn")}>{t("fields.endsOn")}</Label>
                    <Input
                        id={fid("endsOn")}
                        type="date"
                        className="h-11"
                        {...aria("endsOn")}
                        {...register("endsOn")}
                    />
                    {fieldError("endsOn")}
                </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={fid("ownerId")}>{t("fields.owner")}</Label>
                    <select
                        id={fid("ownerId")}
                        className={cn(NATIVE_FIELD, "h-11")}
                        {...register("ownerId")}
                    >
                        <option value="">{t("fields.noOwner")}</option>
                        {people.map((p) => (
                            <option key={p.value} value={p.value}>
                                {p.label}
                            </option>
                        ))}
                    </select>
                </div>
                {planId && (
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={fid("status")}>
                            {t("fields.status")}
                        </Label>
                        <select
                            id={fid("status")}
                            className={cn(NATIVE_FIELD, "h-11")}
                            {...register("status")}
                        >
                            {PLAN_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                    {t(`status.${s}`)}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {t(`saveErrors.${result.error}`)}
                </p>
            )}
            <div>
                <Button type="submit" disabled={pending} className="h-11 px-5">
                    {pending ? t("saving") : planId ? t("save") : t("create")}
                </Button>
            </div>
        </form>
    );
}
