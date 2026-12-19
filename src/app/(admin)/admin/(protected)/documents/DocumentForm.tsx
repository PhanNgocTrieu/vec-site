"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { DateField } from "@/components/admin/DateTimeFields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    DOCUMENT_ACCEPT,
    DOCUMENT_TYPES,
    DOCUMENTS_BUCKET,
    documentTypeOf,
    MAX_DOCUMENT_BYTES,
} from "@/lib/documents/files";
import { uploadToSignedLink } from "@/lib/storage/upload-client";
import {
    DOCUMENT_DESCRIPTION_MAX,
    DOCUMENT_PARTS,
    DOCUMENT_TITLE_MAX,
    documentSchema,
    type DocumentInput,
} from "@/lib/validation/documents";
import type { DocumentTypeChoice } from "./data";
import {
    createDocument,
    prepareDocumentUpload,
    updateDocument,
    type DocumentActionError,
} from "./actions";

type Choice = { value: string; label: string };
type FormError = DocumentActionError | "fileRequired";

/**
 * Upload a document (no documentId) or change its details. The file goes from the browser
 * straight to Storage through a signed link; the server then checks it and lists it.
 */
export function DocumentForm({
    documentId,
    defaults,
    groups,
    types,
}: {
    documentId?: string;
    defaults: DocumentInput;
    groups: Choice[];
    types: DocumentTypeChoice[];
}) {
    const t = useTranslations("Documents");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [file, setFile] = useState<File | null>(null);
    const [formError, setFormError] = useState<FormError | null>(null);
    const [saved, setSaved] = useState(false);
    const {
        register,
        handleSubmit,
        control,
        getValues,
        setValue,
        reset,
        formState: { errors, isDirty },
    } = useForm<DocumentInput>({
        resolver: zodResolver(documentSchema),
        defaultValues: defaults,
    });
    const part = useWatch({ control, name: "part" });

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        setSaved(false);
        if (documentId) {
            startTransition(async () => {
                const res = await updateDocument(documentId, values);
                if (!res.ok) return setFormError(res.error);
                reset(values);
                setSaved(true);
                router.refresh();
            });
            return;
        }
        if (!file) return setFormError("fileRequired");
        if (!documentTypeOf(file.name)) return setFormError("wrongType");
        if (file.size > MAX_DOCUMENT_BYTES) return setFormError("tooLarge");
        startTransition(async () => {
            const prepared = await prepareDocumentUpload(file.name, file.size);
            if (!prepared.ok) return setFormError(prepared.error);
            const type = documentTypeOf(file.name)!;
            const uploaded = await uploadToSignedLink(
                DOCUMENTS_BUCKET,
                prepared,
                file,
                DOCUMENT_TYPES[type],
            );
            if (!uploaded) return setFormError("failed");
            const res = await createDocument(values, {
                path: prepared.path,
                fileName: file.name,
            });
            if (!res.ok) return setFormError(res.error);
            router.push(`/admin/documents?part=${values.part}&done=added`);
        });
    });

    const error = (name: keyof DocumentInput) =>
        errors[name]?.message && (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof DocumentInput) =>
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
            aria-label={documentId ? t("editForm") : t("uploadTitle")}
            className="flex max-w-xl flex-col gap-4"
        >
            {formError && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${formError}`)}
                </p>
            )}
            {saved && !isDirty && (
                <p
                    role="status"
                    className="bg-success-bg text-success-fg rounded-md p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            {!documentId && (
                <div className="flex flex-col gap-2">
                    <Label htmlFor="file">{t("fields.file")}</Label>
                    <Input
                        id="file"
                        type="file"
                        accept={DOCUMENT_ACCEPT}
                        aria-describedby="file-hint"
                        className="h-auto py-2"
                        onChange={(e) => {
                            const chosen = e.target.files?.[0] ?? null;
                            setFile(chosen);
                            // The file name is a good first title.
                            if (chosen && !getValues("title"))
                                setValue(
                                    "title",
                                    chosen.name.replace(/\.[^.]+$/, ""),
                                );
                        }}
                    />
                    <p id="file-hint" className="text-muted-foreground text-sm">
                        {t("fileHint")}
                    </p>
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-2">
                    <Label htmlFor="part">{t("fields.part")}</Label>
                    <NativeSelect
                        id="part"
                        className="w-full"
                        {...register("part", {
                            onChange: () => setValue("typeId", ""),
                        })}
                    >
                        {DOCUMENT_PARTS.map((p) => (
                            <option key={p} value={p}>
                                {t(`parts.${p}`)}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                    <Label htmlFor="typeId">{t("fields.category")}</Label>
                    <NativeSelect
                        id="typeId"
                        className="w-full"
                        {...invalid("typeId")}
                        {...register("typeId")}
                    >
                        <option value="">{t("chooseCategory")}</option>
                        {types
                            .filter((c) => c.part === part)
                            .map((c) => (
                                <option key={c.value} value={c.value}>
                                    {c.label}
                                </option>
                            ))}
                    </NativeSelect>
                    {error("typeId")}
                </div>
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="title">{t("fields.title")}</Label>
                <Input
                    id="title"
                    maxLength={DOCUMENT_TITLE_MAX}
                    className="h-10"
                    {...invalid("title")}
                    {...register("title")}
                />
                {error("title")}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                    <Label htmlFor="documentDate">
                        {t("fields.documentDate")}
                    </Label>
                    <DateField
                        control={control}
                        name="documentDate"
                        id="documentDate"
                        label={t("fields.documentDate")}
                        {...invalid("documentDate")}
                    />
                    {error("documentDate")}
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                    <Label htmlFor="groupId">{t("fields.group")}</Label>
                    <NativeSelect
                        id="groupId"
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
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="description">{t("fields.description")}</Label>
                <textarea
                    id="description"
                    rows={3}
                    maxLength={DOCUMENT_DESCRIPTION_MAX}
                    className={`${NATIVE_FIELD} w-full py-2`}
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
                    pending={pending}
                >
                    {documentId ? t("save") : t("upload")}
                </Button>
            </div>
        </form>
    );
}
