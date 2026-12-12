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
import { cn } from "@/lib/utils";
import {
    NEWCOMER_NAME_MAX,
    NEWCOMER_NOTE_MAX,
    newcomerEditSchema,
    type NewcomerEditInput,
} from "@/lib/validation/attendance";
import { updateNewcomer, type UpdateNewcomerResult } from "../actions";

/** Corrects a newcomer's details; back to the list when saved. */
export function NewcomerEditForm({
    id,
    version,
    defaults,
}: {
    id: string;
    version: number;
    defaults: NewcomerEditInput;
}) {
    const t = useTranslations("Newcomers");
    const f = useTranslations("Attendance.sunday");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<UpdateNewcomerResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<NewcomerEditInput>({
        resolver: zodResolver(newcomerEditSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await updateNewcomer(id, version, values);
            setResult(res);
            if (res.ok) router.push("/admin/newcomers?done=saved");
        });
    });

    const describe = (name: keyof NewcomerEditInput) => {
        const message = errors[name]?.message;
        return {
            message,
            props: message
                ? {
                      "aria-invalid": true as const,
                      "aria-describedby": `newcomer-${name}-error`,
                  }
                : {},
        };
    };
    const errorText = (name: keyof NewcomerEditInput, message?: string) =>
        message && (
            <p
                id={`newcomer-${name}-error`}
                className="text-destructive text-sm"
            >
                {f(`errors.${message}`)}
            </p>
        );

    const field = (
        name: "fullName" | "phone" | "email",
        props: React.ComponentProps<typeof Input> = {},
    ) => {
        const { message, props: aria } = describe(name);
        return (
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`newcomer-${name}`}>
                    {f(`fields.${name}`)}
                </Label>
                <Input
                    id={`newcomer-${name}`}
                    className="h-12"
                    {...props}
                    {...aria}
                    {...register(name)}
                />
                {errorText(name, message)}
            </div>
        );
    };
    const note = describe("note");

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t("editHeading")}
            className="border-line bg-surface shadow-card rounded-card flex max-w-xl flex-col gap-4 border p-4 md:p-6"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`editErrors.${result.error}`)}
                </p>
            )}
            {field("fullName", { maxLength: NEWCOMER_NAME_MAX })}
            {field("phone", { type: "tel", autoComplete: "off" })}
            {field("email", { type: "email", autoComplete: "off" })}
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="newcomer-note">{f("fields.note")}</Label>
                <textarea
                    id="newcomer-note"
                    rows={3}
                    maxLength={NEWCOMER_NOTE_MAX}
                    className={cn(NATIVE_FIELD, "min-h-24 w-full py-2")}
                    {...note.props}
                    {...register("note")}
                />
                {errorText("note", note.message)}
            </div>
            <div>
                <Button type="submit" className="h-12 px-5" pending={pending}>
                    {t("save")}
                </Button>
            </div>
        </form>
    );
}
