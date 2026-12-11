"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    GROUP_DESCRIPTION_MAX,
    GROUP_KINDS,
    GROUP_NAME_MAX,
    groupSchema,
    WEEKDAYS,
    type GroupInput,
} from "@/lib/validation/group";
import { createGroup, updateGroup, type GroupActionResult } from "./actions";
import { NATIVE_FIELD } from "@/components/ui/native-field";

const FIELD = `${NATIVE_FIELD} w-full`;

/**
 * Add a group (no groupId: then opens it to add people) or change its details. Without
 * canChangeKind (Core Team, plan D17) the kind is not offered and stays as it is.
 */
export function GroupForm({
    groupId,
    defaults = {
        kind: "small_group",
        nameEn: "",
        nameVi: "",
        description: "",
        meetingWeekday: "",
        meetingStart: "",
        meetingEnd: "",
    },
    canChangeKind = true,
}: {
    groupId?: string;
    defaults?: GroupInput;
    canChangeKind?: boolean;
}) {
    const t = useTranslations("Groups");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<GroupActionResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isDirty },
    } = useForm<GroupInput>({
        resolver: zodResolver(groupSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = groupId
                ? await updateGroup(groupId, values)
                : await createGroup(values);
            setResult(res);
            if (!res.ok) return;
            if (groupId) {
                reset(values);
                router.refresh();
            } else {
                router.push(`/admin/groups/${res.id}`);
            }
        });
    });

    const error = (name: keyof GroupInput) =>
        errors[name]?.message && (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof GroupInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${name}-error`,
              }
            : {};

    // Departments only (004 v1.6, plan D34).
    const isMinistry = useWatch({ control, name: "kind" }) === "ministry";

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={groupId ? t("editForm") : t("addTitle")}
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
            {result?.ok && groupId && !isDirty && (
                <p
                    aria-live="polite"
                    className="bg-success/10 text-success rounded-lg p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            {canChangeKind && (
                <div className="flex flex-col gap-2">
                    <Label htmlFor="kind">{t("fields.kind")}</Label>
                    <select
                        id="kind"
                        className={`${FIELD} h-10`}
                        {...register("kind")}
                    >
                        {GROUP_KINDS.map((k) => (
                            <option key={k} value={k}>
                                {t(`kind.${k}`)}
                            </option>
                        ))}
                    </select>
                </div>
            )}
            {(["nameVi", "nameEn"] as const).map((name) => (
                <div key={name} className="flex flex-col gap-2">
                    <Label htmlFor={name}>{t(`fields.${name}`)}</Label>
                    <Input
                        id={name}
                        maxLength={GROUP_NAME_MAX}
                        className="h-10"
                        {...invalid(name)}
                        {...register(name)}
                    />
                    {error(name)}
                </div>
            ))}
            <p className="text-muted-foreground -mt-2 text-sm">
                {t("nameHint")}
            </p>
            <div className="flex flex-col gap-2">
                <Label htmlFor="description">{t("fields.description")}</Label>
                <textarea
                    id="description"
                    rows={3}
                    maxLength={GROUP_DESCRIPTION_MAX}
                    className={`${FIELD} py-2`}
                    {...invalid("description")}
                    {...register("description")}
                />
                {error("description")}
            </div>
            {isMinistry && (
                <fieldset className="flex flex-col gap-3">
                    <legend className="mb-2 text-sm font-medium">
                        {t("meeting.legend")}
                    </legend>
                    <p className="text-muted-foreground -mt-1 text-sm">
                        {t("meeting.hint")}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="meetingWeekday">
                                {t("meeting.weekday")}
                            </Label>
                            <select
                                id="meetingWeekday"
                                className={`${FIELD} h-10`}
                                {...invalid("meetingWeekday")}
                                {...register("meetingWeekday")}
                            >
                                <option value="">{t("meeting.none")}</option>
                                {WEEKDAYS.map((d) => (
                                    <option key={d} value={String(d)}>
                                        {t(`meeting.weekdays.${d}`)}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {(["meetingStart", "meetingEnd"] as const).map(
                            (name) => (
                                <div key={name} className="flex flex-col gap-2">
                                    <Label htmlFor={name}>
                                        {t(`meeting.${name}`)}
                                    </Label>
                                    <Input
                                        id={name}
                                        type="time"
                                        className="h-10"
                                        {...invalid(name)}
                                        {...register(name)}
                                    />
                                </div>
                            ),
                        )}
                    </div>
                    {error("meetingWeekday")}
                    {error("meetingStart")}
                    {error("meetingEnd")}
                </fieldset>
            )}
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {groupId ? t("save") : t("create")}
                </Button>
            </div>
        </form>
    );
}
