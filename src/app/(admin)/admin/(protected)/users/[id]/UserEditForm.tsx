"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FULL_NAME_MAX } from "@/lib/validation/account";
import { userEditSchema, type UserEditInput } from "@/lib/validation/user-edit";
import { updateUser, type UserActionResult } from "./actions";

type Option = { value: string; label: string };
type Defaults = {
    fullName: string;
    positionCode: string;
    responsibilityCodes: string[];
    titleIds: string[];
};

export function UserEditForm({
    userId,
    defaults,
    positions,
    responsibilities,
    titles,
}: {
    userId: string;
    defaults: Defaults;
    positions: Option[];
    responsibilities: Option[];
    titles: Option[];
}) {
    const t = useTranslations("UserEdit");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<UserActionResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<UserEditInput>({
        resolver: zodResolver(userEditSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await updateUser(userId, values);
            setResult(res);
            if (res.ok) router.refresh();
        });
    });

    const fieldError = (name: keyof UserEditInput) => {
        const message = errors[name]?.message;
        return message ? (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {t(`errors.${message}`)}
            </p>
        ) : null;
    };
    const invalid = (name: keyof UserEditInput) =>
        errors[name]
            ? { "aria-invalid": true, "aria-describedby": `${name}-error` }
            : {};

    // defaultChecked / defaultValue as well: the server-rendered HTML shows the current
    // values before the form becomes interactive.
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
                        defaultChecked={defaults[name].includes(o.value)}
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
            aria-labelledby="edit-heading"
            className="border-line bg-surface shadow-card rounded-card flex max-w-xl flex-col gap-6 border p-4 md:p-6"
        >
            <h2
                id="edit-heading"
                className="text-heading text-xl font-semibold"
            >
                {t("editHeading")}
            </h2>
            {result?.ok && (
                <p
                    role="status"
                    className="bg-success/10 text-success rounded-lg p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}

            <div className="flex flex-col gap-2">
                <Label htmlFor="fullName">{t("fullName")}</Label>
                <Input
                    id="fullName"
                    maxLength={FULL_NAME_MAX}
                    defaultValue={defaults.fullName}
                    className="h-10"
                    {...invalid("fullName")}
                    {...register("fullName")}
                />
                {fieldError("fullName")}
            </div>

            <div className="flex flex-col gap-2">
                <Label htmlFor="positionCode">{t("position")}</Label>
                <select
                    id="positionCode"
                    defaultValue={defaults.positionCode}
                    className="border-input focus-visible:ring-ring/50 aria-invalid:border-destructive h-10 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3"
                    {...invalid("positionCode")}
                    {...register("positionCode")}
                >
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

            <div className="flex flex-col gap-2">
                <div>
                    <Button
                        type="submit"
                        size="lg"
                        className="h-10 px-4"
                        pending={pending}
                    >
                        {pending ? t("saving") : t("save")}
                    </Button>
                </div>
                <p className="text-muted-foreground text-sm">
                    {t("appliesNextLoad")}
                </p>
            </div>
        </form>
    );
}
