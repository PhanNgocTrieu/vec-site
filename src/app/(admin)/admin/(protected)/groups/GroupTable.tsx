import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { DataTableCard } from "@/components/admin/DataTableCard";
import { StatusBadge } from "@/components/ui/status-badge";
import {
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import type { PersonChoice } from "@/lib/members/lookup";
import type { GroupKind, GroupRole } from "@/lib/validation/group";
import { cn } from "@/lib/utils";
import { AddMemberRow } from "./AddMemberRow";

export type GroupColumn = {
    id: string;
    kind: GroupKind;
    name: string;
    members: { personId: string; fullName: string; role: GroupRole }[];
};

/** Width of one column (rem): with many groups the table scrolls sideways. */
const COLUMN_REM = 14;

/**
 * Every department and cell group as one column with its kind and its people below, leads
 * first (owner, 2026-12-27); whoever may edit adds people at the foot of each column. One block
 * per group on phones.
 */
export async function GroupTable({
    title,
    groups,
    canManage,
    people,
    linkProfiles,
}: {
    title: string;
    groups: GroupColumn[];
    canManage: boolean;
    /** Everyone who can be added to a group. */
    people: PersonChoice[];
    linkProfiles: boolean;
}) {
    const t = await getTranslations("Groups");
    const tm = await getTranslations("Members");
    const rows = Math.max(1, ...groups.map((g) => g.members.length));

    const heading = (g: GroupColumn) => (
        <span className="flex min-w-0 flex-col gap-0.5">
            <Link
                href={`/admin/groups/${g.id}`}
                data-group-name
                className="text-heading text-[0.9375rem] font-semibold break-words underline-offset-4 hover:underline"
            >
                {g.name}
            </Link>
            <span
                data-kind={g.kind}
                className={cn(
                    "my-0.5 w-fit rounded-full px-2 py-0.5 text-xs font-medium",
                    g.kind === "ministry"
                        ? "bg-info-bg text-info-fg"
                        : "bg-gold-soft text-ink",
                )}
            >
                {t(`kind.${g.kind}`)}
            </span>
            <span className="text-ink-muted text-sm font-normal">
                {t("memberCount", { count: g.members.length })}
            </span>
            {!g.members.some((m) => m.role === "lead") && (
                <span
                    data-no-lead
                    className="text-danger-fg text-sm font-medium"
                >
                    {t("noLead")}
                </span>
            )}
        </span>
    );
    const person = (m: GroupColumn["members"][number]) => (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {linkProfiles ? (
                <Link
                    href={`/admin/people/${m.personId}`}
                    className="text-ink min-w-0 font-medium break-words underline-offset-4 hover:underline"
                >
                    {m.fullName}
                </Link>
            ) : (
                <span className="text-ink min-w-0 font-medium break-words">
                    {m.fullName}
                </span>
            )}
            {m.role !== "member" && (
                <StatusBadge
                    domain="groupRole"
                    status={m.role}
                    label={tm(`groupRoles.${m.role}`)}
                />
            )}
        </span>
    );
    const add = (g: GroupColumn) => (
        <AddMemberRow
            compact
            groupId={g.id}
            groupName={g.name}
            memberIds={g.members.map((m) => m.personId)}
            people={people}
        />
    );

    return (
        <DataTableCard
            headingId="group-members"
            title={t("members")}
            table={
                <div className="relative overflow-x-auto">
                    <table
                        className="w-full table-fixed text-[0.9375rem]"
                        style={{ minWidth: `${groups.length * COLUMN_REM}rem` }}
                    >
                        <caption className="sr-only">{title}</caption>
                        <TableHeader>
                            <TableRow>
                                {groups.map((g) => (
                                    <TableHead
                                        key={g.id}
                                        scope="col"
                                        data-group
                                        className="border-line border-l py-3 align-top tracking-normal whitespace-normal normal-case first:rounded-none first:border-l-0 last:rounded-none"
                                    >
                                        {heading(g)}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {Array.from({ length: rows }, (_, i) => (
                                <TableRow key={i}>
                                    {groups.map((g) => (
                                        <TableCell
                                            key={g.id}
                                            className="border-line h-12 border-l first:border-l-0"
                                        >
                                            {g.members[i]
                                                ? person(g.members[i])
                                                : i === 0 && (
                                                      <span className="text-ink-muted">
                                                          {t("noMembers")}
                                                      </span>
                                                  )}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                        </TableBody>
                        {canManage && (
                            <tfoot>
                                <tr className="border-line border-t">
                                    {groups.map((g) => (
                                        <TableCell
                                            key={g.id}
                                            className="border-line border-l py-3 align-top first:border-l-0"
                                        >
                                            {add(g)}
                                        </TableCell>
                                    ))}
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            }
            cards={
                <ul className="divide-line divide-y border-t">
                    {groups.map((g) => (
                        <li
                            key={g.id}
                            data-group
                            className="flex flex-col gap-3 p-4"
                        >
                            {heading(g)}
                            {g.members.length > 0 && (
                                <ul className="flex flex-col gap-2">
                                    {g.members.map((m) => (
                                        <li key={m.personId}>{person(m)}</li>
                                    ))}
                                </ul>
                            )}
                            {canManage && add(g)}
                        </li>
                    ))}
                </ul>
            }
        />
    );
}
