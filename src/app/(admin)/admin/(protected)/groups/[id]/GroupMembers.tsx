"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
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
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { PersonChoice } from "@/lib/members/lookup";
import { GROUP_ROLES, type GroupRole } from "@/lib/validation/group";
import {
    findPeople,
    setGroupArchived,
    setGroupRole,
    type GroupActionResult,
} from "../actions";
import { NATIVE_FIELD } from "@/components/ui/native-field";

export type GroupMember = {
    personId: string;
    fullName: string;
    role: GroupRole;
    startedOn: string;
};

const FIELD = `${NATIVE_FIELD} h-10`;

/**
 * Current members; whoever may edit the group changes roles, takes people out, adds
 * people. Names link to profiles only for those who may open them (members.view; group
 * leads see names and roles only, plan D24).
 */
export function GroupMembers({
    groupId,
    groupName,
    members,
    canManage,
    linkProfiles,
    archived,
}: {
    groupId: string;
    groupName: string;
    members: GroupMember[];
    canManage: boolean;
    linkProfiles: boolean;
    archived: boolean;
}) {
    const t = useTranslations("Groups");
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
                            <span>
                                {linkProfiles ? (
                                    <Link
                                        href={`/admin/people/${m.personId}`}
                                        data-member-name
                                        className="font-medium underline-offset-4 hover:underline"
                                    >
                                        {m.fullName}
                                    </Link>
                                ) : (
                                    <span
                                        data-member-name
                                        className="font-medium"
                                    >
                                        {m.fullName}
                                    </span>
                                )}
                                {!canManage && (
                                    <span className="text-muted-foreground">
                                        {" · "}
                                        {tm(`groupRoles.${m.role}`)}
                                    </span>
                                )}
                            </span>
                            {canManage && (
                                <MemberControls
                                    groupId={groupId}
                                    groupName={groupName}
                                    member={m}
                                />
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {canManage &&
                (archived ? (
                    <p className="text-muted-foreground text-sm">
                        {t("archivedNoAdd")}
                    </p>
                ) : (
                    <PersonPicker heading={t("addMember")} find={findPeople}>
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
                ))}
        </div>
    );
}

function MemberControls({
    groupId,
    groupName,
    member,
}: {
    groupId: string;
    groupName: string;
    member: GroupMember;
}) {
    const t = useTranslations("Groups");
    const tm = useTranslations("Members");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<GroupActionResult | null>(null);

    const run = (role: GroupRole | null) =>
        startTransition(async () => {
            const res = await setGroupRole(groupId, member.personId, role);
            setResult(res);
            router.refresh();
        });

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={id} className="sr-only">
                {t("roleOf", { name: member.fullName })}
            </Label>
            <select
                id={id}
                className={FIELD}
                defaultValue={member.role}
                disabled={pending}
                onChange={(e) => run(e.target.value as GroupRole)}
            >
                {GROUP_ROLES.map((r) => (
                    <option key={r} value={r}>
                        {tm(`groupRoles.${r}`)}
                    </option>
                ))}
            </select>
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
                            onClick={() => run(null)}
                        >
                            {t("removeConfirm")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {result && !result.ok && (
                <p role="alert" className="text-destructive w-full text-sm">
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
    const t = useTranslations("Groups");
    const tm = useTranslations("Members");
    const router = useRouter();
    const [role, setRole] = useState<GroupRole>("member");
    const [result, setResult] = useState<GroupActionResult | null>(null);
    const [pending, startTransition] = useTransition();

    const add = (confirmed = false) =>
        startTransition(async () => {
            const res = await setGroupRole(groupId, chosen.id, role, confirmed);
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
            <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="member-role">{t("role")}</Label>
                    <select
                        id="member-role"
                        className={FIELD}
                        value={role}
                        onChange={(e) => setRole(e.target.value as GroupRole)}
                    >
                        {GROUP_ROLES.map((r) => (
                            <option key={r} value={r}>
                                {tm(`groupRoles.${r}`)}
                            </option>
                        ))}
                    </select>
                </div>
                <Button
                    type="button"
                    className="h-10 px-4"
                    pending={pending}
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

/** Archive (only once nobody is left) or use the group again. */
export function GroupArchive({
    groupId,
    archived,
    hasMembers,
}: {
    groupId: string;
    archived: boolean;
    hasMembers: boolean;
}) {
    const t = useTranslations("Groups");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<GroupActionResult | null>(null);

    return (
        <div className="flex flex-col gap-2">
            <div>
                <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4"
                    disabled={pending || (!archived && hasMembers)}
                    aria-describedby="archive-hint"
                    onClick={() =>
                        startTransition(async () => {
                            const res = await setGroupArchived(
                                groupId,
                                !archived,
                            );
                            setResult(res);
                            if (res.ok) router.refresh();
                        })
                    }
                >
                    {archived ? t("restore") : t("archive")}
                </Button>
            </div>
            <p id="archive-hint" className="text-muted-foreground text-sm">
                {archived
                    ? t("restoreHint")
                    : hasMembers
                      ? t("archiveNeedsEmpty")
                      : t("archiveHint")}
            </p>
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
