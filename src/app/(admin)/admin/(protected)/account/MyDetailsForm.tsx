"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GENDERS } from "@/lib/members/filter";
import {
    myDetailsSchema,
    type MyDetailsInput,
} from "@/lib/validation/my-details";
import {
    ADDRESS_MAX,
    EMAIL_MAX,
    FULL_NAME_MAX,
    OTHER_NAME_MAX,
    PHONE_MAX,
} from "@/lib/validation/person";
import { updateMyDetails, type UpdateMyDetailsResult } from "./actions";

const FIELD =
    "border-input focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3 aria-invalid:border-destructive";

type TextField = Exclude<keyof MyDetailsInput, "gender">;

/**
 * The basic details of my own person record (004 US14, plan D29), saved at once without
 * approval. Field ids start with "me-": the account form on the same page has its own
 * name field.
 */
export function MyDetailsForm({
    version: initialVersion,
    defaults,
}: {
    version: number;
    defaults: MyDetailsInput;
}) {
    const t = useTranslations("MyDetails");
    const tm = useTranslations("Members");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [version, setVersion] = useState(initialVersion);
    const [result, setResult] = useState<UpdateMyDetailsResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<MyDetailsInput>({
        resolver: zodResolver(myDetailsSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await updateMyDetails(version, values);
            setResult(res);
            if (res.ok) {
                setVersion(res.version);
                router.refresh();
            }
        });
    });

    const id = (name: keyof MyDetailsInput) => `me-${name}`;
    const describe = (name: keyof MyDetailsInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${id(name)}-error`,
              }
            : {};
    const error = (name: keyof MyDetailsInput) => {
        const message = errors[name]?.message;
        return (
            message && (
                <p
                    id={`${id(name)}-error`}
                    className="text-destructive text-sm"
                >
                    {tm(`errors.${message}`)}
                </p>
            )
        );
    };
    const text = (
        name: TextField,
        maxLength: number,
        { type = "text", required = false, autoComplete = "off" } = {},
    ) => (
        <div className="flex flex-col gap-2">
            <Label htmlFor={id(name)}>
                {tm(`fields.${name}`)}
                {required && <span aria-hidden> *</span>}
            </Label>
            <Input
                id={id(name)}
                type={type}
                maxLength={maxLength}
                autoComplete={autoComplete}
                className="h-10"
                aria-required={required || undefined}
                {...describe(name)}
                {...register(name)}
            />
            {error(name)}
        </div>
    );

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-2xl flex-col gap-6"
        >
            {result && !result.ok && (
                <div
                    role="alert"
                    className="text-destructive bg-destructive/10 flex flex-col gap-2 rounded-lg p-3 text-sm"
                >
                    <p>{t(`errors.${result.error}`)}</p>
                    {result.error === "stale" && (
                        // A full load, so the form starts again from the current record.
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="self-start font-medium underline underline-offset-4"
                        >
                            {t("reload")}
                        </button>
                    )}
                </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
                {text("fullName", FULL_NAME_MAX, {
                    required: true,
                    autoComplete: "name",
                })}
                {text("otherName", OTHER_NAME_MAX)}
                <div className="flex flex-col gap-2">
                    <Label htmlFor={id("gender")}>{tm("fields.gender")}</Label>
                    <select
                        id={id("gender")}
                        className={`${FIELD} h-10`}
                        {...describe("gender")}
                        {...register("gender")}
                    >
                        <option value="">{tm("notGiven")}</option>
                        {GENDERS.map((g) => (
                            <option key={g} value={g}>
                                {tm(`gender.${g}`)}
                            </option>
                        ))}
                    </select>
                    {error("gender")}
                </div>
                {text("birthDate", 10, { type: "date", autoComplete: "bday" })}
                {text("phone", PHONE_MAX, { type: "tel", autoComplete: "tel" })}
                {text("email", EMAIL_MAX, {
                    type: "email",
                    autoComplete: "email",
                })}
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor={id("address")}>{tm("fields.address")}</Label>
                <textarea
                    id={id("address")}
                    rows={2}
                    maxLength={ADDRESS_MAX}
                    autoComplete="street-address"
                    className={`${FIELD} py-2`}
                    {...describe("address")}
                    {...register("address")}
                />
                {error("address")}
            </div>

            <div className="flex items-center gap-3">
                <Button
                    type="submit"
                    size="lg"
                    className="h-10"
                    disabled={pending}
                >
                    {t("save")}
                </Button>
                <p role="status" className="text-sm">
                    {result?.ok && t("saved")}
                </p>
            </div>
        </form>
    );
}
