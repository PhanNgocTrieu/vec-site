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
import { NativeSelect } from "@/components/ui/native-select";
import {
    FINANCE_REPORTS_BUCKET,
    MAX_REPORT_BYTES,
    REPORT_FILE_ACCEPT,
    REPORT_FILE_TYPES,
    reportFileTypeOf,
} from "@/lib/finance/report-files";
import { uploadToSignedLink } from "@/lib/storage/upload-client";
import { cn } from "@/lib/utils";
import {
    financeReportSchema,
    REPORT_NOTE_MAX,
    REPORT_TITLE_MAX,
    type FinanceReportInput,
} from "@/lib/validation/finance-reports";
import {
    createReport,
    prepareReportUpload,
    updateReport,
    type ReportActionError,
} from "./actions";

type FormError = ReportActionError | "fileRequired" | "network";

/**
 * Uploads a finance report (the "+" button, no `report`) or edits one's month, title and
 * note (the pencil button). The file goes from the browser straight to Storage through a
 * signed link; the server then checks it and lists it. The popup closes when saved, and
 * the page shows the year the report is filed under.
 */
export function ReportDialog({
    report,
    defaults,
    years,
    months,
    label,
}: {
    report?: { id: string };
    defaults: FinanceReportInput;
    /** The years to choose from, newest first. */
    years: number[];
    /** The 12 month names, in the reader's language. */
    months: string[];
    /** Names the edit button for screen readers ("Edit X"). */
    label?: string;
}) {
    const t = useTranslations("Finance.reports");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [pending, startTransition] = useTransition();
    const [formError, setFormError] = useState<FormError | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        getValues,
        setValue,
        formState: { errors },
    } = useForm<FinanceReportInput>({
        resolver: zodResolver(financeReportSchema),
        defaultValues: defaults,
    });

    /** Uploads and lists the chosen file; the first refusal, or null. */
    const upload = async (
        values: FinanceReportInput,
    ): Promise<FormError | null> => {
        const type = file && reportFileTypeOf(file.name);
        if (!file) return "fileRequired";
        if (!type) return "wrongType";
        if (file.size > MAX_REPORT_BYTES) return "tooLarge";
        const link = await prepareReportUpload(file.name, file.size);
        if (!link.ok) return link.error;
        const sent = await uploadToSignedLink(
            FINANCE_REPORTS_BUCKET,
            link,
            file,
            REPORT_FILE_TYPES[type],
        );
        if (!sent) return "failed";
        const res = await createReport(values, {
            path: link.path,
            fileName: file.name,
        });
        return res.ok ? null : res.error;
    };

    const onSubmit = handleSubmit((values) => {
        setFormError(null);
        startTransition(async () => {
            try {
                let refused: FormError | null;
                if (report) {
                    const res = await updateReport(report.id, values);
                    refused = res.ok ? null : res.error;
                } else refused = await upload(values);
                if (refused) return setFormError(refused);
                setOpen(false);
                setFile(null);
                reset(report ? values : defaults);
                router.push(
                    `/admin/finance?year=${values.year}&done=${report ? "saved" : "added"}`,
                );
            } catch {
                setFormError("network");
            }
        });
    });

    const id = (name: string) => `report-${report?.id ?? "new"}-${name}`;
    const error = (name: keyof FinanceReportInput) =>
        errors[name]?.message && (
            <p id={id(`${name}-error`)} className="text-destructive text-sm">
                {t(`errors.${errors[name].message}`)}
            </p>
        );
    const aria = (name: keyof FinanceReportInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": id(`${name}-error`),
              }
            : {};
    const heading = report ? t("edit") : t("add");

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setFormError(null);
                setFile(null);
                reset(defaults);
            }}
        >
            <DialogTrigger asChild>
                {report ? (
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
                    {!report && (
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={id("file")}>
                                {t("fields.file")}
                            </Label>
                            <Input
                                id={id("file")}
                                type="file"
                                accept={REPORT_FILE_ACCEPT}
                                aria-describedby={id("file-hint")}
                                className="h-auto py-2"
                                onChange={(e) => {
                                    const chosen = e.target.files?.[0] ?? null;
                                    setFile(chosen);
                                    // The file name is a good first title.
                                    if (chosen && !getValues("title"))
                                        setValue(
                                            "title",
                                            chosen.name
                                                .replace(/\.[^.]+$/, "")
                                                .slice(0, REPORT_TITLE_MAX),
                                        );
                                }}
                            />
                            <p
                                id={id("file-hint")}
                                className="text-muted-foreground text-sm"
                            >
                                {t("fileHint")}
                            </p>
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="flex min-w-0 flex-col gap-2">
                            <Label htmlFor={id("month")}>
                                {t("fields.month")}
                            </Label>
                            <NativeSelect
                                id={id("month")}
                                className="w-full"
                                {...aria("month")}
                                {...register("month")}
                            >
                                {months.map((name, i) => (
                                    <option key={i} value={String(i + 1)}>
                                        {name}
                                    </option>
                                ))}
                            </NativeSelect>
                            {error("month")}
                        </div>
                        <div className="flex min-w-0 flex-col gap-2">
                            <Label htmlFor={id("year")}>
                                {t("fields.year")}
                            </Label>
                            <NativeSelect
                                id={id("year")}
                                className="w-full"
                                {...aria("year")}
                                {...register("year")}
                            >
                                {years.map((y) => (
                                    <option key={y} value={String(y)}>
                                        {y}
                                    </option>
                                ))}
                            </NativeSelect>
                            {error("year")}
                        </div>
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={id("title")}>{t("fields.title")}</Label>
                        <Input
                            id={id("title")}
                            maxLength={REPORT_TITLE_MAX}
                            className="h-10"
                            {...aria("title")}
                            {...register("title")}
                        />
                        {error("title")}
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={id("note")}>{t("fields.note")}</Label>
                        <textarea
                            id={id("note")}
                            rows={3}
                            maxLength={REPORT_NOTE_MAX}
                            className={cn(NATIVE_FIELD, "w-full py-2")}
                            {...aria("note")}
                            {...register("note")}
                        />
                        {error("note")}
                    </div>
                    <DialogFooter>
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {report ? t("save") : t("upload")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
