"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    MILESTONE_TYPE_NAME_MAX,
    milestoneTypeSchema,
    type MilestoneTypeInput,
} from "@/lib/validation/milestone";
import {
    createMilestoneType,
    renameMilestoneType,
    setMilestoneTypeArchived,
    type MilestoneTypeActionResult,
} from "./actions";

/** Add a type (no code) or rename one, in place on the list page. */
export function MilestoneTypeForm({
    code,
    defaults = { nameEn: "", nameVi: "" },
    onDone,
}: {
    code?: string;
    defaults?: MilestoneTypeInput;
    onDone?: () => void;
}) {
    const t = useTranslations("MilestoneTypes");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<MilestoneTypeActionResult | null>(
        null,
    );
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<MilestoneTypeInput>({
        resolver: zodResolver(milestoneTypeSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = code
                ? await renameMilestoneType(code, values)
                : await createMilestoneType(values);
            setResult(res);
            if (res.ok) {
                if (!code) reset();
                onDone?.();
                router.refresh();
            }
        });
    });

    const field = (name: keyof MilestoneTypeInput) => {
        const message = errors[name]?.message;
        const fid = `${id}-${name}`;
        return (
            <div className="flex flex-1 flex-col gap-1.5">
                <Label htmlFor={fid}>{t(`fields.${name}`)}</Label>
                <Input
                    id={fid}
                    maxLength={MILESTONE_TYPE_NAME_MAX}
                    className="h-10"
                    {...(message
                        ? {
                              "aria-invalid": true,
                              "aria-describedby": `${fid}-error`,
                          }
                        : {})}
                    {...register(name)}
                />
                {message && (
                    <p id={`${fid}-error`} className="text-destructive text-sm">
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
            aria-label={code ? t("renameForm") : t("addForm")}
            className="flex flex-col gap-3"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-2 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
                {field("nameEn")}
                {field("nameVi")}
            </div>
            <div className="flex gap-2">
                <Button type="submit" className="h-10 px-4" disabled={pending}>
                    {code ? t("save") : t("add")}
                </Button>
                {onDone && (
                    <Button
                        type="button"
                        variant="outline"
                        className="h-10 px-4"
                        onClick={onDone}
                    >
                        {t("cancel")}
                    </Button>
                )}
            </div>
        </form>
    );
}

/** One type in the list: rename in place, archive or bring back. */
export function MilestoneTypeRow({
    code,
    nameEn,
    nameVi,
    archived,
}: {
    code: string;
    nameEn: string;
    nameVi: string;
    archived: boolean;
}) {
    const t = useTranslations("MilestoneTypes");
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState(false);

    if (editing)
        return (
            <MilestoneTypeForm
                code={code}
                defaults={{ nameEn, nameVi }}
                onDone={() => setEditing(false)}
            />
        );
    return (
        <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={archived ? "text-muted-foreground" : undefined}>
                <span className="font-medium">{nameVi}</span>
                {" · "}
                {nameEn}
                {archived && ` · ${t("archived")}`}
            </p>
            <div className="flex gap-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={t("renameLabel", { name: nameEn })}
                    onClick={() => setEditing(true)}
                >
                    {t("rename")}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    aria-label={t(archived ? "restoreLabel" : "archiveLabel", {
                        name: nameEn,
                    })}
                    onClick={() =>
                        startTransition(async () => {
                            const res = await setMilestoneTypeArchived(
                                code,
                                !archived,
                            );
                            setFailed(!res.ok);
                            if (res.ok) router.refresh();
                        })
                    }
                >
                    {archived ? t("restore") : t("archive")}
                </Button>
            </div>
            {failed && (
                <p role="alert" className="text-destructive w-full text-sm">
                    {t("errors.failed")}
                </p>
            )}
        </div>
    );
}
