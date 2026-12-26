"use client";

import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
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
import { LEADER_NAME_MAX, LEADER_TITLE_MAX } from "@/lib/validation/leaders";
import type { OrgResult } from "../actions";

/**
 * Adds a person to a list of the chart ("+") or changes one (the pencil): a typed name, with
 * the members suggested, and the title shown on the chart.
 */
export function PersonDialog({
    heading,
    members,
    person,
    save,
}: {
    heading: string;
    members: string[];
    /** The one to change; none: add. */
    person?: { name: string; title: string };
    save: (v: { name: string; title: string }) => Promise<OrgResult>;
}) {
    const t = useTranslations("OrgChart");
    const id = useId();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<"personRequired" | "failed" | null>(
        null,
    );

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setError(null);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant={person ? "ghost" : "default"}
                    size="icon-sm"
                    aria-label={heading}
                    title={heading}
                >
                    {person ? <Pencil aria-hidden /> : <Plus aria-hidden />}
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t("close")} aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{heading}</DialogTitle>
                </DialogHeader>
                <form
                    noValidate
                    aria-label={heading}
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        const values = {
                            name: String(data.get("name")).trim(),
                            title: String(data.get("title")).trim(),
                        };
                        if (!values.name) return setError("personRequired");
                        setError(null);
                        startTransition(async () => {
                            const res = await save(values);
                            if (!res.ok) return setError("failed");
                            setOpen(false);
                            router.refresh();
                        });
                    }}
                >
                    {error === "failed" && (
                        <p
                            role="alert"
                            className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                        >
                            {t("failed")}
                        </p>
                    )}
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-name`}>{t("person")}</Label>
                        <Input
                            id={`${id}-name`}
                            name="name"
                            list={`${id}-members`}
                            autoComplete="off"
                            maxLength={LEADER_NAME_MAX}
                            defaultValue={person?.name}
                            aria-invalid={
                                error === "personRequired" || undefined
                            }
                            aria-describedby={`${id}-hint`}
                            className="h-10"
                        />
                        <datalist id={`${id}-members`}>
                            {members.map((m) => (
                                <option key={m} value={m} />
                            ))}
                        </datalist>
                        <p
                            id={`${id}-hint`}
                            className={
                                error === "personRequired"
                                    ? "text-destructive text-sm"
                                    : "text-ink-muted text-sm"
                            }
                        >
                            {error === "personRequired"
                                ? t("personRequired")
                                : t("personHint")}
                        </p>
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-title`}>{t("position")}</Label>
                        <Input
                            id={`${id}-title`}
                            name="title"
                            autoComplete="off"
                            maxLength={LEADER_TITLE_MAX}
                            defaultValue={person?.title}
                            aria-describedby={`${id}-title-hint`}
                            className="h-10"
                        />
                        <p
                            id={`${id}-title-hint`}
                            className="text-ink-muted text-sm"
                        >
                            {t("positionHint")}
                        </p>
                    </div>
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
