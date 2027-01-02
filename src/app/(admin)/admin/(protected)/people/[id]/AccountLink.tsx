"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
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
import { PersonSelect } from "@/components/admin/PersonSelect";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { linkAccount, type AccountLinkResult } from "./actions";

/**
 * The admin account linked to a person (004 US2, T015; users.manage): link one of the
 * accounts not linked to anyone yet, or unlink (with a confirmation).
 */
export function AccountLink({
    personId,
    personName,
    linked,
    accounts,
}: {
    personId: string;
    personName: string;
    /** The linked account, if any. */
    linked: { id: string; fullName: string } | null;
    /** Accounts not linked to anyone, to choose from. */
    accounts: { id: string; fullName: string }[];
}) {
    const t = useTranslations("AccountLink");
    const router = useRouter();
    const [choice, setChoice] = useState("");
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<AccountLinkResult | null>(null);

    const run = (profileId: string | null) =>
        startTransition(async () => {
            const res = await linkAccount(personId, profileId);
            setResult(res);
            if (res.ok) {
                setChoice("");
                router.refresh();
            }
        });

    return (
        <div className="flex flex-col gap-3 text-sm">
            {linked ? (
                <div className="flex flex-wrap items-center gap-3">
                    <p data-linked-account>
                        {t("linkedTo", { name: linked.fullName })}
                    </p>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                pending={pending}
                            >
                                {t("unlink")}
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    {t("unlinkTitle")}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    {t("unlinkBody", {
                                        account: linked.fullName,
                                        person: personName,
                                    })}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>
                                    {t("cancel")}
                                </AlertDialogCancel>
                                <AlertDialogAction
                                    variant="destructive"
                                    onClick={() => run(null)}
                                >
                                    {t("unlink")}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            ) : accounts.length === 0 ? (
                <p className="text-muted-foreground">{t("noneFree")}</p>
            ) : (
                <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (choice) run(choice);
                    }}
                >
                    <div className="flex min-w-0 flex-col gap-1.5">
                        <Label htmlFor="link-account">{t("choose")}</Label>
                        <PersonSelect
                            id="link-account"
                            wrapperClassName="w-64 max-w-full"
                            none={t("placeholder")}
                            options={accounts.map((a) => ({
                                id: a.id,
                                name: a.fullName,
                            }))}
                            value={choice}
                            onChange={setChoice}
                        />
                    </div>
                    <Button
                        type="submit"
                        className="h-10 px-4"
                        disabled={pending || !choice}
                    >
                        {t("link")}
                    </Button>
                </form>
            )}
            {result && !result.ok && (
                <p role="alert" className="text-destructive">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </div>
    );
}
