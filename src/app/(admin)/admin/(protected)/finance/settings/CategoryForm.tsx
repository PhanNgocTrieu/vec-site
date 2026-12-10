"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
    FUND_NAME_MAX,
    categorySchema,
    type CategoryInput,
} from "@/lib/validation/finance";
import { saveCategory } from "./actions";
import { FormAlert, SelectField, TextField } from "./fields";

/** Add an income or expense category, or rename one (006 US1). */
export function CategoryForm({
    categoryId,
    defaults = { direction: "income", nameEn: "", nameVi: "" },
}: {
    categoryId?: string;
    defaults?: CategoryInput;
}) {
    const t = useTranslations("Finance.settings.form");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<CategoryInput>({
        resolver: zodResolver(categorySchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setError(null);
        startTransition(async () => {
            const res = await saveCategory(categoryId ?? null, values);
            if (!res.ok) return setError(res.error);
            router.push(
                `/admin/finance/settings?done=${categoryId ? "categorySaved" : "categoryAdded"}`,
            );
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-xl flex-col gap-6"
        >
            <FormAlert error={error} />
            {categoryId ? (
                <p className="text-sm">
                    <span className="text-muted-foreground">
                        {t("direction")}:{" "}
                    </span>
                    <span className="font-medium">
                        {t(`directions.${defaults.direction}`)}
                    </span>
                </p>
            ) : (
                <SelectField
                    id="direction"
                    label={t("direction")}
                    className="w-full sm:w-64"
                    registration={register("direction")}
                >
                    <option value="income">{t("directions.income")}</option>
                    <option value="expense">{t("directions.expense")}</option>
                </SelectField>
            )}
            <TextField
                id="nameEn"
                label={t("nameEn")}
                maxLength={FUND_NAME_MAX}
                error={errors.nameEn?.message}
                registration={register("nameEn")}
            />
            <TextField
                id="nameVi"
                label={t("nameVi")}
                maxLength={FUND_NAME_MAX}
                hint={t("nameHint")}
                error={errors.nameVi?.message}
                registration={register("nameVi")}
            />
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {pending ? t("saving") : categoryId ? t("save") : t("add")}
                </Button>
            </div>
        </form>
    );
}
