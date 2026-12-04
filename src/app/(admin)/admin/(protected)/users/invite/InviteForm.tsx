"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FULL_NAME_MAX } from "@/lib/validation/account";
import { inviteSchema, type InviteInput } from "@/lib/validation/invite";
import { inviteUser, type InviteResult } from "./actions";

type Option = { value: string; label: string };

const EMPTY: InviteInput = {
    fullName: "",
    email: "",
    locale: "en",
    positionCode: "",
    titleIds: [],
    responsibilityCodes: [],
};

/** Language names are written in their own language, whatever the current one. */
const LANGUAGES = [
    { value: "en", label: "English" },
    { value: "vi", label: "Tiếng Việt" },
] as const;

export function InviteForm({
    positions,
    responsibilities,
    titles,
}: {
    positions: Option[];
    responsibilities: Option[];
    titles: Option[];
}) {
    const t = useTranslations("Invite");
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<InviteResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<InviteInput>({
        resolver: zodResolver(inviteSchema),
        defaultValues: EMPTY,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await inviteUser(values);
            setResult(res);
            if (res.ok) reset(EMPTY);
        });
    });

    const fieldError = (name: keyof InviteInput) => {
        const message = errors[name]?.message;
        return message ? (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {t(`errors.${message}`)}
            </p>
        ) : null;
    };
    const invalid = (name: keyof InviteInput) =>
        errors[name]
            ? { "aria-invalid": true, "aria-describedby": `${name}-error` }
            : {};

    const checkboxes = (
        name: "titleIds" | "responsibilityCodes",
        options: Option[],
    ) => (
        <div className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
                <label
                    key={o.value}
                    className="flex items-center gap-2 text-sm"
                >
                    <input
                        type="checkbox"
                        value={o.value}
                        className="accent-primary size-4"
                        {...register(name)}
                    />
                    {o.label}
                </label>
            ))}
        </div>
    );

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-xl flex-col gap-6"
        >
            {result?.ok && (
                <p
                    role="status"
                    className="bg-success/10 text-success rounded-lg p-3 text-sm"
                >
                    {t("sent", { email: result.email })}{" "}
                    <Link
                        href="/admin/users?status=invited"
                        className="font-medium underline underline-offset-4"
                    >
                        {t("seeInvited")}
                    </Link>
                </p>
            )}
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}

            <div className="flex flex-col gap-2">
                <Label htmlFor="fullName">{t("fullName")}</Label>
                <Input
                    id="fullName"
                    maxLength={FULL_NAME_MAX}
                    className="h-10"
                    {...invalid("fullName")}
                    {...register("fullName")}
                />
                {fieldError("fullName")}
            </div>

            <div className="flex flex-col gap-2">
                <Label htmlFor="email">{t("email")}</Label>
                <Input
                    id="email"
                    type="email"
                    autoComplete="off"
                    className="h-10"
                    {...invalid("email")}
                    {...register("email")}
                />
                {fieldError("email")}
            </div>

            <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">
                    {t("language")}
                </legend>
                <div className="flex gap-6">
                    {LANGUAGES.map(({ value, label }) => (
                        <label
                            key={value}
                            lang={value}
                            className="flex items-center gap-2 text-sm"
                        >
                            <input
                                type="radio"
                                value={value}
                                className="accent-primary size-4"
                                {...register("locale")}
                            />
                            {label}
                        </label>
                    ))}
                </div>
                <p className="text-muted-foreground text-sm">
                    {t("languageHint")}
                </p>
            </fieldset>

            <div className="flex flex-col gap-2">
                <Label htmlFor="positionCode">{t("position")}</Label>
                <select
                    id="positionCode"
                    className="border-input focus-visible:ring-ring/50 aria-invalid:border-destructive h-10 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3"
                    {...invalid("positionCode")}
                    {...register("positionCode")}
                >
                    <option value="">{t("choosePosition")}</option>
                    {positions.map((p) => (
                        <option key={p.value} value={p.value}>
                            {p.label}
                        </option>
                    ))}
                </select>
                <p className="text-muted-foreground text-sm">
                    {t("positionHint")}
                </p>
                {fieldError("positionCode")}
            </div>

            <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">
                    {t("responsibilities")}
                </legend>
                {checkboxes("responsibilityCodes", responsibilities)}
            </fieldset>

            <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">
                    {t("titles")}
                </legend>
                {checkboxes("titleIds", titles)}
                <p className="text-muted-foreground text-sm">
                    {t("titlesHint")}
                </p>
            </fieldset>

            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    disabled={pending}
                >
                    {pending ? t("sending") : t("submit")}
                </Button>
            </div>
        </form>
    );
}
