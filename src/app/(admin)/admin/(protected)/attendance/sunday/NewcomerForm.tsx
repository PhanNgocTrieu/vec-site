"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { formatDay } from "@/lib/finance/format";
import { cn } from "@/lib/utils";
import {
    NEWCOMER_NAME_MAX,
    NEWCOMER_NOTE_MAX,
    newcomerSchema,
    type NewcomerInput,
} from "@/lib/validation/attendance";
import {
    addNewcomer,
    addNewcomerVisit,
    findNewcomerMatches,
    removeNewcomerVisit,
    type NewcomerMatch,
    type SundayError,
} from "./actions";

const EMPTY: NewcomerInput = {
    fullName: "",
    phone: "",
    email: "",
    note: "",
    consent: false as unknown as true,
};

/** The newcomers recorded on this Sunday, each with "Remove" while it is open. */
export function NewcomerVisitList({
    date,
    editable,
    recorded,
}: {
    date: string;
    editable: boolean;
    recorded: { id: string; fullName: string; contact: string }[];
}) {
    const t = useTranslations("Attendance.sunday");
    if (recorded.length === 0)
        return (
            <p className="text-muted-foreground text-sm">{t("noNewcomers")}</p>
        );
    return (
        <ul className="divide-line flex flex-col divide-y" data-newcomer-visits>
            {recorded.map((n) => (
                <li
                    key={n.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                    <span className="flex flex-col">
                        <span className="font-medium">{n.fullName}</span>
                        <span className="text-muted-foreground text-sm break-all">
                            {n.contact}
                        </span>
                    </span>
                    {editable && (
                        <RemoveVisit date={date} id={n.id} name={n.fullName} />
                    )}
                </li>
            ))}
        </ul>
    );
}

function RemoveVisit({
    date,
    id,
    name,
}: {
    date: string;
    id: string;
    name: string;
}) {
    const t = useTranslations("Attendance.sunday");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<SundayError | null>(null);
    return (
        <span className="flex flex-col items-end gap-1">
            <Button
                type="button"
                variant="outline"
                size="sm"
                pending={pending}
                aria-label={t("removeVisitLabel", { name })}
                onClick={() =>
                    startTransition(async () => {
                        const res = await removeNewcomerVisit(date, id);
                        if (res.ok) router.refresh();
                        else setError(res.error);
                    })
                }
            >
                {t("removeVisit")}
            </Button>
            {error && (
                <span role="alert" className="text-destructive text-sm">
                    {t(`errors.${error}`)}
                </span>
            )}
        </span>
    );
}

/**
 * Records a newcomer (005 US2, plan D8). Details are kept only when they agree; while
 * typing, people recorded before with the same name, phone or email are offered, so the
 * same person is not recorded twice.
 */
export function NewcomerForm({ date }: { date: string }) {
    const t = useTranslations("Attendance.sunday");
    const locale = useLocale();
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    // Looking for matches runs on blur: on its own transition, so leaving a field by
    // tapping "Record newcomer" does not disable the button mid-tap.
    const [, startLookup] = useTransition();
    const [matches, setMatches] = useState<NewcomerMatch[]>([]);
    const [result, setResult] = useState<
        { ok: true } | { ok: false; error: SundayError } | null
    >(null);
    const {
        register,
        handleSubmit,
        reset,
        getValues,
        control,
        formState: { errors },
    } = useForm<NewcomerInput>({
        resolver: zodResolver(newcomerSchema),
        defaultValues: EMPTY,
    });

    const lookForMatches = () => {
        const { fullName, phone, email } = getValues();
        if (!fullName.trim() && !phone.trim() && !email.trim()) return;
        startLookup(async () =>
            setMatches(await findNewcomerMatches({ fullName, phone, email })),
        );
    };

    const finish = () => {
        reset(EMPTY);
        setMatches([]);
        router.refresh();
    };

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await addNewcomer(date, values);
            setResult(res);
            if (res.ok) finish();
        });
    });

    const addVisit = (m: NewcomerMatch) =>
        startTransition(async () => {
            setResult(null);
            const res = await addNewcomerVisit(date, m.id);
            setResult(res);
            if (res.ok) finish();
        });

    const field = (
        name: "fullName" | "phone" | "email",
        props: React.ComponentProps<typeof Input> = {},
    ) => {
        const message = errors[name]?.message;
        const fid = `${id}-${name}`;
        return (
            <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                <Label htmlFor={fid}>{t(`fields.${name}`)}</Label>
                <Input
                    id={fid}
                    className="h-12"
                    {...props}
                    {...(message
                        ? {
                              "aria-invalid": true,
                              "aria-describedby": `${fid}-error`,
                          }
                        : {})}
                    {...register(name, { onBlur: lookForMatches })}
                />
                {message && (
                    <p id={`${fid}-error`} className="text-destructive text-sm">
                        {t(`errors.${message}`)}
                    </p>
                )}
            </div>
        );
    };

    const consentError = errors.consent?.message;
    const noteError = errors.note?.message;

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t("addNewcomer")}
            className="border-line bg-surface-muted flex flex-col gap-3 rounded-md border p-3"
        >
            <h3 className="font-semibold">{t("addNewcomer")}</h3>
            <div className="flex flex-wrap gap-3">
                {field("fullName", {
                    maxLength: NEWCOMER_NAME_MAX,
                    autoComplete: "off",
                })}
                {field("phone", { inputMode: "tel", autoComplete: "off" })}
                {field("email", { type: "email", autoComplete: "off" })}
            </div>

            {matches.length > 0 && (
                <section
                    aria-label={t("matchesHeading")}
                    className="bg-warning-bg text-warning-fg flex flex-col gap-2 rounded-md p-3"
                    data-newcomer-matches
                >
                    <p className="text-sm font-semibold">
                        {t("matchesHeading")}
                    </p>
                    <ul className="flex flex-col gap-2">
                        {matches.map((m) => (
                            <li
                                key={m.id}
                                className="flex flex-wrap items-center justify-between gap-2"
                            >
                                <span className="text-sm">
                                    <span className="font-medium">
                                        {m.fullName}
                                    </span>{" "}
                                    {t("matchVisits", {
                                        count: m.visits,
                                        date: m.lastVisit
                                            ? formatDay(m.lastVisit, locale)
                                            : "-",
                                    })}
                                </span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    pending={pending}
                                    onClick={() => addVisit(m)}
                                >
                                    {t("sameNewcomer")}
                                </Button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-note`}>{t("fields.note")}</Label>
                <textarea
                    id={`${id}-note`}
                    rows={2}
                    maxLength={NEWCOMER_NOTE_MAX}
                    className={cn(NATIVE_FIELD, "py-2")}
                    {...register("note")}
                />
                {noteError && (
                    <p className="text-destructive text-sm">
                        {t(`errors.${noteError}`)}
                    </p>
                )}
            </div>

            <div className="flex items-start gap-2">
                <Controller
                    control={control}
                    name="consent"
                    render={({ field }) => (
                        <Checkbox
                            id={`${id}-consent`}
                            ref={field.ref}
                            name={field.name}
                            checked={field.value === true}
                            onCheckedChange={(on) =>
                                field.onChange((on === true) as true)
                            }
                            onBlur={field.onBlur}
                            aria-invalid={consentError ? true : undefined}
                            aria-describedby={
                                consentError ? `${id}-consent-error` : undefined
                            }
                        />
                    )}
                />
                <Label htmlFor={`${id}-consent`} className="leading-snug">
                    {t("fields.consent")}
                </Label>
            </div>
            {consentError && (
                <p
                    id={`${id}-consent-error`}
                    className="text-destructive text-sm"
                >
                    {t(`errors.${consentError}`)}
                </p>
            )}

            {result && (
                <p
                    role={result.ok ? "status" : "alert"}
                    className={
                        result.ok
                            ? "bg-success-bg text-success-fg rounded-md p-2 text-sm"
                            : "bg-danger-bg text-danger-fg rounded-md p-2 text-sm"
                    }
                >
                    {result.ok
                        ? t("newcomerSaved")
                        : t(`errors.${result.error}`)}
                </p>
            )}
            <div>
                <Button type="submit" className="h-12 px-5" pending={pending}>
                    {t("saveNewcomer")}
                </Button>
            </div>
            <p className="text-muted-foreground text-sm">
                {t("noConsentHint")}
            </p>
        </form>
    );
}
