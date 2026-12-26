"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { NativeSelect } from "@/components/ui/native-select";
import {
    CHART_LEVELS,
    ROLE_DESCRIPTION_MAX,
    ROLE_NAME_MAX,
    roleSchema,
    type RoleInput,
} from "@/lib/validation/leaders";
import { createRole, updateRole, type RoleActionResult } from "./actions";

/** Add a role (no roleId) or change one. */
export function RoleForm({
    roleId,
    defaults,
}: {
    roleId?: string;
    defaults: RoleInput;
}) {
    const t = useTranslations("Roles");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<RoleActionResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isDirty },
    } = useForm<RoleInput>({
        resolver: zodResolver(roleSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = roleId
                ? await updateRole(roleId, values)
                : await createRole(values);
            setResult(res);
            if (!res.ok) return;
            if (roleId) {
                reset(values);
                router.refresh();
            } else {
                router.push("/admin/functions/roles?done=added");
            }
        });
    });

    const error = (name: keyof RoleInput) =>
        errors[name]?.message && (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof RoleInput) =>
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
            aria-label={roleId ? t("editForm") : t("addTitle")}
            className="flex max-w-xl flex-col gap-4"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            {result?.ok && roleId && !isDirty && (
                <p
                    role="status"
                    className="bg-success-bg text-success-fg rounded-md p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            {(["nameVi", "nameEn"] as const).map((name) => (
                <div key={name} className="flex flex-col gap-2">
                    <Label htmlFor={name}>{t(`fields.${name}`)}</Label>
                    <Input
                        id={name}
                        maxLength={ROLE_NAME_MAX}
                        className="h-10"
                        {...invalid(name)}
                        {...register(name)}
                    />
                    {error(name)}
                </div>
            ))}
            <p className="text-muted-foreground -mt-2 text-sm">
                {t("nameHint")}
            </p>
            {(["descriptionVi", "descriptionEn"] as const).map((name) => (
                <div key={name} className="flex flex-col gap-2">
                    <Label htmlFor={name}>{t(`fields.${name}`)}</Label>
                    <textarea
                        id={name}
                        rows={3}
                        maxLength={ROLE_DESCRIPTION_MAX}
                        className={`${NATIVE_FIELD} w-full py-2`}
                        {...invalid(name)}
                        {...register(name)}
                    />
                    {error(name)}
                </div>
            ))}
            <div className="flex flex-col gap-2">
                <Label htmlFor="chartLevel">{t("fields.chartLevel")}</Label>
                <NativeSelect
                    id="chartLevel"
                    className="w-full sm:w-72"
                    aria-describedby="chartLevel-hint"
                    {...register("chartLevel")}
                >
                    <option value="">{t("noBlock")}</option>
                    {CHART_LEVELS.map((l) => (
                        <option key={l} value={l}>
                            {t(`blocks.${l}`)}
                        </option>
                    ))}
                </NativeSelect>
                <p
                    id="chartLevel-hint"
                    className="text-muted-foreground text-sm"
                >
                    {t("chartLevelHint")}
                </p>
            </div>
            <div className="flex max-w-40 flex-col gap-2">
                <Label htmlFor="sortOrder">{t("fields.sortOrder")}</Label>
                <Input
                    id="sortOrder"
                    inputMode="numeric"
                    className="h-10"
                    aria-describedby="sortOrder-hint"
                    {...invalid("sortOrder")}
                    {...register("sortOrder")}
                />
                <p
                    id="sortOrder-hint"
                    className="text-muted-foreground text-sm"
                >
                    {t("sortOrderHint")}
                </p>
                {error("sortOrder")}
            </div>
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {roleId ? t("save") : t("create")}
                </Button>
            </div>
        </form>
    );
}
