"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { GroupLimitMessage } from "@/components/admin/groups/GroupLimitMessage";
import { ScheduleConflictWarning } from "@/components/admin/groups/ScheduleConflictWarning";
import { PersonPicker } from "@/components/admin/people/PersonPicker";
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
import { Button, buttonVariants } from "@/components/ui/button";
import type { PersonChoice } from "@/lib/members/lookup";
import type { GroupRole } from "@/lib/validation/group";
import {
    addToMyGroup,
    findPeopleForMyGroup,
    removeFromMyGroup,
    type MyGroupActionResult,
} from "../actions";

export type MyGroupMember = {
    personId: string;
    fullName: string;
    role: GroupRole;
    phone: string | null;
    email: string | null;
};

/**
 * Members with their contact details. The lead removes plain members (not leads or
 * deputies) and adds people as members (plan D19); the lead and the deputy suggest
 * changes to anyone's details (US11, sent for approval; deputies since plan D31).
 */
export function MyGroupMembers({
    groupId,
    groupName,
    members,
    isLead,
    canSuggest,
}: {
    groupId: string;
    groupName: string;
    members: MyGroupMember[];
    isLead: boolean;
    /** Lead or deputy with member_changes.request (plan D31). */
    canSuggest: boolean;
}) {
    const t = useTranslations("MyGroups");
    const tm = useTranslations("Members");

    return (
        <div className="flex flex-col gap-4">
            {members.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {t("noMembers")}
                </p>
            ) : (
                <ul className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border">
                    {members.map((m) => (
                        <li
                            key={m.personId}
                            data-member
                            className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                        >
                            <div className="flex min-w-0 flex-col gap-0.5">
                                <p>
                                    <span
                                        data-member-name
                                        className="font-medium"
                                    >
                                        {m.fullName}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {" · "}
                                        {tm(`groupRoles.${m.role}`)}
                                    </span>
                                </p>
                                {m.phone || m.email ? (
                                    <p className="flex flex-wrap gap-x-4 gap-y-1 break-all">
                                        {m.phone && (
                                            <a
                                                href={`tel:${m.phone.replace(/\s+/g, "")}`}
                                                aria-label={`${t("phone")}: ${m.phone}`}
                                                className="underline underline-offset-4"
                                            >
                                                {m.phone}
                                            </a>
                                        )}
                                        {m.email && (
                                            <a
                                                href={`mailto:${m.email}`}
                                                aria-label={`${t("email")}: ${m.email}`}
                                                className="underline underline-offset-4"
                                            >
                                                {m.email}
                                            </a>
                                        )}
                                    </p>
                                ) : (
                                    <p className="text-muted-foreground">
                                        {t("noContact")}
                                    </p>
                                )}
                            </div>
                            {canSuggest && (
                                <div className="flex flex-wrap items-start gap-2">
                                    <Link
                                        href={`/admin/my-groups/${groupId}/members/${m.personId}`}
                                        aria-label={t("suggestChangeLabel", {
                                            name: m.fullName,
                                        })}
                                        className={buttonVariants({
                                            variant: "outline",
                                            size: "sm",
                                        })}
                                    >
                                        {t("suggestChange")}
                                    </Link>
                                    {isLead && m.role === "member" && (
                                        <RemoveMember
                                            groupId={groupId}
                                            groupName={groupName}
                                            member={m}
                                        />
                                    )}
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {isLead && (
                <div className="flex flex-col gap-2">
                    <p className="text-muted-foreground text-sm">
                        {t("addHint")}
                    </p>
                    <PersonPicker
                        heading={t("addMember")}
                        find={findPeopleForMyGroup}
                    >
                        {(chosen, done) => (
                            <AddChosen
                                groupId={groupId}
                                chosen={chosen}
                                done={done}
                                alreadyIn={members.some(
                                    (m) => m.personId === chosen.id,
                                )}
                            />
                        )}
                    </PersonPicker>
                </div>
            )}
        </div>
    );
}

function RemoveMember({
    groupId,
    groupName,
    member,
}: {
    groupId: string;
    groupName: string;
    member: MyGroupMember;
}) {
    const t = useTranslations("MyGroups");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<MyGroupActionResult | null>(null);

    const remove = () =>
        startTransition(async () => {
            const res = await removeFromMyGroup(groupId, member.personId);
            setResult(res);
            router.refresh();
        });

    return (
        <div className="flex flex-col items-end gap-1">
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        pending={pending}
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
                                group: groupName,
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={remove}
                        >
                            {t("removeConfirm")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {result.limit ? (
                        <GroupLimitMessage limit={result.limit} />
                    ) : (
                        t(`errors.${result.error}`)
                    )}
                </p>
            )}
        </div>
    );
}

function AddChosen({
    groupId,
    chosen,
    done,
    alreadyIn,
}: {
    groupId: string;
    chosen: PersonChoice;
    done: () => void;
    alreadyIn: boolean;
}) {
    const t = useTranslations("MyGroups");
    const router = useRouter();
    const [result, setResult] = useState<MyGroupActionResult | null>(null);
    const [pending, startTransition] = useTransition();

    const add = (confirmed = false) =>
        startTransition(async () => {
            const res = await addToMyGroup(groupId, chosen.id, confirmed);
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
                {alreadyIn && (
                    <span className="text-muted-foreground">
                        {" "}
                        {t("alreadyIn")}
                    </span>
                )}
            </p>
            <div>
                <Button
                    type="button"
                    className="h-10 px-4"
                    disabled={pending || alreadyIn}
                    onClick={() => add()}
                >
                    {t("addToGroup")}
                </Button>
            </div>
            {result && !result.ok && result.conflicts && (
                <ScheduleConflictWarning
                    conflicts={result.conflicts}
                    pending={pending}
                    onConfirm={() => add(true)}
                />
            )}
            {result && !result.ok && !result.conflicts && (
                <p role="alert" className="text-destructive text-sm">
                    {result.limit ? (
                        <GroupLimitMessage limit={result.limit} />
                    ) : (
                        t(`errors.${result.error}`)
                    )}
                </p>
            )}
        </>
    );
}
