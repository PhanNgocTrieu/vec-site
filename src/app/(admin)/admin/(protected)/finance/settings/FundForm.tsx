"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
    FUND_DESCRIPTION_MAX,
    FUND_NAME_MAX,
    fundSchema,
    type FundInput,
} from "@/lib/validation/finance";
import { saveFund } from "./actions";
import { FormAlert, TextField } from "./fields";

/** Add a fund (no fundId) or edit one (006 US1). Back to the settings when saved. */
export function FundForm({
    fundId,
    defaults = {
        nameEn: "",
        nameVi: "",
        descriptionEn: "",
        descriptionVi: "",
        receivesOfferings: false,
    },
}: {
    fundId?: string;
    defaults?: FundInput;
}) {
    const t = useTranslations("Finance.settings.form");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<FundInput>({
        resolver: zodResolver(fundSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setError(null);
        startTransition(async () => {
            const res = await saveFund(fundId ?? null, values);
            if (!res.ok) return setError(res.error);
            router.push(
                `/admin/finance/settings?done=${fundId ? "fundSaved" : "fundAdded"}`,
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
            <TextField
                id="descriptionEn"
                label={t("descriptionEn")}
                maxLength={FUND_DESCRIPTION_MAX}
                error={errors.descriptionEn?.message}
                registration={register("descriptionEn")}
            />
            <TextField
                id="descriptionVi"
                label={t("descriptionVi")}
                maxLength={FUND_DESCRIPTION_MAX}
                error={errors.descriptionVi?.message}
                registration={register("descriptionVi")}
            />
            <div className="flex items-start gap-3">
                <input
                    id="receivesOfferings"
                    type="checkbox"
                    className="accent-primary mt-0.5 size-5 shrink-0"
                    aria-describedby="receivesOfferings-hint"
                    {...register("receivesOfferings")}
                />
                <div className="flex flex-col gap-1">
                    <label
                        htmlFor="receivesOfferings"
                        className="text-sm font-medium"
                    >
                        {t("receivesOfferings")}
                    </label>
                    <p
                        id="receivesOfferings-hint"
                        className="text-muted-foreground text-sm"
                    >
                        {t("receivesOfferingsHint")}
                    </p>
                </div>
            </div>
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {pending ? t("saving") : fundId ? t("save") : t("add")}
                </Button>
            </div>
        </form>
    );
}
