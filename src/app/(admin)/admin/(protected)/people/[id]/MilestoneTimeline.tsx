"use client";

import { zodResolver } from "@hookform/resolvers/zod";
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
import {
    formatMilestoneDate,
    milestoneParts,
    type Precision,
} from "@/lib/members/milestone-date";
import {
    MILESTONE_NOTE_MAX,
    milestoneSchema,
    type MilestoneInput,
    type MilestoneValues,
} from "@/lib/validation/milestone";
import {
    addMilestone,
    deleteMilestone,
    updateMilestone,
    type MilestoneActionResult,
} from "./actions";

export type MilestoneItem = {
    id: string;
    typeCode: string;
    typeName: string;
    typeArchived: boolean;
    occurredOn: string;
    precision: Precision;
    note: string | null;
};
export type MilestoneTypeOption = { code: string; name: string };

const FIELD =
    "border-input focus-visible:ring-ring/50 h-10 w-full rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3 aria-invalid:border-destructive";

/**
 * A person's milestones, oldest first (004 US4). With members.manage: add, edit and
 * delete. New milestones only offer types in use; old ones keep an archived type.
 */
export function MilestoneTimeline({
    personId,
    milestones,
    types,
    canManage,
}: {
    personId: string;
    milestones: MilestoneItem[];
    types: MilestoneTypeOption[];
    canManage: boolean;
}) {
    const t = useTranslations("Milestones");
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState<string | null>(null);

    return (
        <div className="flex flex-col gap-4">
            {milestones.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("empty")}</p>
            ) : (
                <ol className="flex flex-col gap-3 border-l-2 pl-4">
                    {milestones.map((m) => (
                        <li key={m.id} data-milestone className="text-sm">
                            {editing === m.id ? (
                                <MilestoneForm
                                    types={types}
                                    current={m}
                                    onDone={() => setEditing(null)}
                                    save={(v) => updateMilestone(m.id, v)}
                                />
                            ) : (
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <div>
                                        <p>
                                            <span
                                                data-milestone-date
                                                className="font-medium tabular-nums"
                                            >
                                                {formatMilestoneDate(
                                                    m.occurredOn,
                                                    m.precision,
                                                )}
                                            </span>
                                            {" · "}
                                            <span data-milestone-type>
                                                {m.typeName}
                                            </span>
                                        </p>
                                        {m.note && (
                                            <p className="text-muted-foreground">
                                                {m.note}
                                            </p>
                                        )}
                                    </div>
                                    {canManage && (
                                        <div className="flex gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                aria-label={t("editLabel", {
                                                    name: m.typeName,
                                                })}
                                                onClick={() => setEditing(m.id)}
                                            >
                                                {t("edit")}
                                            </Button>
                                            <DeleteMilestone item={m} />
                                        </div>
                                    )}
                                </div>
                            )}
                        </li>
                    ))}
                </ol>
            )}
            {canManage &&
                (adding ? (
                    <MilestoneForm
                        types={types}
                        onDone={() => setAdding(false)}
                        save={(v) => addMilestone(personId, v)}
                    />
                ) : (
                    <div>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-10 px-4"
                            onClick={() => setAdding(true)}
                        >
                            {t("add")}
                        </Button>
                    </div>
                ))}
        </div>
    );
}

function DeleteMilestone({ item }: { item: MilestoneItem }) {
    const t = useTranslations("Milestones");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState(false);
    const label = `${formatMilestoneDate(item.occurredOn, item.precision)} · ${item.typeName}`;

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    aria-label={t("deleteLabel", { name: item.typeName })}
                >
                    {t("delete")}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {t("deleteBody", { milestone: label })}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {failed && (
                    <p role="alert" className="text-destructive text-sm">
                        {t("errors.failed")}
                    </p>
                )}
                <AlertDialogFooter>
                    <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        onClick={() =>
                            startTransition(async () => {
                                const res = await deleteMilestone(item.id);
                                setFailed(!res.ok);
                                router.refresh();
                            })
                        }
                    >
                        {t("deleteConfirm")}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

function MilestoneForm({
    types,
    current,
    onDone,
    save,
}: {
    types: MilestoneTypeOption[];
    current?: MilestoneItem;
    onDone: () => void;
    save: (values: MilestoneInput) => Promise<MilestoneActionResult>;
}) {
    const t = useTranslations("Milestones");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<MilestoneActionResult | null>(null);
    const parts = current
        ? milestoneParts(current.occurredOn, current.precision)
        : null;
    const {
        register,
        handleSubmit,
        getValues,
        formState: { errors },
    } = useForm<MilestoneInput, unknown, MilestoneValues>({
        resolver: zodResolver(milestoneSchema),
        defaultValues: {
            typeCode: current?.typeCode ?? "",
            year: parts ? String(parts.year) : "",
            month: parts?.month ? String(parts.month) : "",
            day: parts?.day ? String(parts.day) : "",
            note: current?.note ?? "",
        },
    });
    // An edited milestone keeps its type even when that type is archived.
    const options =
        current && current.typeArchived
            ? [
                  ...types,
                  {
                      code: current.typeCode,
                      name: t("archivedType", { name: current.typeName }),
                  },
              ]
            : types;

    const onSubmit = handleSubmit(() => {
        setResult(null);
        startTransition(async () => {
            const res = await save(getValues());
            setResult(res);
            if (res.ok) {
                onDone();
                router.refresh();
            }
        });
    });

    const fid = (name: string) => `${id}-${name}`;
    const invalid = (name: keyof MilestoneInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": fid(`${name}-error`),
              }
            : {};
    const error = (name: keyof MilestoneInput) =>
        errors[name]?.message && (
            <p id={fid(`${name}-error`)} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={current ? t("editForm") : t("addForm")}
            className="flex flex-col gap-3 rounded-lg border p-3"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-2 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid("type")}>{t("fields.type")}</Label>
                <select
                    id={fid("type")}
                    className={FIELD}
                    {...invalid("typeCode")}
                    {...register("typeCode")}
                >
                    <option value="">{t("choose")}</option>
                    {options.map((o) => (
                        <option key={o.code} value={o.code}>
                            {o.name}
                        </option>
                    ))}
                </select>
                {error("typeCode")}
            </div>
            <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1.5 text-sm font-medium">
                    {t("fields.date")}
                </legend>
                <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                        <Label htmlFor={fid("year")} className="font-normal">
                            {t("fields.year")}
                        </Label>
                        <Input
                            id={fid("year")}
                            inputMode="numeric"
                            maxLength={4}
                            className="h-10"
                            {...invalid("year")}
                            {...register("year")}
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <Label htmlFor={fid("month")} className="font-normal">
                            {t("fields.month")}
                        </Label>
                        <select
                            id={fid("month")}
                            className={FIELD}
                            {...register("month")}
                        >
                            <option value="">{t("unknown")}</option>
                            {Array.from({ length: 12 }, (_, i) => (
                                <option key={i + 1} value={String(i + 1)}>
                                    {String(i + 1).padStart(2, "0")}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex flex-col gap-1">
                        <Label htmlFor={fid("day")} className="font-normal">
                            {t("fields.day")}
                        </Label>
                        <select
                            id={fid("day")}
                            className={FIELD}
                            {...register("day")}
                        >
                            <option value="">{t("unknown")}</option>
                            {Array.from({ length: 31 }, (_, i) => (
                                <option key={i + 1} value={String(i + 1)}>
                                    {String(i + 1).padStart(2, "0")}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
                <p className="text-muted-foreground text-sm">{t("dateHint")}</p>
                {error("year")}
            </fieldset>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={fid("note")}>{t("fields.note")}</Label>
                <Input
                    id={fid("note")}
                    maxLength={MILESTONE_NOTE_MAX}
                    className="h-10"
                    {...invalid("note")}
                    {...register("note")}
                />
                {error("note")}
            </div>
            <div className="flex gap-2">
                <Button type="submit" className="h-10 px-4" disabled={pending}>
                    {pending ? t("saving") : t("save")}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4"
                    onClick={onDone}
                >
                    {t("cancel")}
                </Button>
            </div>
        </form>
    );
}
