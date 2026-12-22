"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import {
    ITEM_DETAILS_MAX,
    ITEM_NOTE_MAX,
    ITEM_TITLE_MAX,
    programItemSchema,
    type ProgramItemInput,
} from "@/lib/validation/plans";
import { saveProgramItem, type PlanError } from "./actions";

type Choice = { value: string; label: string };

const EMPTY: ProgramItemInput = {
    slotDate: "",
    startTime: "",
    endTime: "",
    title: "",
    details: "",
    picId: "",
    note: "",
};

/**
 * Adds a row to a program frame (the "+" button, no `item`) or edits one (the pencil button):
 * time slot (day optional, for a program over several days), item, details, PIC and note.
 * The popup closes when the row is saved.
 */
export function ProgramItemDialog({
    planId,
    pics,
    item,
    label,
}: {
    planId: string;
    pics: Choice[];
    item?: { id: string; values: ProgramItemInput };
    /** Names the edit button for screen readers ("Edit: Ice breaker"). */
    label?: string;
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const uid = useId();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const [formError, setFormError] = useState<PlanError | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<ProgramItemInput>({
        resolver: zodResolver(programItemSchema),
        defaultValues: item?.values ?? EMPTY,
    });

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        startTransition(async () => {
            const res = await saveProgramItem(planId, item?.id ?? null, values);
            if (!res.ok) return setFormError(res.error);
            if (!item) reset(EMPTY);
            setOpen(false);
            router.refresh();
        });
    });

    const heading = item ? t("frame.edit") : t("frame.add");
    const fid = (name: keyof ProgramItemInput) => `${uid}-${name}`;
    const invalid = (name: keyof ProgramItemInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${fid(name)}-error`,
              }
            : {};
    const fieldError = (name: keyof ProgramItemInput) =>
        errors[name]?.message && (
            <p id={`${fid(name)}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const label_ = (name: keyof ProgramItemInput, required = false) => (
        <Label htmlFor={fid(name)}>
            {t(`frame.fields.${name}`)}
            {required && <span aria-hidden> *</span>}
        </Label>
    );
    const time = (name: "slotDate" | "startTime" | "endTime") => (
        <div className="flex flex-col gap-1.5">
            {label_(name, name === "startTime")}
            <Input
                id={fid(name)}
                type={name === "slotDate" ? "date" : "time"}
                className="h-10"
                aria-required={name === "startTime" || undefined}
                {...invalid(name)}
                {...register(name)}
            />
            {fieldError(name)}
        </div>
    );
    const area = (name: "details" | "note", max: number, rows: number) => (
        <div className="flex flex-col gap-1.5">
            {label_(name)}
            <textarea
                id={fid(name)}
                rows={rows}
                maxLength={max}
                className={cn(NATIVE_FIELD, "w-full py-2")}
                {...invalid(name)}
                {...register(name)}
            />
            {fieldError(name)}
        </div>
    );

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next) {
                    setFormError(null);
                    reset(item?.values ?? EMPTY);
                }
            }}
        >
            <DialogTrigger asChild>
                {item ? (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={label ?? heading}
                        title={heading}
                    >
                        <Pencil aria-hidden />
                    </Button>
                ) : (
                    <Button
                        type="button"
                        size="icon"
                        aria-label={heading}
                        title={heading}
                    >
                        <Plus aria-hidden />
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent
                closeLabel={t("chart.details.close")}
                className="max-w-xl"
                aria-describedby={undefined}
            >
                <DialogHeader>
                    <DialogTitle>{heading}</DialogTitle>
                </DialogHeader>
                <form
                    onSubmit={onSubmit}
                    noValidate
                    aria-label={heading}
                    className="flex flex-col gap-4"
                >
                    {formError && (
                        <p
                            role="alert"
                            className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                        >
                            {t(`errors.${formError}`)}
                        </p>
                    )}
                    <fieldset className="flex flex-col gap-2">
                        <legend className="mb-1 text-sm font-semibold">
                            {t("frame.fields.slot")}
                        </legend>
                        <div className="grid gap-3 sm:grid-cols-3">
                            {time("startTime")}
                            {time("endTime")}
                            {time("slotDate")}
                        </div>
                        <p className="text-muted-foreground text-sm">
                            {t("frame.slotHint")}
                        </p>
                    </fieldset>
                    <div className="flex flex-col gap-1.5">
                        {label_("title", true)}
                        <Input
                            id={fid("title")}
                            maxLength={ITEM_TITLE_MAX}
                            className="h-10"
                            aria-required
                            {...invalid("title")}
                            {...register("title")}
                        />
                        {fieldError("title")}
                    </div>
                    {area("details", ITEM_DETAILS_MAX, 5)}
                    <div className="flex flex-col gap-1.5">
                        {label_("picId")}
                        <NativeSelect
                            id={fid("picId")}
                            className="w-full"
                            {...register("picId")}
                        >
                            <option value="">{t("noPic")}</option>
                            {pics.map((p) => (
                                <option key={p.value} value={p.value}>
                                    {p.label}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                    {area("note", ITEM_NOTE_MAX, 2)}
                    <DialogFooter>
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {t("save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
