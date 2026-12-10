"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { cn } from "@/lib/utils";
import { setTreasuryGroup } from "./actions";
import { FormAlert } from "./fields";

/**
 * The Treasury group (006 US10, plan D18): the Core Team member it reports to on the org
 * chart comments on monthly reports. A ministry; data, never hard-coded.
 */
export function TreasuryGroupForm({
    groups,
    current,
}: {
    groups: { id: string; name: string }[];
    current: string | null;
}) {
    const t = useTranslations("Finance.settings.treasury");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [value, setValue] = useState(current ?? "");

    const save = () => {
        setError(null);
        startTransition(async () => {
            const res = await setTreasuryGroup(value || null);
            if (!res.ok) return setError(res.error);
            router.push("/admin/finance/settings?done=treasurySaved");
            router.refresh();
        });
    };

    return (
        <div className="flex flex-col gap-3">
            <FormAlert error={error} />
            <Label htmlFor="treasuryGroup">{t("label")}</Label>
            <div className="flex flex-wrap items-center gap-2">
                <select
                    id="treasuryGroup"
                    className={cn(NATIVE_FIELD, "h-10 w-full sm:w-72")}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                >
                    <option value="">{t("none")}</option>
                    {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.name}
                        </option>
                    ))}
                </select>
                <Button
                    variant="outline"
                    className="h-10 px-4"
                    pending={pending}
                    disabled={value === (current ?? "")}
                    onClick={save}
                >
                    {t("save")}
                </Button>
            </div>
        </div>
    );
}
