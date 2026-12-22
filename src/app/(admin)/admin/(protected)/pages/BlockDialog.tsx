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
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    blockSchema,
    type BlockInput,
    type PublicPage,
} from "@/lib/validation/pages";
import { saveBlock, type PageActionError } from "./actions";

const EMPTY: BlockInput = {
    titleEn: "",
    titleVi: "",
    bodyEn: "",
    bodyVi: "",
    sortOrder: "100",
    enabled: true,
};

/**
 * Adds a content block to a public page (the "+" button, no `block`) or edits one (the
 * pencil button). The form opens in a popup and closes when the block is saved.
 */
export function BlockDialog({
    page,
    block,
    label,
}: {
    page: PublicPage;
    block?: { id: string; values: BlockInput };
    /** Names the edit button for screen readers ("Edit block X"). */
    label?: string;
}) {
    const t = useTranslations("PublicPages");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const [formError, setFormError] = useState<PageActionError | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<BlockInput>({
        resolver: zodResolver(blockSchema),
        defaultValues: block?.values ?? EMPTY,
    });

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        startTransition(async () => {
            const res = await saveBlock(page, block?.id ?? null, values);
            if (!res.ok) return setFormError(res.error);
            if (!block) reset(EMPTY);
            setOpen(false);
            router.refresh();
        });
    });

    const error = (name: keyof BlockInput) =>
        errors[name]?.message && (
            <p id={`block-${name}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof BlockInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `block-${name}-error`,
              }
            : {};
    const heading = block ? t("blocks.edit") : t("blocks.add");

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next) {
                    setFormError(null);
                    reset(block?.values ?? EMPTY);
                }
            }}
        >
            <DialogTrigger asChild>
                {block ? (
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
                closeLabel={t("close")}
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
                    {(["Vi", "En"] as const).map((lang) => (
                        <fieldset
                            key={lang}
                            className="border-line flex flex-col gap-3 rounded-md border p-3"
                        >
                            <legend className="px-1 text-sm font-semibold">
                                {t(`languages.${lang}`)}
                            </legend>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor={`block-title${lang}`}>
                                    {t("blocks.fields.title")}
                                </Label>
                                <Input
                                    id={`block-title${lang}`}
                                    maxLength={200}
                                    className="h-10"
                                    {...invalid(`title${lang}`)}
                                    {...register(`title${lang}`)}
                                />
                                {error(`title${lang}`)}
                            </div>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor={`block-body${lang}`}>
                                    {t("blocks.fields.body")}
                                </Label>
                                <textarea
                                    id={`block-body${lang}`}
                                    rows={5}
                                    maxLength={20000}
                                    className={`${NATIVE_FIELD} w-full py-2`}
                                    {...invalid(`body${lang}`)}
                                    {...register(`body${lang}`)}
                                />
                                {error(`body${lang}`)}
                            </div>
                        </fieldset>
                    ))}
                    <div className="flex flex-wrap items-end gap-4">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="block-sortOrder">
                                {t("blocks.fields.sortOrder")}
                            </Label>
                            <Input
                                id="block-sortOrder"
                                inputMode="numeric"
                                className="h-10 w-28"
                                {...invalid("sortOrder")}
                                {...register("sortOrder")}
                            />
                            {error("sortOrder")}
                        </div>
                        <label className="flex items-center gap-2 pb-2 text-sm">
                            <input
                                type="checkbox"
                                className="accent-primary size-4"
                                {...register("enabled")}
                            />
                            {t("blocks.fields.enabled")}
                        </label>
                    </div>
                    <p className="text-ink-muted text-sm">
                        {t("blocks.orderHint")}
                    </p>
                    <DialogFooter>
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {block ? t("save") : t("blocks.create")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
