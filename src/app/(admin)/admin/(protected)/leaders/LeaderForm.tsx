"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { DateField } from "@/components/admin/DateTimeFields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
    LEADER_NAME_MAX,
    LEADER_TITLE_MAX,
    leaderSchema,
    type LeaderInput,
} from "@/lib/validation/leaders";
import { addLeader, updateLeader, type LeaderActionResult } from "./actions";

export type Choice = { value: string; label: string };

const EMPTY: LeaderInput = {
    person: "",
    roleId: "",
    title: "",
    groupId: "",
    startedOn: "",
};

/**
 * Who, role, title, department or cell group and start date of an appointment. The person
 * is typed: a member from the suggestions, or any other name. With `leaderId` it changes
 * the appointment, else it adds one.
 */
export function LeaderForm({
    leaderId,
    members,
    roles,
    groups,
    defaults = EMPTY,
}: {
    leaderId?: string;
    /** Member names, suggested while typing. */
    members: string[];
    roles: Choice[];
    groups: Choice[];
    defaults?: LeaderInput;
    onDone?: () => void;
}) {
    const t = useTranslations("Leaders");
    const id = useId();
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<LeaderActionResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isDirty },
    } = useForm<LeaderInput>({
        resolver: zodResolver(leaderSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = leaderId
                ? await updateLeader(leaderId, values)
                : await addLeader(values);
            setResult(res);
            if (!res.ok) return;
            if (leaderId) {
                reset(values);
                router.refresh();
            } else {
                reset(EMPTY);
                router.push("/admin/leaders?done=added");
            }
        });
    });

    const field = (name: keyof LeaderInput) => `${id}-${name}`;
    const error = (name: keyof LeaderInput) =>
        errors[name]?.message && (
            <p id={`${field(name)}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof LeaderInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${field(name)}-error`,
              }
            : {};

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={leaderId ? t("editForm") : t("appointForm")}
            className="flex max-w-xl flex-col gap-4"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            {result?.ok && leaderId && !isDirty && (
                <p
                    role="status"
                    className="bg-success-bg text-success-fg rounded-md p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            <div className="flex flex-col gap-2">
                <Label htmlFor={field("person")}>{t("fields.person")}</Label>
                <Input
                    id={field("person")}
                    list={`${id}-members`}
                    autoComplete="off"
                    maxLength={LEADER_NAME_MAX}
                    className="h-10"
                    placeholder={t("personPlaceholder")}
                    {...invalid("person")}
                    {...register("person")}
                />
                <datalist id={`${id}-members`}>
                    {members.map((m) => (
                        <option key={m} value={m} />
                    ))}
                </datalist>
                {error("person")}
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor={field("roleId")}>{t("fields.role")}</Label>
                <NativeSelect
                    id={field("roleId")}
                    className="w-full"
                    {...invalid("roleId")}
                    {...register("roleId")}
                >
                    <option value="">{t("chooseRole")}</option>
                    {roles.map((r) => (
                        <option key={r.value} value={r.value}>
                            {r.label}
                        </option>
                    ))}
                </NativeSelect>
                {error("roleId")}
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor={field("title")}>{t("fields.title")}</Label>
                <Input
                    id={field("title")}
                    maxLength={LEADER_TITLE_MAX}
                    className="h-10"
                    placeholder={t("titlePlaceholder")}
                    {...invalid("title")}
                    {...register("title")}
                />
                {error("title")}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-2">
                    <Label htmlFor={field("groupId")}>
                        {t("fields.group")}
                    </Label>
                    <NativeSelect
                        id={field("groupId")}
                        className="w-full"
                        {...register("groupId")}
                    >
                        <option value="">{t("noGroup")}</option>
                        {groups.map((g) => (
                            <option key={g.value} value={g.value}>
                                {g.label}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
                <div className="flex flex-col gap-2">
                    <Label htmlFor={field("startedOn")}>
                        {t("fields.startedOn")}
                    </Label>
                    <DateField
                        control={control}
                        name="startedOn"
                        id={field("startedOn")}
                        label={t("fields.startedOn")}
                        {...invalid("startedOn")}
                    />
                    {error("startedOn")}
                </div>
            </div>
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {leaderId ? t("save") : t("appoint")}
                </Button>
            </div>
        </form>
    );
}

/** Appoint someone (members.manage). */
export function AddLeader(props: {
    members: string[];
    roles: Choice[];
    groups: Choice[];
}) {
    const t = useTranslations("Leaders");
    return (
        <section
            aria-labelledby="add-leader"
            className="border-line bg-surface-muted flex flex-col gap-3 rounded-md border p-3"
        >
            <h2 id="add-leader" className="font-semibold">
                {t("addHeading")}
            </h2>
            <LeaderForm {...props} />
        </section>
    );
}
