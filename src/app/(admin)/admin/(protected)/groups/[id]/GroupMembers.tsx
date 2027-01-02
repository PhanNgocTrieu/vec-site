"use client";

import { UsersRound } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useOptimistic, useState, useTransition } from "react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PersonCell } from "@/components/admin/PersonCell";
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
import { NativeSelect } from "@/components/ui/native-select";
import { StatusBadge } from "@/components/ui/status-badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { GROUP_ROLES, type GroupRole } from "@/lib/validation/group";
import {
    setGroupArchived,
    setGroupRole,
    type GroupActionResult,
} from "../actions";
import type { PersonChoice } from "@/lib/members/lookup";
import { AddMemberRow } from "../AddMemberRow";
import { cn } from "@/lib/utils";

export type GroupMember = {
    personId: string;
    fullName: string;
    role: GroupRole;
    startedOn: string;
};

/**
 * Current members as a table (owner, 2026-12-18): person, role, since when, and for
 * whoever may edit the group the role menu, Remove and, as the last row, a line to add
 * someone (owner, 2026-12-27). One card per person on phones.
 * Names link to profiles only for those who may open them (members.view).
 */
export function GroupMembers({
    groupId,
    groupName,
    members,
    canManage,
    canAdd,
    people,
    linkProfiles,
}: {
    groupId: string;
    groupName: string;
    members: GroupMember[];
    canManage: boolean;
    /** False for an archived group: it takes no new members. */
    canAdd: boolean;
    /** Everyone who can be added. */
    people: PersonChoice[];
    linkProfiles: boolean;
}) {
    const t = useTranslations("Groups");
    const tm = useTranslations("Members");
    const format = useFormatter();

    const person = (m: GroupMember) => (
        <PersonCell
            id={m.personId}
            name={m.fullName}
            href={linkProfiles ? `/admin/people/${m.personId}` : undefined}
            nameProps={{ "data-member-name": true }}
        />
    );
    const role = (m: GroupMember) => (
        <StatusBadge
            domain="groupRole"
            status={m.role}
            label={tm(`groupRoles.${m.role}`)}
        />
    );
    // Noon UTC: the same calendar day in Vietnam whatever the browser's zone.
    const since = (m: GroupMember) =>
        format.dateTime(new Date(`${m.startedOn}T12:00:00Z`), {
            dateStyle: "medium",
        });

    return (
        <DataTableCard
            headingId="members"
            title={t("members")}
            count={members.length}
            empty={
                members.length === 0 ? (
                    <EmptyState
                        icon={UsersRound}
                        headingLevel="h3"
                        title={t("noMembers")}
                        body={canAdd ? t("noMembersHint") : undefined}
                    />
                ) : undefined
            }
            table={
                <Table>
                    <caption className="sr-only">{t("members")}</caption>
                    <TableHeader>
                        <TableRow>
                            <TableHead scope="col">
                                {t("columns.member")}
                            </TableHead>
                            <TableHead scope="col">{t("role")}</TableHead>
                            <TableHead scope="col">
                                {t("columns.since")}
                            </TableHead>
                            {canManage && (
                                <TableHead scope="col" className="text-right">
                                    {t("columns.actions")}
                                </TableHead>
                            )}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {members.map((m) => (
                            <TableRow key={m.personId} data-member>
                                <th
                                    scope="row"
                                    className="px-4 py-3 text-left align-middle font-normal md:pl-6"
                                >
                                    {person(m)}
                                </th>
                                <TableCell>
                                    {canManage ? (
                                        <MemberControls
                                            groupId={groupId}
                                            groupName={groupName}
                                            member={m}
                                            show="role"
                                        />
                                    ) : (
                                        role(m)
                                    )}
                                </TableCell>
                                <TableCell className="tabular text-ink-muted whitespace-nowrap">
                                    {since(m)}
                                </TableCell>
                                {canManage && (
                                    <TableCell className="md:pr-6">
                                        <MemberControls
                                            groupId={groupId}
                                            groupName={groupName}
                                            member={m}
                                            show="remove"
                                        />
                                    </TableCell>
                                )}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            }
            cards={
                <RowCards>
                    {members.map((m) => (
                        <RowCard key={m.personId}>
                            <div data-member className="flex flex-col gap-3">
                                <div className="flex items-start justify-between gap-2">
                                    {person(m)}
                                    {!canManage && role(m)}
                                </div>
                                <p className="text-ink-muted text-sm">
                                    {t("sinceDate", { date: since(m) })}
                                </p>
                                {canManage && (
                                    <MemberControls
                                        groupId={groupId}
                                        groupName={groupName}
                                        member={m}
                                    />
                                )}
                            </div>
                        </RowCard>
                    ))}
                </RowCards>
            }
            footer={
                canAdd ? (
                    <AddMemberRow
                        groupId={groupId}
                        groupName={groupName}
                        memberIds={members.map((m) => m.personId)}
                        people={people}
                    />
                ) : undefined
            }
        />
    );
}

/** The role menu, Remove, or both (phones), for one member. */
function MemberControls({
    groupId,
    groupName,
    member,
    show = "both",
}: {
    groupId: string;
    groupName: string;
    member: GroupMember;
    show?: "role" | "remove" | "both";
}) {
    const t = useTranslations("Groups");
    const tm = useTranslations("Members");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<GroupActionResult | null>(null);

    // Shows the new role while saving, then what the server holds (also after "Add" below
    // changed the role of someone already in the group, or after a refusal).
    const [shownRole, showRole] = useOptimistic(member.role);

    const [leaving, showLeaving] = useOptimistic(false);

    const run = (role: GroupRole | null) =>
        startTransition(async () => {
            if (role) showRole(role);
            else showLeaving(true);
            const res = await setGroupRole(groupId, member.personId, role);
            setResult(res);
            router.refresh();
        });

    return (
        <div
            data-leaving={leaving || undefined}
            className={cn(
                "flex flex-wrap items-center gap-2",
                show === "remove" && "justify-end",
            )}
        >
            {show !== "remove" && (
                <>
                    <Label htmlFor={id} className="sr-only">
                        {t("roleOf", { name: member.fullName })}
                    </Label>
                    <NativeSelect
                        id={id}

                        value={shownRole}
                        disabled={pending}
                        onChange={(e) => run(e.target.value as GroupRole)}
                    >
                        {GROUP_ROLES.map((r) => (
                            <option key={r} value={r}>
                                {tm(`groupRoles.${r}`)}
                            </option>
                        ))}
                    </NativeSelect>
                </>
            )}
            {show !== "role" && (
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            pending={pending}
                            aria-label={t("removeLabel", {
                                name: member.fullName,
                            })}
                        >
                            {t("remove")}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t("removeTitle")}
                            </AlertDialogTitle>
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
            )}
            {result && !result.ok && (
                <p role="alert" className="text-destructive w-full text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </div>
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
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </div>
    );
}
