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
    ABBREVIATION_MAX,
    TITLE_NAME_MAX,
    titleSchema,
    type TitleInput,
} from "@/lib/validation/title";
import { createTitle, updateTitle, type TitleActionResult } from "./actions";

/** Add a title (no titleId) or rename one. Back to the list when saved. */
export function TitleForm({
    titleId,
    defaults = { nameEn: "", nameVi: "", abbreviationVi: "" },
}: {
    titleId?: string;
    defaults?: TitleInput;
}) {
    const t = useTranslations("Titles");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<TitleActionResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<TitleInput>({
        resolver: zodResolver(titleSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = titleId
                ? await updateTitle(titleId, values)
                : await createTitle(values);
            setResult(res);
            if (res.ok) {
                router.push(
                    `/admin/titles?done=${titleId ? "saved" : "added"}`,
                );
            }
        });
    });

    const field = (
        name: keyof TitleInput,
        maxLength: number,
        hint?: string,
    ) => {
        const message = errors[name]?.message;
        return (
            <div className="flex flex-col gap-2">
                <Label htmlFor={name}>{t(`fields.${name}`)}</Label>
                <Input
                    id={name}
                    maxLength={maxLength}
                    defaultValue={defaults[name]}
                    className="h-10"
                    {...(message
                        ? {
                              "aria-invalid": true,
                              "aria-describedby": `${name}-error`,
                          }
                        : {})}
                    {...register(name)}
                />
                {hint && (
                    <p className="text-muted-foreground text-sm">{hint}</p>
                )}
                {message && (
                    <p
                        id={`${name}-error`}
                        className="text-destructive text-sm"
                    >
                        {t(`errors.${message}`)}
                    </p>
                )}
            </div>
        );
    };

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-xl flex-col gap-6"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            {field("nameEn", TITLE_NAME_MAX)}
            {field("nameVi", TITLE_NAME_MAX)}
            {field("abbreviationVi", ABBREVIATION_MAX, t("abbreviationHint"))}
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    disabled={pending}
                >
                    {pending ? t("saving") : titleId ? t("save") : t("add")}
                </Button>
            </div>
        </form>
    );
}
