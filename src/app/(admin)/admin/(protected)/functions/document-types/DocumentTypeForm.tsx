"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    DOCUMENT_PARTS,
    DOCUMENT_TYPE_NAME_MAX,
    documentTypeSchema,
    type DocumentTypeInput,
} from "@/lib/validation/documents";
import {
    createDocumentType,
    updateDocumentType,
    type DocumentTypeActionResult,
} from "./actions";

/** Add a document type (no typeId) or change one; the part cannot change afterwards. */
export function DocumentTypeForm({
    typeId,
    defaults,
}: {
    typeId?: string;
    defaults: DocumentTypeInput;
}) {
    const t = useTranslations("DocumentTypes");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<DocumentTypeActionResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isDirty },
    } = useForm<DocumentTypeInput>({
        resolver: zodResolver(documentTypeSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = typeId
                ? await updateDocumentType(typeId, values)
                : await createDocumentType(values);
            setResult(res);
            if (!res.ok) return;
            if (typeId) {
                reset(values);
                router.refresh();
            } else {
                router.push("/admin/functions/document-types?done=added");
            }
        });
    });

    const error = (name: keyof DocumentTypeInput) =>
        errors[name]?.message && (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof DocumentTypeInput) =>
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
            aria-label={typeId ? t("editForm") : t("addTitle")}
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
            {result?.ok && typeId && !isDirty && (
                <p
                    role="status"
                    className="bg-success-bg text-success-fg rounded-md p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            <div className="flex max-w-60 flex-col gap-2">
                <Label htmlFor="part">{t("fields.part")}</Label>
                <select
                    id="part"
                    disabled={Boolean(typeId)}
                    className={`${NATIVE_FIELD} h-10 w-full`}
                    {...register("part")}
                >
                    {DOCUMENT_PARTS.map((p) => (
                        <option key={p} value={p}>
                            {t(`parts.${p}`)}
                        </option>
                    ))}
                </select>
            </div>
            {(["nameVi", "nameEn"] as const).map((name) => (
                <div key={name} className="flex flex-col gap-2">
                    <Label htmlFor={name}>{t(`fields.${name}`)}</Label>
                    <Input
                        id={name}
                        maxLength={DOCUMENT_TYPE_NAME_MAX}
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
            <div className="flex max-w-40 flex-col gap-2">
                <Label htmlFor="sortOrder">{t("fields.sortOrder")}</Label>
                <Input
                    id="sortOrder"
                    inputMode="numeric"
                    className="h-10"
                    aria-describedby="sortOrder-hint"
                    {...invalid("sortOrder")}
                    {...register("sortOrder")}
                />
                <p
                    id="sortOrder-hint"
                    className="text-muted-foreground text-sm"
                >
                    {t("sortOrderHint")}
                </p>
                {error("sortOrder")}
            </div>
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {typeId ? t("save") : t("create")}
                </Button>
            </div>
        </form>
    );
}
