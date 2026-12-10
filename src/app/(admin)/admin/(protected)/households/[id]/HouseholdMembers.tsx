"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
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
import { PersonPicker } from "@/components/admin/people/PersonPicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ChangeRequestResult } from "@/lib/members/change-requests";
import type { PersonChoice } from "@/lib/members/lookup";
import { RELATIONS, type Relation } from "@/lib/validation/household";
import {
    findPeople,
    requestJoinHousehold,
    requestLeaveHousehold,
    requestRelation,
} from "../actions";

export type Member = {
    id: string;
    fullName: string;
    relation: Relation;
    /** The user is responsible for this person: may suggest changes (plan D31). */
    inScope: boolean;
};

const FIELD =
    "border-input focus-visible:ring-ring/50 h-10 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3";

/**
 * The people of a household. With member_changes.request (plan D31): suggest another
 * relation or removing someone the user is responsible for, or adding someone; each is
 * sent for approval.
 */
export function HouseholdMembers({
    householdId,
    householdName,
    members,
    canRequest,
}: {
    householdId: string;
    householdName: string;
    members: Member[];
    canRequest: boolean;
}) {
    const t = useTranslations("Households");
    const tm = useTranslations("Members");

    return (
        <div className="flex flex-col gap-4">
            {members.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {t("noMembers")}
                </p>
            ) : (
                <ul className="flex flex-col divide-y rounded-lg border">
                    {members.map((m) => (
                        <li
                            key={m.id}
                            data-member
                            className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                        >
                            <span>
                                <Link
                                    href={`/admin/people/${m.id}`}
                                    data-member-name
                                    className="font-medium underline-offset-4 hover:underline"
                                >
                                    {m.fullName}
                                </Link>
                                {!(canRequest && m.inScope) && (
                                    <span className="text-muted-foreground">
                                        {" · "}
                                        {tm(`relation.${m.relation}`)}
                                    </span>
                                )}
                            </span>
                            {canRequest && m.inScope && (
                                <MemberControls
                                    member={m}
                                    householdName={householdName}
                                />
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {canRequest && <AddMember householdId={householdId} />}
        </div>
    );
}

function MemberControls({
    member,
    householdName,
}: {
    member: Member;
    householdName: string;
}) {
    const t = useTranslations("Households");
    const tm = useTranslations("Members");
    const tr = useTranslations("ChangeRequests");
    const id = useId();
    const [relation, setRelationValue] = useState<Relation>(member.relation);
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<ChangeRequestResult | null>(null);

    const run = (action: () => Promise<ChangeRequestResult>) =>
        startTransition(async () => setResult(await action()));

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={id} className="sr-only">
                {t("relationOf", { name: member.fullName })}
            </Label>
            <select
                id={id}
                className={FIELD}
                value={relation}
                disabled={pending}
                onChange={(e) => setRelationValue(e.target.value as Relation)}
            >
                {RELATIONS.map((r) => (
                    <option key={r} value={r}>
                        {tm(`relation.${r}`)}
                    </option>
                ))}
            </select>
            {relation !== member.relation && (
                <Button
                    type="button"
                    size="sm"
                    disabled={pending}
                    aria-label={t("suggestRelationLabel", {
                        name: member.fullName,
                    })}
                    onClick={() =>
                        run(() => requestRelation(member.id, relation))
                    }
                >
                    {tr("send")}
                </Button>
            )}
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pending}
                        aria-label={t("removeLabel", { name: member.fullName })}
                    >
                        {t("remove")}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t("removeTitle")}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("removeBody", {
                                name: member.fullName,
                                household: householdName,
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() =>
                                run(() => requestLeaveHousehold(member.id))
                            }
                        >
                            {t("removeConfirm")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {result && !result.ok && (
                <p role="alert" className="text-destructive w-full text-sm">
                    {tr(`errors.${result.error}`)}
                </p>
            )}
            {result?.ok && (
                <p role="status" className="text-success w-full text-sm">
                    {tr("sent")}
                </p>
            )}
        </div>
    );
}

/** Find a person by name, choose a relation, add. Someone in another household moves. */
function AddMember({ householdId }: { householdId: string }) {
    const t = useTranslations("Households");
    return (
        <PersonPicker heading={t("addMember")} find={findPeople}>
            {(chosen) => (
                <AddChosen
                    key={chosen.id}
                    householdId={householdId}
                    chosen={chosen}
                />
            )}
        </PersonPicker>
    );
}

function AddChosen({
    householdId,
    chosen,
}: {
    householdId: string;
    chosen: PersonChoice;
}) {
    const t = useTranslations("Households");
    const tm = useTranslations("Members");
    const tr = useTranslations("ChangeRequests");
    const [relation, setRelationValue] = useState<Relation>("other");
    const [result, setResult] = useState<ChangeRequestResult | null>(null);
    const [pending, startTransition] = useTransition();

    const add = () =>
        startTransition(async () => {
            setResult(
                await requestJoinHousehold(householdId, chosen.id, relation),
            );
        });

    return (
        <>
            <p>
                <span className="font-medium">{chosen.fullName}</span>
                {chosen.householdName && (
                    <span className="text-muted-foreground">
                        {" "}
                        {t("willMove", { household: chosen.householdName })}
                    </span>
                )}
            </p>
            <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="member-relation">{t("relation")}</Label>
                    <select
                        id="member-relation"
                        className={FIELD}
                        value={relation}
                        onChange={(e) =>
                            setRelationValue(e.target.value as Relation)
                        }
                    >
                        {RELATIONS.map((r) => (
                            <option key={r} value={r}>
                                {tm(`relation.${r}`)}
                            </option>
                        ))}
                    </select>
                </div>
                <Button
                    type="button"
                    className="h-10 px-4"
                    disabled={pending || result?.ok}
                    onClick={add}
                >
                    {t("addToHousehold")}
                </Button>
            </div>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {tr(`errors.${result.error}`)}
                </p>
            )}
            {result?.ok && (
                <p role="status" className="text-success text-sm">
                    {tr("sent")}
                </p>
            )}
        </>
    );
}
