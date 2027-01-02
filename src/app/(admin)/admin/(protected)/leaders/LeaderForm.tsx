"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { DateField } from "@/components/admin/DateTimeFields";
import { NameCombobox } from "@/components/admin/NameCombobox";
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
import { updateLeader, type LeaderActionResult } from "./actions";
import type { Choice } from "./chart";

/**
 * Who, role, title, department or cell group and start date of an appointment. The person
 * is typed: a member from the suggestions, or any other name. People are added on the
 * leader team page, in their unit.
 */
export function LeaderForm({
    leaderId,
    members,
    roles,
    groups,
    defaults,
}: {
    leaderId: string;
    /** Member names, suggested while typing. */
    members: string[];
    roles: Choice[];
    groups: Choice[];
    defaults: LeaderInput;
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
            const res = await updateLeader(leaderId, values);
            setResult(res);
            if (!res.ok) return;
            reset(values);
            router.refresh();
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
            aria-label={t("editForm")}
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
            {result?.ok && !isDirty && (
                <p
                    role="status"
                    className="bg-success-bg text-success-fg rounded-md p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            <div className="flex flex-col gap-2">
                <Label htmlFor={field("person")}>{t("fields.person")}</Label>
                <Controller
                    control={control}
                    name="person"
                    render={({ field: { onChange, ...rest } }) => (
                        <NameCombobox
                            id={field("person")}
                            maxLength={LEADER_NAME_MAX}
                            placeholder={t("personPlaceholder")}
                            listLabel={t("memberList")}
                            options={members.map((name) => ({
                                id: name,
                                name,
                            }))}
                            {...invalid("person")}
                            {...rest}
                            selectedId={rest.value}
                            onValueChange={onChange}
                            onPick={(o) => onChange(o.name)}
                        />
                    )}
                />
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
                    {t("save")}
                </Button>
            </div>
        </form>
    );
}
