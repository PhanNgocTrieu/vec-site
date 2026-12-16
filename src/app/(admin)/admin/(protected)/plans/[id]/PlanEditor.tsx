"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PlanInput } from "@/lib/validation/ministries";
import { PlanForm, type Choice } from "../PlanForm";

/** "Edit plan": the plan's form, opened on demand (009 US1). */
export function PlanEditor({
    planId,
    version,
    defaults,
    people,
}: {
    planId: string;
    version: number;
    defaults: PlanInput;
    people: Choice[];
}) {
    const t = useTranslations("Plans");
    const [open, setOpen] = useState(false);
    return (
        <div className="flex flex-col gap-3">
            <div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(!open)}
                    aria-expanded={open}
                    className="h-10"
                >
                    {open ? t("closeEdit") : t("editPlan")}
                </Button>
            </div>
            {open && (
                <PlanForm
                    planId={planId}
                    version={version}
                    defaults={defaults}
                    groups={[]}
                    people={people}
                    onSaved={() => setOpen(false)}
                />
            )}
        </div>
    );
}
