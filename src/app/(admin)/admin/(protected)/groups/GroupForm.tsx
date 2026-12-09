"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    GROUP_DESCRIPTION_MAX,
    GROUP_KINDS,
    GROUP_NAME_MAX,
    groupSchema,
    type GroupInput,
} from "@/lib/validation/group";
import { createGroup, updateGroup, type GroupActionResult } from "./actions";

const FIELD =
    "border-input focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3";

/**
 * Add a group (no groupId: then opens it to add people) or change its details. Without
 * canChangeKind (Core Team, plan D17) the kind is not offered and stays as it is.
 */
export function GroupForm({
    groupId,
    defaults = { kind: "small_group", nameEn: "", nameVi: "", description: "" },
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
                    className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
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
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    disabled={pending}
                >
                    {groupId ? t("save") : t("create")}
                </Button>
            </div>
        </form>
    );
}
