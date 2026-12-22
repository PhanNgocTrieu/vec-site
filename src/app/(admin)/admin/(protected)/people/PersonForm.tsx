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
import { NativeSelect } from "@/components/ui/native-select";
import {
    ACTIVITIES,
    BAPTISMS,
    FAITHFULS,
    FAITHS,
    GENDERS,
    MARITAL_STATUSES,
} from "@/lib/members/filter";
import {
    ADDRESS_MAX,
    EMAIL_MAX,
    ETHNICITY_MAX,
    FULL_NAME_MAX,
    NOTE_MAX,
    OTHER_NAME_MAX,
    PHONE_MAX,
    PLACE_MAX,
    STUDY_WORK_MAX,
    personSchema,
    type PersonInput,
} from "@/lib/validation/person";
import { createPerson, updatePerson, type PersonActionResult } from "./actions";
import { NATIVE_FIELD } from "@/components/ui/native-field";

const FIELD = `${NATIVE_FIELD} w-full`;

type TextField = Exclude<
    keyof PersonInput,
    | "gender"
    | "faith"
    | "activity"
    | "consent"
    | "baptism"
    | "maritalStatus"
    | "faithful"
>;

/**
 * Add a person (no personId: back to the list when added) or edit one (back to the
 * profile). `memberships`: the person's current groups, named in the reminder shown when
 * they stop being active.
 */
export function PersonForm({
    personId,
    version,
    defaults,
    memberships = [],
}: {
    personId?: string;
    version?: number;
    defaults: PersonInput;
    memberships?: string[];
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
        defaultValues: defaults,
    });

    const activity = watch("activity");
    // Only when the activity changes to inactive in this form.
    const leaving = activity !== "active" && activity !== defaults.activity;

    const save = (confirmDuplicate: boolean) =>
        handleSubmit((values) => {
            setResult(null);
            startTransition(async () => {
                const res =
                    personId && version !== undefined
                        ? await updatePerson(personId, version, values)
                        : await createPerson(values, { confirmDuplicate });
                setResult(res);
                if (res.ok)
                    router.push(
                        personId
                            ? `/admin/people/${personId}?done=saved`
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
        name:
            | "gender"
            | "faith"
            | "activity"
            | "baptism"
            | "maritalStatus"
            | "faithful",
        options: readonly string[],
        { empty, required = false }: { empty?: string; required?: boolean },
    ) => (
        <div className="flex flex-col gap-2">
            <Label htmlFor={name}>
                {t(`fields.${name}`)}
                {required && <span aria-hidden> *</span>}
            </Label>
            <NativeSelect
                id={name}
                className="w-full"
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
            </NativeSelect>
            {error(name)}
        </div>
    );

    /** A group of related fields, the same groups as the profile's Information card. */
    const group = (
        key:
            | "personal"
            | "contact"
            | "address"
            | "church"
            | "education"
            | "other",
        children: React.ReactNode,
    ) => (
        <fieldset
            data-form-group={key}
            className="border-line flex flex-col gap-4 border-t pt-4"
        >
            <legend className="text-heading float-left mb-4 w-full text-lg font-semibold">
                {key === "church" ? t("sections.church") : t(`profile.${key}`)}
            </legend>
            {children}
        </fieldset>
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
                    className="bg-danger-bg text-danger-fg flex flex-col gap-2 rounded-md p-3 text-sm"
                >
                    <p>{t(`errors.${result.error}`)}</p>
                    {result.error === "stale" && personId && (
                        <a
                            href={`/admin/people/${personId}/edit`}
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
                    className="border-line bg-surface-muted flex flex-col gap-3 rounded-md border p-3 text-sm"
                >
                    <p className="font-medium">{t("duplicates.title")}</p>
                    <ul className="flex flex-col gap-2">
                        {result.duplicates.map((d) => (
                            <li key={d.id} data-duplicate>
                                <Link
                                    href={`/admin/people/${d.id}`}
                                    className="text-gold-text font-medium underline underline-offset-4"
                                >
                                    {d.fullName}
                                </Link>
                                <span className="text-muted-foreground">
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
                            pending={pending}
                            onClick={save(true)}
                        >
                            {t("duplicates.createAnyway")}
                        </Button>
                    </div>
                </div>
            )}

            {group(
                "personal",
                <div className="grid gap-4 sm:grid-cols-2">
                    {text("fullName", FULL_NAME_MAX, { required: true })}
                    {text("otherName", OTHER_NAME_MAX, { hint: true })}
                    {select("gender", GENDERS, { empty: t("notGiven") })}
                    {text("birthDate", 10, { type: "date" })}
                    {text("ethnicity", ETHNICITY_MAX)}
                    {select("maritalStatus", MARITAL_STATUSES, {
                        empty: t("notGiven"),
                    })}
                    {text("marriedOn", 10, { type: "date" })}
                </div>,
            )}

            {group(
                "contact",
                <div className="grid gap-4 sm:grid-cols-2">
                    {text("phone", PHONE_MAX, { type: "tel" })}
                    {text("email", EMAIL_MAX, { type: "email" })}
                </div>,
            )}

            {group(
                "address",
                <>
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
                    <div className="grid gap-4 sm:grid-cols-2">
                        {text("village", PLACE_MAX)}
                        {text("commune", PLACE_MAX)}
                        {text("district", PLACE_MAX)}
                        {text("province", PLACE_MAX)}
                    </div>
                </>,
            )}

            {group(
                "church",
                <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {select("faith", FAITHS, {
                            empty: t("choose"),
                            required: true,
                        })}
                        {select("activity", ACTIVITIES, {})}
                        {select("baptism", BAPTISMS, { empty: t("notGiven") })}
                        {select("faithful", FAITHFULS, {
                            empty: t("notGiven"),
                        })}
                        {text("joinedOn", 10, { type: "date" })}
                        {text("formerChurch", STUDY_WORK_MAX)}
                    </div>
                    {leaving && memberships.length > 0 && (
                        <p
                            data-leaving
                            className="border-line bg-surface-muted rounded-md border p-3 text-sm"
                        >
                            {t("leaving.stillIn", {
                                list: memberships.join(", "),
                            })}
                        </p>
                    )}
                </>,
            )}

            {group(
                "education",
                <div className="grid gap-4 sm:grid-cols-2">
                    {text("school", STUDY_WORK_MAX)}
                    {text("major", STUDY_WORK_MAX)}
                    {text("occupation", STUDY_WORK_MAX)}
                </div>,
            )}

            {group(
                "other",
                <>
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
                        <p
                            id="note-hint"
                            className="text-muted-foreground text-sm"
                        >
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
                </>,
            )}

            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {pending ? t("saving") : personId ? t("save") : t("add")}
                </Button>
            </div>
        </form>
    );
}
