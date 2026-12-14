"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { StatusBadge } from "@/components/ui/status-badge";
import type { RegistrationStatus } from "@/lib/events/capacity";
import { cn } from "@/lib/utils";
import {
    GUESTS_MAX,
    manualRegistrationSchema,
    type ManualRegistrationInput,
} from "@/lib/validation/events";
import {
    addRegistration,
    cancelRegistration,
    markAttended,
    promoteRegistration,
    type EventResult,
} from "../actions";

export type RegistrationRow = {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    guests: number;
    answers: Record<string, string>;
    status: RegistrationStatus;
    attended: boolean;
    registeredAt: string;
    purged: boolean;
};

const STATUSES = ["all", "registered", "waitlisted", "cancelled"] as const;

/**
 * Who registered for an event (005 US4): find and filter, mark who came, move the first
 * on the waiting list up when a seat is free, cancel, add someone by hand, download.
 */
export function Registrations({
    eventId,
    questions,
    capacity,
    taken,
    firstWaitlistedId,
    canPromote,
    open,
    rows,
}: {
    eventId: string;
    questions: { id: string; label: string }[];
    capacity: number | null;
    taken: number;
    firstWaitlistedId: string | null;
    canPromote: boolean;
    open: boolean;
    rows: RegistrationRow[];
}) {
    const t = useTranslations("Events.registrations");
    const router = useRouter();
    const id = useId();
    const [query, setQuery] = useState("");
    const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<{ row: string; error: string } | null>(
        null,
    );

    const q = query.trim().toLowerCase();
    const shown = rows.filter(
        (r) =>
            (status === "all" || r.status === status) &&
            (!q ||
                [r.name, r.email, r.phone].some((v) =>
                    v?.toLowerCase().includes(q),
                )),
    );

    const act = (row: string, action: () => Promise<EventResult>) =>
        startTransition(async () => {
            setError(null);
            const res = await action();
            if (!res.ok) setError({ row, error: res.error });
            router.refresh();
        });

    return (
        <section
            aria-labelledby="registrations-heading"
            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2
                        id="registrations-heading"
                        className="font-heading text-heading text-xl font-semibold"
                    >
                        {t("heading")}
                    </h2>
                    <p className="text-sm" data-seats>
                        {t("seats", { taken, capacity: capacity ?? "∞" })}
                    </p>
                </div>
                <Button asChild variant="outline">
                    <a href={`/admin/events/${eventId}/export`} download>
                        <Download aria-hidden />
                        {t("export")}
                    </a>
                </Button>
            </div>

            <div className="flex flex-wrap items-end gap-3">
                <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                    <Label htmlFor={`${id}-q`}>{t("search")}</Label>
                    <Input
                        id={`${id}-q`}
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="h-11"
                    />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${id}-status`}>{t("statusFilter")}</Label>
                    <select
                        id={`${id}-status`}
                        value={status}
                        onChange={(e) =>
                            setStatus(
                                e.target.value as (typeof STATUSES)[number],
                            )
                        }
                        className={cn(NATIVE_FIELD, "h-11")}
                    >
                        {STATUSES.map((s) => (
                            <option key={s} value={s}>
                                {t(`status.${s}`)}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {shown.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("none")}</p>
            ) : (
                <ul className="divide-line flex flex-col divide-y">
                    {shown.map((r) => {
                        const name = r.name ?? t("purged");
                        return (
                            <li
                                key={r.id}
                                data-registration={r.id}
                                className="flex flex-col gap-2 py-3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="font-medium">{name}</p>
                                        <p className="text-muted-foreground text-sm break-all">
                                            {[r.email, r.phone]
                                                .filter(Boolean)
                                                .join(" · ")}
                                            {r.guests > 0 &&
                                                ` · ${t("guests", { count: r.guests })}`}
                                            {` · ${r.registeredAt}`}
                                        </p>
                                    </div>
                                    <StatusBadge
                                        domain="registration"
                                        status={r.status}
                                        label={t(`status.${r.status}`)}
                                    />
                                </div>
                                {questions.some((qq) => r.answers[qq.id]) && (
                                    <dl className="grid gap-1 text-sm sm:grid-cols-2">
                                        {questions
                                            .filter((qq) => r.answers[qq.id])
                                            .map((qq) => (
                                                <div key={qq.id}>
                                                    <dt className="text-muted-foreground">
                                                        {qq.label}
                                                    </dt>
                                                    <dd className="break-words">
                                                        {r.answers[qq.id]}
                                                    </dd>
                                                </div>
                                            ))}
                                    </dl>
                                )}
                                <div className="flex flex-wrap gap-2">
                                    {r.status === "registered" && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            aria-pressed={r.attended}
                                            aria-label={t("attendedLabel", {
                                                name,
                                            })}
                                            disabled={pending}
                                            onClick={() =>
                                                act(r.id, () =>
                                                    markAttended(
                                                        r.id,
                                                        !r.attended,
                                                    ),
                                                )
                                            }
                                        >
                                            {t("attended")}
                                        </Button>
                                    )}
                                    {r.id === firstWaitlistedId && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={
                                                !canPromote || !open || pending
                                            }
                                            aria-label={t("promoteLabel", {
                                                name,
                                            })}
                                            onClick={() =>
                                                act(r.id, () =>
                                                    promoteRegistration(r.id),
                                                )
                                            }
                                        >
                                            {t("promote")}
                                        </Button>
                                    )}
                                    {r.status !== "cancelled" && (
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    aria-label={t(
                                                        "cancelLabel",
                                                        { name },
                                                    )}
                                                >
                                                    {t("cancel")}
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>
                                                        {t("cancelTitle")}
                                                    </AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        {t("cancelBody", {
                                                            name,
                                                        })}
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>
                                                        {t("keep")}
                                                    </AlertDialogCancel>
                                                    <AlertDialogAction
                                                        variant="destructive"
                                                        onClick={() =>
                                                            act(r.id, () =>
                                                                cancelRegistration(
                                                                    r.id,
                                                                ),
                                                            )
                                                        }
                                                    >
                                                        {t("cancel")}
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    )}
                                </div>
                                {r.id === firstWaitlistedId && !canPromote && (
                                    <p className="text-muted-foreground text-sm">
                                        {t("noSeatHint")}
                                    </p>
                                )}
                                {error?.row === r.id && (
                                    <p
                                        role="alert"
                                        className="text-destructive text-sm"
                                    >
                                        {t(`errors.${error.error}`)}
                                    </p>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            {open && <AddRegistration eventId={eventId} />}
        </section>
    );
}

function AddRegistration({ eventId }: { eventId: string }) {
    const t = useTranslations("Events.registrations");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<EventResult<{
        status: string;
    }> | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<ManualRegistrationInput>({
        resolver: zodResolver(manualRegistrationSchema),
        defaultValues: { fullName: "", email: "", phone: "", guests: 0 },
    });

    const onSubmit = handleSubmit((values) =>
        startTransition(async () => {
            setResult(null);
            const res = await addRegistration(eventId, values);
            setResult(res);
            if (res.ok) {
                reset();
                router.refresh();
            }
        }),
    );

    const field = (
        name: "fullName" | "email" | "phone",
        props: React.ComponentProps<typeof Input> = {},
    ) => {
        const message = errors[name]?.message;
        return (
            <div className="flex min-w-44 flex-1 flex-col gap-1.5">
                <Label htmlFor={`${id}-${name}`}>{t(`fields.${name}`)}</Label>
                <Input
                    id={`${id}-${name}`}
                    className="h-11"
                    {...props}
                    {...(message
                        ? {
                              "aria-invalid": true,
                              "aria-describedby": `${id}-${name}-error`,
                          }
                        : {})}
                    {...register(name)}
                />
                {message && (
                    <p
                        id={`${id}-${name}-error`}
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
            aria-label={t("addHeading")}
            className="border-line flex flex-col gap-3 border-t pt-4"
        >
            <h3 className="font-semibold">{t("addHeading")}</h3>
            <div className="flex flex-wrap gap-3">
                {field("fullName")}
                {field("email", { type: "email", autoComplete: "off" })}
                {field("phone", { type: "tel", autoComplete: "off" })}
                <div className="flex w-28 flex-col gap-1.5">
                    <Label htmlFor={`${id}-guests`}>{t("fields.guests")}</Label>
                    <Input
                        id={`${id}-guests`}
                        type="number"
                        min={0}
                        max={GUESTS_MAX}
                        className="h-11"
                        {...register("guests", { valueAsNumber: true })}
                    />
                </div>
            </div>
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
                        ? t(`added.${result.status}`)
                        : t(`errors.${result.error}`)}
                </p>
            )}
            <div>
                <Button type="submit" className="h-11 px-5" pending={pending}>
                    {t("add")}
                </Button>
            </div>
        </form>
    );
}
