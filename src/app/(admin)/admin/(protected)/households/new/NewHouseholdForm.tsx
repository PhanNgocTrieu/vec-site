"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { PersonPicker } from "@/components/admin/people/PersonPicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ChangeRequestResult } from "@/lib/members/change-requests";
import type { PersonChoice } from "@/lib/members/lookup";
import {
    RELATIONS,
    householdSchema,
    type HouseholdInput,
    type Relation,
} from "@/lib/validation/household";
import { findPeople, requestNewHousehold } from "../actions";
import { HouseholdFields } from "../HouseholdForm";

const FIELD =
    "border-input focus-visible:ring-ring/50 h-10 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3";

/**
 * Suggest a new household (004 US3, plan D31): a household starts with one person, so
 * choose them first, then name the household. Sent as a change request; the household is
 * created when it is approved. Back to the list once sent.
 */
export function NewHouseholdForm() {
    const t = useTranslations("Households");
    return (
        <PersonPicker heading={t("firstPerson")} find={findPeople}>
            {(chosen) => <NewHouseholdDetails chosen={chosen} />}
        </PersonPicker>
    );
}

function NewHouseholdDetails({ chosen }: { chosen: PersonChoice }) {
    const t = useTranslations("Households");
    const tm = useTranslations("Members");
    const tr = useTranslations("ChangeRequests");
    const router = useRouter();
    const [relation, setRelation] = useState<Relation>("head");
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<ChangeRequestResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<HouseholdInput>({
        resolver: zodResolver(householdSchema),
        defaultValues: { name: "", address: "" },
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await requestNewHousehold(values, chosen.id, relation);
            setResult(res);
            if (res.ok) router.push("/admin/households?done=sent");
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t("addTitle")}
            className="flex max-w-xl flex-col gap-4"
        >
            <p>
                <span className="font-medium">{chosen.fullName}</span>
                {chosen.householdName && (
                    <span className="text-muted-foreground">
                        {" "}
                        {t("willMove", { household: chosen.householdName })}
                    </span>
                )}
            </p>
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
                >
                    {tr(`errors.${result.error}`)}
                </p>
            )}
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-household-relation">{t("relation")}</Label>
                <select
                    id="new-household-relation"
                    className={`${FIELD} max-w-xs`}
                    value={relation}
                    onChange={(e) => setRelation(e.target.value as Relation)}
                >
                    {RELATIONS.map((r) => (
                        <option key={r} value={r}>
                            {tm(`relation.${r}`)}
                        </option>
                    ))}
                </select>
            </div>
            <HouseholdFields register={register} errors={errors} />
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    disabled={pending}
                >
                    {tr("send")}
                </Button>
            </div>
        </form>
    );
}
