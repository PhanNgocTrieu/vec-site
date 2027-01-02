"use client";

import { UserCog } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { NameOption } from "@/components/admin/NameCombobox";
import { PersonSelect } from "@/components/admin/PersonSelect";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { setOverseer } from "./actions";

/** Chooses who in the Core Team looks after a ministry; its box takes their colour. */
export function OverseerDialog({
    groupId,
    name,
    value,
    overseers,
}: {
    groupId: string;
    name: string;
    value: string;
    overseers: NameOption[];
}) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState(false);
    const heading = t("overseerLabel", { name });

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setFailed(false);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={heading}
                    title={heading}
                >
                    <UserCog aria-hidden />
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t("close")} aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{heading}</DialogTitle>
                </DialogHeader>
                {failed && (
                    <p
                        role="alert"
                        className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                    >
                        {t("failed")}
                    </p>
                )}
                <PersonSelect
                    aria-label={t("overseer")}
                    none={t("none")}
                    onlyPicked
                    options={overseers}
                    value={value}
                    disabled={pending}
                    onChange={(next) =>
                        startTransition(async () => {
                            const res = await setOverseer(groupId, next);
                            setFailed(!res.ok);
                            if (!res.ok) return;
                            setOpen(false);
                            router.refresh();
                        })
                    }
                />
                <p className="text-ink-muted text-sm">{t("overseerHint")}</p>
            </DialogContent>
        </Dialog>
    );
}
