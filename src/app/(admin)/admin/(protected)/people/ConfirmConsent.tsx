"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { confirmConsent } from "./actions";

/** Records today that a member has agreed (members.manage). Undone on the edit page. */
export function ConfirmConsent({ id, name }: { id: string; name: string }) {
    const t = useTranslations("Members");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState(false);
    return (
        <div className="flex flex-col items-start gap-1">
            <Button
                type="button"
                variant="outline"
                size="sm"
                pending={pending}
                aria-label={t("list.confirmLabel", { name })}
                onClick={() =>
                    startTransition(async () => {
                        const res = await confirmConsent(id);
                        setFailed(!res.ok);
                        if (res.ok) router.refresh();
                    })
                }
            >
                <Check aria-hidden />
                {t("list.confirm")}
            </Button>
            {failed && (
                <p role="alert" className="text-destructive text-sm">
                    {t("errors.failed")}
                </p>
            )}
        </div>
    );
}
