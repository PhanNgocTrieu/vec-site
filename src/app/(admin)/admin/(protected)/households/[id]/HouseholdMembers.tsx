"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import type { PersonChoice } from "@/lib/members/lookup";
import { RELATIONS, type Relation } from "@/lib/validation/household";
import {
    addToHousehold,
    findPeople,
    removeFromHousehold,
    setRelation,
    type HouseholdActionResult,
} from "../actions";

export type Member = { id: string; fullName: string; relation: Relation };

const FIELD =
    "border-input focus-visible:ring-ring/50 h-10 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3";

/** The people of a household; with members.manage, change relations, remove, add. */
export function HouseholdMembers({
    householdId,
    householdName,
    members,
    canManage,
}: {
    householdId: string;
    householdName: string;
    members: Member[];
    canManage: boolean;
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
                                {!canManage && (
                                    <span className="text-muted-foreground">
                                        {" · "}
                                        {tm(`relation.${m.relation}`)}
                                    </span>
                                )}
                            </span>
                            {canManage && (
                                <MemberControls
                                    member={m}
                                    householdName={householdName}
                                />
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {canManage && <AddMember householdId={householdId} />}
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
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<HouseholdActionResult | null>(null);

    const run = (action: () => Promise<HouseholdActionResult>) =>
        startTransition(async () => {
            const res = await action();
            setResult(res);
            router.refresh();
        });

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={id} className="sr-only">
                {t("relationOf", { name: member.fullName })}
            </Label>
            <select
                id={id}
                className={FIELD}
                defaultValue={member.relation}
                disabled={pending}
                onChange={(e) =>
                    run(() =>
                        setRelation(member.id, e.target.value as Relation),
                    )
                }
            >
                {RELATIONS.map((r) => (
                    <option key={r} value={r}>
                        {tm(`relation.${r}`)}
                    </option>
                ))}
            </select>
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
                                run(() => removeFromHousehold(member.id))
                            }
                        >
                            {t("removeConfirm")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {result && !result.ok && (
                <p role="alert" className="text-destructive w-full text-sm">
                    {t(`errors.${result.error}`)}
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
            {(chosen, done) => (
                <AddChosen
                    householdId={householdId}
                    chosen={chosen}
                    done={done}
                />
            )}
        </PersonPicker>
    );
}

function AddChosen({
    householdId,
    chosen,
    done,
}: {
    householdId: string;
    chosen: PersonChoice;
    done: () => void;
}) {
    const t = useTranslations("Households");
    const tm = useTranslations("Members");
    const router = useRouter();
    const [relation, setRelationValue] = useState<Relation>("other");
    const [result, setResult] = useState<HouseholdActionResult | null>(null);
    const [pending, startTransition] = useTransition();

    const add = () =>
        startTransition(async () => {
            const res = await addToHousehold(householdId, chosen.id, relation);
            setResult(res);
            if (res.ok) {
                done();
                router.refresh();
            }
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
                    disabled={pending}
                    onClick={add}
                >
                    {t("addToHousehold")}
                </Button>
            </div>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </>
    );
}
