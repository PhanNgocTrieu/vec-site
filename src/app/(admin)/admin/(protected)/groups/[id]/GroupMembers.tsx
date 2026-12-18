"use client";

import { UserPlus, UsersRound } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PersonCell } from "@/components/admin/PersonCell";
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
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/ui/status-badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import type { PersonChoice } from "@/lib/members/lookup";
import { GROUP_ROLES, type GroupRole } from "@/lib/validation/group";
import {
    findPeople,
    setGroupArchived,
    setGroupRole,
    type GroupActionResult,
} from "../actions";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { cn } from "@/lib/utils";

export type GroupMember = {
    personId: string;
    fullName: string;
    role: GroupRole;
    startedOn: string;
};

const FIELD = `${NATIVE_FIELD} h-10`;

/**
 * Current members as a table (owner, 2026-12-18): person, role, since when, and for
 * whoever may edit the group the role menu and Remove. One card per person on phones.
 * Names link to profiles only for those who may open them (members.view).
 */
export function GroupMembers({
    groupId,
    groupName,
    members,
    canManage,
    linkProfiles,
}: {
    groupId: string;
    groupName: string;
    members: GroupMember[];
    canManage: boolean;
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
                        body={canManage ? t("noMembersHint") : undefined}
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
        />
    );
}

/**
 * "Add member" (owner, 2026-12-18): a button at the top of the page opening a side panel
 * to find a person and choose their role.
 */
export function AddMemberButton({
    groupId,
    members,
}: {
    groupId: string;
    members: GroupMember[];
}) {
    const t = useTranslations("Groups");
    const [open, setOpen] = useState(false);
    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button>
                    <UserPlus aria-hidden />
                    {t("addMemberButton")}
                </Button>
            </SheetTrigger>
            <SheetContent
                closeLabel={t("cancel")}
                className="flex w-full flex-col gap-4 overflow-y-auto p-5 sm:max-w-md"
            >
                <SheetTitle className="font-heading text-heading pr-10 text-xl font-semibold">
                    {t("addMemberButton")}
                </SheetTitle>
                <SheetDescription className="text-ink-muted text-sm">
                    {t("addMemberIntro")}
                </SheetDescription>
                <PersonPicker heading={t("addMember")} find={findPeople}>
                    {(chosen, done) => (
                        <AddChosen
                            groupId={groupId}
                            chosen={chosen}
                            done={() => {
                                done();
                                setOpen(false);
                            }}
                            alreadyIn={members.some(
                                (m) => m.personId === chosen.id,
                            )}
                        />
                    )}
                </PersonPicker>
            </SheetContent>
        </Sheet>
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

    const run = (role: GroupRole | null) =>
        startTransition(async () => {
            const res = await setGroupRole(groupId, member.personId, role);
            setResult(res);
            router.refresh();
        });

    return (
        <div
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

    const add = () =>
        startTransition(async () => {
            const res = await setGroupRole(groupId, chosen.id, role);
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
                    onClick={add}
                >
                    {t("addToGroup")}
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
