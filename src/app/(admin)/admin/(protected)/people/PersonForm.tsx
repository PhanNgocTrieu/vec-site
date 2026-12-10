"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACTIVITIES, FAITHS, GENDERS } from "@/lib/members/filter";
import {
    ADDRESS_MAX,
    EMAIL_MAX,
    FULL_NAME_MAX,
    MILESTONE_FOR_ACTIVITY,
    NOTE_MAX,
    OTHER_NAME_MAX,
    PHONE_MAX,
    personSchema,
    todayIso,
    type PersonInput,
} from "@/lib/validation/person";
import {
    createPerson,
    requestPersonChange,
    type PersonActionResult,
} from "./actions";

const FIELD =
    "border-input focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3 aria-invalid:border-destructive";

type TextField = Exclude<
    keyof PersonInput,
    "gender" | "faith" | "activity" | "consent" | "addMilestone"
>;

/**
 * Add a person (no personId: back to the list when added) or ask for changes to one
 * (004 US2, US11, plan 4.1–4.3, D31): the same form, sent as a change request that
 * someone who oversees the person approves; then on to `doneHref`. Used on the people
 * pages and on My groups. `memberships`: the person's current groups and board roles,
 * named in the reminder shown when they stop being active.
 */
export function PersonForm({
    personId,
    version,
    defaults,
    memberships = [],
    canMarkMilestones = false,
    doneHref,
    reloadHref,
}: {
    personId?: string;
    version?: number;
    defaults: PersonInput;
    memberships?: string[];
    /** milestones.manage (plan D32): offer the milestone that goes with leaving. */
    canMarkMilestones?: boolean;
    /** Where to go once a change request is sent. */
    doneHref?: string;
    /** This page, opened again with the current record (after a "stale" error). */
    reloadHref?: string;
}) {
    const t = useTranslations("Members");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<PersonActionResult | null>(null);
    const {
        register,
        handleSubmit,
        watch,
        formState: { errors },
    } = useForm<PersonInput>({
        resolver: zodResolver(personSchema),
        defaultValues: {
            ...defaults,
            addMilestone: canMarkMilestones && defaults.addMilestone,
        },
    });

    const activity = watch("activity");
    const addMilestone = watch("addMilestone");
    // Only when the activity changes to inactive in this form (plan 4.3).
    const leaving = activity !== "active" && activity !== defaults.activity;

    const save = (confirmDuplicate: boolean) =>
        handleSubmit((values) => {
            setResult(null);
            startTransition(async () => {
                const res =
                    personId && version !== undefined
                        ? await requestPersonChange(personId, version, values)
                        : await createPerson(values, { confirmDuplicate });
                setResult(res);
                if (res.ok)
                    router.push(
                        personId
                            ? (doneHref ??
                                  `/admin/people/${personId}?done=sent`)
                            : "/admin/people?done=added",
                    );
            });
        });

    const describe = (name: keyof PersonInput, hint?: boolean) => {
        const ids = [
            hint ? `${name}-hint` : null,
            errors[name] ? `${name}-error` : null,
        ].filter(Boolean);
        return {
            ...(errors[name] ? { "aria-invalid": true as const } : {}),
            ...(ids.length ? { "aria-describedby": ids.join(" ") } : {}),
        };
    };
    const error = (name: keyof PersonInput) => {
        const message = errors[name]?.message;
        return (
            message && (
                <p id={`${name}-error`} className="text-destructive text-sm">
                    {t(`errors.${message}`)}
                </p>
            )
        );
    };
    const text = (
        name: TextField,
        maxLength: number,
        { type = "text", required = false, hint = false } = {},
    ) => (
        <div className="flex flex-col gap-2">
            <Label htmlFor={name}>
                {t(`fields.${name}`)}
                {required && <span aria-hidden> *</span>}
            </Label>
            <Input
                id={name}
                type={type}
                maxLength={maxLength}
                className="h-10"
                aria-required={required || undefined}
                {...describe(name, hint)}
                {...register(name)}
            />
            {hint && (
                <p
                    id={`${name}-hint`}
                    className="text-muted-foreground text-sm"
                >
                    {t(`hints.${name}`)}
                </p>
            )}
            {error(name)}
        </div>
    );
    const select = (
        name: "gender" | "faith" | "activity",
        options: readonly string[],
        { empty, required = false }: { empty?: string; required?: boolean },
    ) => (
        <div className="flex flex-col gap-2">
            <Label htmlFor={name}>
                {t(`fields.${name}`)}
                {required && <span aria-hidden> *</span>}
            </Label>
            <select
                id={name}
                className={`${FIELD} h-10`}
                aria-required={required || undefined}
                {...describe(name)}
                {...register(name)}
            >
                {empty !== undefined && <option value="">{empty}</option>}
                {options.map((o) => (
                    <option key={o} value={o}>
                        {t(`${name}.${o}`)}
                    </option>
                ))}
            </select>
            {error(name)}
        </div>
    );

    return (
        <form
            onSubmit={save(false)}
            noValidate
            className="flex max-w-2xl flex-col gap-6"
        >
            {result && !result.ok && result.error !== "duplicates" && (
                <div
                    role="alert"
                    className="text-destructive bg-destructive/10 flex flex-col gap-2 rounded-lg p-3 text-sm"
                >
                    <p>{t(`errors.${result.error}`)}</p>
                    {result.error === "stale" && personId && (
                        <a
                            href={
                                reloadHref ?? `/admin/people/${personId}/edit`
                            }
                            className="font-medium underline underline-offset-4"
                        >
                            {t("reload")}
                        </a>
                    )}
                </div>
            )}

            {result && !result.ok && result.error === "duplicates" && (
                <div
                    role="alert"
                    className="bg-muted flex flex-col gap-3 rounded-lg border p-3 text-sm"
                >
                    <p className="font-medium">{t("duplicates.title")}</p>
                    <ul className="flex flex-col gap-2">
                        {result.duplicates.map((d) => (
                            <li key={d.id} data-duplicate>
                                <Link
                                    href={`/admin/people/${d.id}`}
                                    className="text-brand-gold-text font-medium underline underline-offset-4"
                                >
                                    {d.fullName}
                                </Link>
                                <span className="text-muted-foreground">
                                    {" · "}
                                    {d.householdName ?? t("noHousehold")}
                                    {" · "}
                                    {d.matches
                                        .map((m) =>
                                            t(
                                                `duplicates.match.${m as "name" | "phone" | "email"}`,
                                            ),
                                        )
                                        .join(", ")}
                                </span>
                            </li>
                        ))}
                    </ul>
                    <p>{t("duplicates.hint")}</p>
                    <div>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-10 px-4"
                            disabled={pending}
                            onClick={save(true)}
                        >
                            {t("duplicates.createAnyway")}
                        </Button>
                    </div>
                </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
                {text("fullName", FULL_NAME_MAX, { required: true })}
                {text("otherName", OTHER_NAME_MAX, { hint: true })}
                {select("faith", FAITHS, {
                    empty: t("choose"),
                    required: true,
                })}
                {select("activity", ACTIVITIES, {})}
                {select("gender", GENDERS, { empty: t("notGiven") })}
                {text("birthDate", 10, { type: "date" })}
                {text("phone", PHONE_MAX, { type: "tel" })}
                {text("email", EMAIL_MAX, { type: "email" })}
            </div>

            {leaving && (canMarkMilestones || memberships.length > 0) && (
                <div
                    data-leaving
                    className="flex flex-col gap-3 rounded-lg border p-3 text-sm"
                >
                    {canMarkMilestones && (
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                className="size-4"
                                {...register("addMilestone")}
                            />
                            {t("leaving.addMilestone", {
                                milestone: t(
                                    `leaving.milestone.${MILESTONE_FOR_ACTIVITY[activity as "moved_away" | "deceased"]}`,
                                ),
                            })}
                        </label>
                    )}
                    {canMarkMilestones && addMilestone && (
                        <div className="flex max-w-xs flex-col gap-2">
                            <Label htmlFor="milestoneOn">
                                {t("fields.milestoneOn")}
                            </Label>
                            <Input
                                id="milestoneOn"
                                type="date"
                                max={todayIso()}
                                className="h-10"
                                {...describe("milestoneOn")}
                                {...register("milestoneOn")}
                            />
                            {error("milestoneOn")}
                        </div>
                    )}
                    {memberships.length > 0 && (
                        <p>
                            {t("leaving.stillIn", {
                                list: memberships.join(", "),
                            })}
                        </p>
                    )}
                </div>
            )}

            <div className="flex flex-col gap-2">
                <Label htmlFor="address">{t("fields.address")}</Label>
                <textarea
                    id="address"
                    rows={2}
                    maxLength={ADDRESS_MAX}
                    className={`${FIELD} py-2`}
                    {...describe("address")}
                    {...register("address")}
                />
                {error("address")}
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="note">{t("fields.note")}</Label>
                <textarea
                    id="note"
                    rows={3}
                    maxLength={NOTE_MAX}
                    className={`${FIELD} py-2`}
                    {...describe("note", true)}
                    {...register("note")}
                />
                <p id="note-hint" className="text-muted-foreground text-sm">
                    {t("hints.note")}
                </p>
                {error("note")}
            </div>

            <label className="flex items-start gap-2 text-sm">
                <input
                    type="checkbox"
                    className="mt-0.5 size-4"
                    {...register("consent")}
                />
                {t("fields.consent")}
            </label>

            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    disabled={pending}
                >
                    {pending
                        ? t("saving")
                        : personId
                          ? t("sendRequest")
                          : t("add")}
                </Button>
            </div>
        </form>
    );
}
