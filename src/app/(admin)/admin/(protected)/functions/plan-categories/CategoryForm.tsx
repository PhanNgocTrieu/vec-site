"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    CATEGORY_NAME_MAX,
    categorySchema,
    type CategoryInput,
} from "@/lib/validation/plans";
import {
    createCategory,
    updateCategory,
    type CategoryActionResult,
} from "./actions";

/** Add a plan category (no categoryId) or change one. */
export function CategoryForm({
    categoryId,
    defaults,
}: {
    categoryId?: string;
    defaults: CategoryInput;
}) {
    const t = useTranslations("PlanCategories");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<CategoryActionResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isDirty },
    } = useForm<CategoryInput>({
        resolver: zodResolver(categorySchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = categoryId
                ? await updateCategory(categoryId, values)
                : await createCategory(values);
            setResult(res);
            if (!res.ok) return;
            if (categoryId) {
                reset(values);
                router.refresh();
            } else {
                router.push("/admin/functions/plan-categories?done=added");
            }
        });
    });

    const error = (name: keyof CategoryInput) =>
        errors[name]?.message && (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof CategoryInput) =>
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
            aria-label={categoryId ? t("editForm") : t("addTitle")}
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
            {result?.ok && categoryId && !isDirty && (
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
                        maxLength={CATEGORY_NAME_MAX}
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
                    {categoryId ? t("save") : t("create")}
                </Button>
            </div>
        </form>
    );
}
