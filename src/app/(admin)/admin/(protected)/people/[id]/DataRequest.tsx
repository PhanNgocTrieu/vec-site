"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
    AlertDialog,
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
import { erasePerson, type EraseResult } from "./actions";

/**
 * A person's data request (004 US8, T016, plan D13; members.erase): download their record
 * as JSON, and erase it after typing their full name again. A record still linked to an
 * admin account must be unlinked first (the database refuses it too).
 */
export function DataRequest({
    personId,
    personName,
    linked,
}: {
    personId: string;
    personName: string;
    /** Linked to an admin account: erasing is refused until unlinked. */
    linked: boolean;
}) {
    const t = useTranslations("DataRequest");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [typed, setTyped] = useState("");
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<EraseResult | null>(null);

    const erase = () =>
        startTransition(async () => {
            const res = await erasePerson(personId, typed);
            setResult(res);
            if (res.ok) router.push("/admin/people?done=erased");
        });

    return (
        <div className="flex flex-col gap-3 text-sm">
            <p className="text-muted-foreground max-w-2xl">{t("intro")}</p>
            <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" className="h-10 px-4">
                    <a href={`/admin/people/${personId}/export`} download>
                        {t("export")}
                    </a>
                </Button>
                <AlertDialog
                    open={open}
                    onOpenChange={(next) => {
                        setOpen(next);
                        setTyped("");
                        setResult(null);
                    }}
                >
                    <AlertDialogTrigger asChild>
                        <Button
                            type="button"
                            variant="destructive"
                            className="h-10 px-4"
                            disabled={linked}
                        >
                            {t("erase")}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <form
                            className="flex flex-col gap-4"
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (typed.trim()) erase();
                            }}
                        >
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    {t("eraseTitle", { name: personName })}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    {t("eraseBody")}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="erase-name">
                                    {t("typeName", { name: personName })}
                                </Label>
                                <Input
                                    id="erase-name"
                                    autoComplete="off"
                                    className="h-10"
                                    value={typed}
                                    onChange={(e) => setTyped(e.target.value)}
                                    aria-invalid={
                                        result && !result.ok ? true : undefined
                                    }
                                    aria-describedby={
                                        result && !result.ok
                                            ? "erase-error"
                                            : undefined
                                    }
                                />
                                {result && !result.ok && (
                                    <p
                                        id="erase-error"
                                        role="alert"
                                        className="text-destructive"
                                    >
                                        {t(`errors.${result.error}`)}
                                    </p>
                                )}
                            </div>
                            <AlertDialogFooter>
                                <AlertDialogCancel type="button">
                                    {t("cancel")}
                                </AlertDialogCancel>
                                <Button
                                    type="submit"
                                    variant="destructive"
                                    disabled={pending || !typed.trim()}
                                >
                                    {t("eraseConfirm")}
                                </Button>
                            </AlertDialogFooter>
                        </form>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
            {linked && (
                <p data-erase-linked className="text-muted-foreground">
                    {t("unlinkFirst")}
                </p>
            )}
        </div>
    );
}
