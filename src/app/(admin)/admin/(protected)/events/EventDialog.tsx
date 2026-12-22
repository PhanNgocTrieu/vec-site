"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { DateTimeField } from "@/components/admin/DateTimeFields";
import { PublishFields } from "@/components/admin/content/PublishFields";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    publicEventSchema,
    type PublicEventInput,
} from "@/lib/validation/pages";
import { saveEvent, type EventActionError } from "./actions";

export const EMPTY_EVENT: PublicEventInput = {
    titleEn: "",
    titleVi: "",
    descriptionEn: "",
    descriptionVi: "",
    location: "",
    startsAt: "",
    endsAt: "",
    featured: false,
    publishMode: "draft",
    publishAt: "",
};

/**
 * Adds an event for the public site (the "+" button, no `event`) or edits one (the pencil
 * button). The form opens in a popup and closes when the event is saved.
 */
export function EventDialog({
    event,
    label,
}: {
    event?: { id: string; values: PublicEventInput };
    /** Names the edit button for screen readers ("Edit event X"). */
    label?: string;
}) {
    const t = useTranslations("PublicPages");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const [formError, setFormError] = useState<EventActionError | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors },
    } = useForm<PublicEventInput>({
        resolver: zodResolver(publicEventSchema),
        defaultValues: event?.values ?? EMPTY_EVENT,
    });
    const mode = useWatch({ control, name: "publishMode" });

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        startTransition(async () => {
            const res = await saveEvent(event?.id ?? null, values);
            if (!res.ok) return setFormError(res.error);
            if (!event) reset(EMPTY_EVENT);
            setOpen(false);
            router.refresh();
        });
    });

    const error = (name: keyof PublicEventInput) =>
        errors[name]?.message && (
            <p id={`event-${name}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const aria = (name: keyof PublicEventInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `event-${name}-error`,
              }
            : {};
    const heading = event ? t("events.edit") : t("events.add");

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next) {
                    setFormError(null);
                    reset(event?.values ?? EMPTY_EVENT);
                }
            }}
        >
            <DialogTrigger asChild>
                {event ? (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={label ?? heading}
                        title={heading}
                    >
                        <Pencil aria-hidden />
                    </Button>
                ) : (
                    <Button
                        type="button"
                        size="icon"
                        aria-label={heading}
                        title={heading}
                    >
                        <Plus aria-hidden />
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent
                closeLabel={t("close")}
                className="max-w-xl"
                aria-describedby={undefined}
            >
                <DialogHeader>
                    <DialogTitle>{heading}</DialogTitle>
                </DialogHeader>
                <form
                    onSubmit={onSubmit}
                    noValidate
                    aria-label={heading}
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
                    {(["Vi", "En"] as const).map((lang) => (
                        <fieldset
                            key={lang}
                            className="border-line flex flex-col gap-3 rounded-md border p-3"
                        >
                            <legend className="px-1 text-sm font-semibold">
                                {t(`languages.${lang}`)}
                            </legend>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor={`event-title${lang}`}>
                                    {t("events.fields.title")}
                                </Label>
                                <Input
                                    id={`event-title${lang}`}
                                    maxLength={200}
                                    className="h-10"
                                    {...aria(`title${lang}`)}
                                    {...register(`title${lang}`)}
                                />
                                {error(`title${lang}`)}
                            </div>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor={`event-description${lang}`}>
                                    {t("events.fields.description")}
                                </Label>
                                <textarea
                                    id={`event-description${lang}`}
                                    rows={4}
                                    maxLength={5000}
                                    className={`${NATIVE_FIELD} w-full py-2`}
                                    {...aria(`description${lang}`)}
                                    {...register(`description${lang}`)}
                                />
                                {error(`description${lang}`)}
                            </div>
                        </fieldset>
                    ))}
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="event-location">
                            {t("events.fields.location")}
                        </Label>
                        <Input
                            id="event-location"
                            maxLength={200}
                            className="h-10"
                            {...aria("location")}
                            {...register("location")}
                        />
                        {error("location")}
                    </div>
                    {(["startsAt", "endsAt"] as const).map((name) => (
                        <div key={name} className="flex flex-col gap-2">
                            <Label htmlFor={`event-${name}`}>
                                {t(`events.fields.${name}`)}
                            </Label>
                            <DateTimeField
                                control={control}
                                name={name}
                                id={`event-${name}`}
                                label={t(`events.fields.${name}`)}
                                {...aria(name)}
                            />
                            {error(name)}
                        </div>
                    ))}
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            className="accent-primary size-4"
                            {...register("featured")}
                        />
                        {t("events.fields.featured")}
                    </label>
                    <PublishFields
                        mode={mode}
                        modeField={register("publishMode")}
                        control={control}
                        atError={
                            errors.publishAt?.message &&
                            t(`errors.${errors.publishAt.message}`)
                        }
                    />
                    <DialogFooter>
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {event ? t("save") : t("events.create")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
