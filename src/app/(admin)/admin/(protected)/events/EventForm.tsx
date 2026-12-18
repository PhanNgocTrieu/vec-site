"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { DateTimeField } from "@/components/admin/DateTimeFields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { slugify } from "@/lib/events/time";
import { cn } from "@/lib/utils";
import {
    EVENT_DESCRIPTION_MAX,
    EVENT_LOCATION_MAX,
    EVENT_TITLE_MAX,
    eventSchema,
    type EventInput,
} from "@/lib/validation/events";
import { createEvent, updateEvent, type EventResult } from "./actions";

export type AudienceChoice = { value: string; label: string };

/** Add an event (no eventId) or edit one. Back to its page when saved. */
export function EventForm({
    eventId,
    version,
    defaults,
    audiences,
}: {
    eventId?: string;
    version?: number;
    defaults: EventInput;
    audiences: AudienceChoice[];
}) {
    const t = useTranslations("Events");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<EventResult | null>(null);
    const [slugTouched, setSlugTouched] = useState(Boolean(eventId));
    const {
        register,
        handleSubmit,
        control,
        setValue,
        formState: { errors },
    } = useForm<EventInput>({
        resolver: zodResolver(eventSchema),
        defaultValues: defaults,
    });
    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            if (eventId) {
                const res = await updateEvent(eventId, version ?? 0, values);
                setResult(res);
                if (res.ok) {
                    router.push(`/admin/events/${eventId}?done=saved`);
                    router.refresh();
                }
            } else {
                const res = await createEvent(values);
                setResult(res);
                if (res.ok) router.push(`/admin/events/${res.id}?done=added`);
            }
        });
    });

    const fid = (name: string) => `${id}-${name}`;
    const error = (name: string, message?: string) =>
        message && (
            <p id={`${fid(name)}-error`} className="text-destructive text-sm">
                {t(`errors.${message}`)}
            </p>
        );
    const aria = (name: string, message?: string) =>
        message
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${fid(name)}-error`,
              }
            : {};

    const text = (
        name: "titleEn" | "titleVi" | "location" | "slug",
        max: number,
        hint?: string,
    ) => {
        const message = errors[name]?.message;
        const reg = register(name, {
            onChange:
                (name === "titleEn" || name === "titleVi") && !slugTouched
                    ? (e: React.ChangeEvent<HTMLInputElement>) => {
                          const s = slugify(e.target.value);
                          if (s) setValue("slug", s);
                      }
                    : name === "slug"
                      ? () => setSlugTouched(true)
                      : undefined,
        });
        return (
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid(name)}>{t(`fields.${name}`)}</Label>
                <Input
                    id={fid(name)}
                    maxLength={max}
                    className="h-11"
                    {...aria(name, message)}
                    {...reg}
                />
                {hint && (
                    <p className="text-muted-foreground text-sm">{hint}</p>
                )}
                {error(name, message)}
            </div>
        );
    };
    const area = (name: "descriptionEn" | "descriptionVi") => {
        const message = errors[name]?.message;
        return (
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid(name)}>{t(`fields.${name}`)}</Label>
                <textarea
                    id={fid(name)}
                    rows={5}
                    maxLength={EVENT_DESCRIPTION_MAX}
                    className={cn(NATIVE_FIELD, "min-h-28 w-full py-2")}
                    {...aria(name, message)}
                    {...register(name)}
                />
                {error(name, message)}
            </div>
        );
    };
    const time = (name: "startsAt" | "endsAt", hint?: string) => {
        const message = errors[name]?.message;
        return (
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid(name)}>{t(`fields.${name}`)}</Label>
                <DateTimeField
                    control={control}
                    name={name}
                    id={fid(name)}
                    label={t(`fields.${name}`)}
                    {...aria(name, message)}
                />
                {hint && (
                    <p className="text-muted-foreground text-sm">{hint}</p>
                )}
                {error(name, message)}
            </div>
        );
    };
    const check = (name: "published", hint: string) => (
        <div className="flex items-start gap-2">
            <Controller
                control={control}
                name={name}
                render={({ field }) => (
                    <Checkbox
                        id={fid(name)}
                        ref={field.ref}
                        name={field.name}
                        checked={field.value === true}
                        onCheckedChange={(on) => field.onChange(on === true)}
                        onBlur={field.onBlur}
                        aria-describedby={`${fid(name)}-hint`}
                    />
                )}
            />
            <div className="flex flex-col gap-0.5">
                <Label htmlFor={fid(name)}>{t(`fields.${name}`)}</Label>
                <p
                    id={`${fid(name)}-hint`}
                    className="text-muted-foreground text-sm"
                >
                    {hint}
                </p>
            </div>
        </div>
    );

    const section = "border-line flex flex-col gap-4 border-t pt-5";

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t(eventId ? "editHeading" : "newHeading")}
            className="border-line bg-surface rounded-card flex flex-col gap-5 border p-4 md:p-6"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
                {text("titleEn", EVENT_TITLE_MAX)}
                {text("titleVi", EVENT_TITLE_MAX)}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                {area("descriptionEn")}
                {area("descriptionVi")}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                {time("startsAt", t("timeHint"))}
                {time("endsAt")}
            </div>
            {text("location", EVENT_LOCATION_MAX)}

            <div className={section}>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={fid("audience")}>
                        {t("fields.audience")}
                    </Label>
                    <select
                        id={fid("audience")}
                        className={cn(NATIVE_FIELD, "h-11 w-full max-w-md")}
                        {...aria("audience", errors.audience?.message)}
                        {...register("audience")}
                    >
                        <option value="">{t("audienceChoose")}</option>
                        {audiences.map((a) => (
                            <option key={a.value} value={a.value}>
                                {a.label}
                            </option>
                        ))}
                    </select>
                    {error("audience", errors.audience?.message)}
                </div>
                {text("slug", 80, t("slugHint"))}
                {check("published", t("publishedHint"))}
            </div>

            <div>
                <Button type="submit" className="h-11 px-5" pending={pending}>
                    {eventId ? t("save") : t("add")}
                </Button>
            </div>
        </form>
    );
}
