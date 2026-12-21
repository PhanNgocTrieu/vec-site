"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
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
import {
    MILESTONE_MAX,
    milestoneSchema,
    type MilestoneInput,
} from "@/lib/validation/person";
import { saveMilestone, type MilestoneError } from "./actions";

const EMPTY: MilestoneInput = { content: "", happenedOn: "" };

/**
 * Adds a milestone to a person (the "+" button, no `milestone`) or edits one (the pencil
 * button). The form opens in a popup and closes when it is saved. The text is typed freely.
 */
export function MilestoneDialog({
    personId,
    milestone,
    label,
}: {
    personId: string;
    milestone?: { id: string; values: MilestoneInput };
    /** Names the edit button for screen readers ("Edit milestone X"). */
    label?: string;
}) {
    const t = useTranslations("Members");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const [formError, setFormError] = useState<MilestoneError | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<MilestoneInput>({
        resolver: zodResolver(milestoneSchema),
        defaultValues: milestone?.values ?? EMPTY,
    });

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        startTransition(async () => {
            const res = await saveMilestone(
                personId,
                milestone?.id ?? null,
                values,
            );
            if (!res.ok) return setFormError(res.error);
            if (!milestone) reset(EMPTY);
            setOpen(false);
            router.refresh();
        });
    });

    const heading = milestone ? t("milestones.edit") : t("milestones.add");
    const fieldError = (name: keyof MilestoneInput) =>
        errors[name]?.message && (
            <p
                id={`milestone-${name}-error`}
                className="text-destructive text-sm"
            >
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof MilestoneInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `milestone-${name}-error`,
              }
            : {};

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next) {
                    setFormError(null);
                    reset(milestone?.values ?? EMPTY);
                }
            }}
        >
            <DialogTrigger asChild>
                {milestone ? (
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
                closeLabel={t("milestones.close")}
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
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="milestone-content">
                            {t("milestones.fields.content")}
                            <span aria-hidden> *</span>
                        </Label>
                        <Input
                            id="milestone-content"
                            maxLength={MILESTONE_MAX}
                            className="h-10"
                            aria-required
                            {...invalid("content")}
                            {...register("content")}
                        />
                        <p className="text-ink-muted text-sm">
                            {t("milestones.hint")}
                        </p>
                        {fieldError("content")}
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="milestone-happenedOn">
                            {t("milestones.fields.happenedOn")}
                        </Label>
                        <Input
                            id="milestone-happenedOn"
                            type="date"
                            className="h-10 w-48"
                            {...invalid("happenedOn")}
                            {...register("happenedOn")}
                        />
                        {fieldError("happenedOn")}
                    </div>
                    <DialogFooter>
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {t("milestones.save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
