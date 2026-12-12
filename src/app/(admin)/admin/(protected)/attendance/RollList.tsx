"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Circle } from "lucide-react";
import { PersonPicker } from "@/components/admin/people/PersonPicker";
import { Button } from "@/components/ui/button";
import type { EditState } from "@/lib/attendance/dates";
import { cn } from "@/lib/utils";
import type { RollRef } from "@/lib/validation/attendance";
import {
    findPeopleForAttendance,
    markNobodyCame,
    toggleAttendance,
    type AttendanceError,
} from "./actions";

export type RollPerson = {
    id: string;
    name: string;
    role: "lead" | "deputy" | "member" | null;
    isMember: boolean;
    present: boolean;
};

/**
 * The roll of one group on one day (005 US1, plan D2). Each tap saves that one person at
 * once; the screen changes straight away and goes back, with the reason on that row, if
 * the save fails. The count stays on top while scrolling.
 */
export function RollList({
    roll,
    state,
    startDate,
    taken,
    people,
}: {
    roll: RollRef;
    state: EditState;
    startDate: string;
    taken: boolean;
    people: RollPerson[];
}) {
    const t = useTranslations("Attendance");
    const router = useRouter();
    const editable = state === "open";
    const [present, setPresent] = useState(
        () => new Set(people.filter((p) => p.present).map((p) => p.id)),
    );
    const [saving, setSaving] = useState<Set<string>>(() => new Set());
    const [errors, setErrors] = useState<Record<string, AttendanceError>>({});
    const [isTaken, setTaken] = useState(taken);
    const [pageError, setPageError] = useState<AttendanceError | null>(null);
    const [pending, startTransition] = useTransition();
    const members = people.filter((p) => p.isMember).length;

    const toggle = async (person: RollPerson) => {
        if (!editable || saving.has(person.id)) return;
        const next = !present.has(person.id);
        const flip = (on: boolean) =>
            setPresent((s) => {
                const copy = new Set(s);
                if (on) copy.add(person.id);
                else copy.delete(person.id);
                return copy;
            });
        flip(next);
        setSaving((s) => new Set(s).add(person.id));
        setErrors((e) => {
            const copy = { ...e };
            delete copy[person.id];
            return copy;
        });
        const res = await toggleAttendance(roll, person.id, next).catch(
            () => ({ ok: false, error: "failed" }) as const,
        );
        setSaving((s) => {
            const copy = new Set(s);
            copy.delete(person.id);
            return copy;
        });
        if (res.ok) setTaken(true);
        else {
            flip(!next);
            setErrors((e) => ({ ...e, [person.id]: res.error }));
        }
    };

    const nobodyCame = () =>
        startTransition(async () => {
            setPageError(null);
            const res = await markNobodyCame(roll);
            if (res.ok) {
                setTaken(true);
                router.refresh();
            } else setPageError(res.error);
        });

    const roleLabel = (p: RollPerson) =>
        !p.isMember
            ? t("roles.visitor")
            : p.role === "lead" || p.role === "deputy"
              ? t(`roles.${p.role}`)
              : null;

    return (
        <div className="flex flex-col gap-3">
            <div
                data-roll-count
                aria-live="polite"
                className="bg-surface border-line shadow-card sticky top-0 z-10 flex items-baseline justify-between gap-3 rounded-md border px-4 py-3"
            >
                <span className="text-lg font-semibold">
                    {t("presentCount", { count: present.size })}
                </span>
                <span className="text-muted-foreground text-sm">
                    {t("memberCount", { count: members })}
                </span>
            </div>

            {!editable && (
                <p
                    role="note"
                    className="bg-info-bg text-info-fg rounded-md p-3 text-sm"
                >
                    {t(`readOnly.${state}`, { date: startDate })}
                </p>
            )}
            {editable && !isTaken && (
                <p className="text-muted-foreground text-sm">{t("notTaken")}</p>
            )}
            {pageError && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${pageError}`)}
                </p>
            )}

            <ul className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y overflow-hidden border">
                {people.map((p) => {
                    const on = present.has(p.id);
                    const role = roleLabel(p);
                    const error = errors[p.id];
                    return (
                        <li key={p.id} data-person={p.id}>
                            <button
                                type="button"
                                aria-pressed={on}
                                disabled={!editable}
                                onClick={() => toggle(p)}
                                aria-describedby={
                                    error ? `roll-error-${p.id}` : undefined
                                }
                                className={cn(
                                    "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors",
                                    on
                                        ? "bg-success-bg"
                                        : "hover:bg-surface-muted",
                                    !editable && "cursor-default",
                                )}
                            >
                                {on ? (
                                    <Check
                                        aria-hidden
                                        className="text-success-fg size-6 shrink-0"
                                    />
                                ) : (
                                    <Circle
                                        aria-hidden
                                        className="text-muted-foreground size-6 shrink-0"
                                    />
                                )}
                                <span className="flex min-w-0 flex-1 flex-col">
                                    <span className="text-base font-medium break-words">
                                        {p.name}
                                    </span>
                                    {role && (
                                        <span className="text-muted-foreground text-sm">
                                            {role}
                                        </span>
                                    )}
                                </span>
                                <span
                                    className={cn(
                                        "shrink-0 text-sm font-semibold",
                                        on
                                            ? "text-success-fg"
                                            : "text-muted-foreground",
                                    )}
                                >
                                    {on ? t("present") : t("absent")}
                                </span>
                            </button>
                            {error && (
                                <p
                                    id={`roll-error-${p.id}`}
                                    role="alert"
                                    className="bg-danger-bg text-danger-fg px-4 py-2 text-sm"
                                >
                                    {t("rowError")} {t(`errors.${error}`)}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>

            {editable && !isTaken && present.size === 0 && (
                <div>
                    <Button
                        type="button"
                        variant="outline"
                        className="h-12 px-5"
                        pending={pending}
                        onClick={nobodyCame}
                    >
                        {t("nobodyCame")}
                    </Button>
                </div>
            )}
            {isTaken && present.size === 0 && (
                <p className="text-muted-foreground text-sm">
                    {t("nobodyCameDone")}
                </p>
            )}

            {editable && (
                <PersonPicker
                    heading={t("addVisitor")}
                    find={findPeopleForAttendance}
                >
                    {(chosen, done) => (
                        <AddVisitor
                            roll={roll}
                            personId={chosen.id}
                            already={present.has(chosen.id)}
                            done={() => {
                                done();
                                router.refresh();
                            }}
                        />
                    )}
                </PersonPicker>
            )}
        </div>
    );
}

function AddVisitor({
    roll,
    personId,
    already,
    done,
}: {
    roll: RollRef;
    personId: string;
    already: boolean;
    done: () => void;
}) {
    const t = useTranslations("Attendance");
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<AttendanceError | null>(null);
    if (already) return <p className="text-sm">{t("alreadyPresent")}</p>;
    return (
        <div className="flex flex-col gap-2">
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-2 text-sm"
                >
                    {t(`errors.${error}`)}
                </p>
            )}
            <div>
                <Button
                    type="button"
                    className="h-12 px-5"
                    pending={pending}
                    onClick={() =>
                        startTransition(async () => {
                            const res = await toggleAttendance(
                                roll,
                                personId,
                                true,
                            );
                            if (res.ok) done();
                            else setError(res.error);
                        })
                    }
                >
                    {t("markPresent")}
                </Button>
            </div>
        </div>
    );
}
