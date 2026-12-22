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
import { churchInfoSchema, type ChurchInfoInput } from "@/lib/validation/pages";
import { saveChurchInfo, type PageActionError } from "./actions";

/**
 * The church's visiting and contact details (one record), used by Visit Us, Contact and the
 * footer of the public site. Read-only users see the values without the Save button.
 */
export function ChurchInfoForm({
    defaults,
    canManage,
}: {
    defaults: ChurchInfoInput;
    canManage: boolean;
}) {
    const t = useTranslations("PublicPages");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [formError, setFormError] = useState<PageActionError | null>(null);
    const [saved, setSaved] = useState(false);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isDirty },
    } = useForm<ChurchInfoInput>({
        resolver: zodResolver(churchInfoSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        setSaved(false);
        startTransition(async () => {
            const res = await saveChurchInfo(values);
            if (!res.ok) return setFormError(res.error);
            reset(values);
            setSaved(true);
            router.refresh();
        });
    });

    const error = (name: keyof ChurchInfoInput) =>
        errors[name]?.message && (
            <p id={`info-${name}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const field = (name: keyof ChurchInfoInput, max: number) => ({
        id: `info-${name}`,
        maxLength: max,
        readOnly: !canManage,
        ...(errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `info-${name}-error`,
              }
            : {}),
        ...register(name),
    });
    const row = (name: keyof ChurchInfoInput, max: number, area = false) => (
        <div className="flex flex-col gap-2">
            <Label htmlFor={`info-${name}`}>{t(`info.fields.${name}`)}</Label>
            {area ? (
                <textarea
                    rows={3}
                    className={`${NATIVE_FIELD} w-full py-2`}
                    {...field(name, max)}
                />
            ) : (
                <Input className="h-10" {...field(name, max)} />
            )}
            {error(name)}
        </div>
    );

    return (
        <section
            aria-labelledby="church-info"
            className="border-line bg-surface rounded-card flex flex-col gap-4 border p-4 md:p-6"
        >
            <div>
                <h2
                    id="church-info"
                    className="font-heading text-heading text-xl font-semibold"
                >
                    {t("info.title")}
                </h2>
                <p className="text-ink-muted text-sm">{t("info.hint")}</p>
            </div>
            <form
                onSubmit={onSubmit}
                noValidate
                aria-label={t("info.title")}
                className="flex flex-col gap-4"
            >
                {formError && (
                    <p
                        role="alert"
                        className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                    >
                        {t(`errors.${formError}`)}
                    </p>
                )}
                {saved && !isDirty && (
                    <p
                        role="status"
                        className="bg-success-bg text-success-fg rounded-md p-3 text-sm"
                    >
                        {t("saved")}
                    </p>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                    {row("address", 300, true)}
                    <div className="flex flex-col gap-4">
                        {row("phone", 40)}
                        {row("email", 200)}
                    </div>
                    {row("serviceTimesVi", 500, true)}
                    {row("serviceTimesEn", 500, true)}
                    {row("mapUrl", 500)}
                    {row("facebookUrl", 500)}
                    {row("youtubeUrl", 500)}
                </div>
                {canManage && (
                    <div>
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {t("save")}
                        </Button>
                    </div>
                )}
            </form>
        </section>
    );
}
