"use client";

import { ArrowDown, ArrowUp, Star, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import {
    addUnitPerson,
    orderPeople,
    removeLeader,
    setCoreLeader,
    setGroupLeader,
    setOverseer,
    updateUnitPerson,
    type OrgResult,
} from "./actions";
import type { Choice, LeaderTeam, UnitGroup, UnitPerson } from "./chart";
import { PersonDialog } from "./PersonDialog";

type Shared = {
    /** Member names, suggested while typing. */
    members: string[];
    /** Add, change, remove people (members.manage). */
    canManage: boolean;
    /** Order the lists and set who oversees a group (org_chart.manage). */
    canArrange: boolean;
    pending: boolean;
    run: (action: () => Promise<OrgResult>) => void;
};

/**
 * The people of each unit under the chart: Head Unit, Core Team, then each
 * department and cell group with who oversees it. Who leads a team or group is starred and first. Every change is saved at once.
 */
export function UnitLists({
    team,
    ...rights
}: {
    team: Omit<LeaderTeam, "chart">;
} & Pick<Shared, "members" | "canManage" | "canArrange">) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState(false);

    const run = (action: () => Promise<OrgResult>) =>
        startTransition(async () => {
            const res = await action();
            setFailed(!res.ok);
            router.refresh();
        });
    const shared: Shared = { ...rights, pending, run };
    const overseer = (g: UnitGroup) => {
        const now = team.coreTeam.find((p) => p.id === g.overseerId);
        const label = (p: UnitPerson) => `${p.name} (${p.position})`;
        if (!rights.canArrange)
            return (
                now && (
                    <p className="text-ink-muted text-sm">
                        {t("overseer")}: {label(now)}
                    </p>
                )
            );
        return (
            <label className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-ink-muted">{t("overseer")}</span>
                <NativeSelect
                    className="w-full min-w-0 flex-1 basis-64"
                    aria-label={t("overseerLabel", { name: g.name })}
                    defaultValue={g.overseerId}
                    onChange={(e) => {
                        const next = e.target.value;
                        run(() => setOverseer(g.id, next));
                    }}
                >
                    <option value="">{t("none")}</option>
                    {team.coreTeam.map((p) => (
                        <option key={p.id} value={p.id}>
                            {label(p)}
                        </option>
                    ))}
                </NativeSelect>
            </label>
        );
    };
    const groupLists = (
        heading: string,
        positions: Choice[],
        groups: UnitGroup[],
    ) =>
        groups.length > 0 && (
            <div className="flex flex-col gap-3">
                <h3 className="text-heading font-semibold">{heading}</h3>
                <div className="grid items-start gap-4 lg:grid-cols-2">
                    {groups.map((g) => (
                        <PeopleList
                            key={g.id}
                            {...shared}
                            title={g.name}
                            level="h4"
                            groupId={g.id}
                            positions={positions}
                            people={g.people}
                            star="group"
                        >
                            {overseer(g)}
                        </PeopleList>
                    ))}
                </div>
            </div>
        );
    const hasGroups = team.departments.length + team.cellGroups.length > 0;

    return (
        <div className="flex flex-col gap-6">
            {failed && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t("failed")}
                </p>
            )}
            <div className="grid items-start gap-4 lg:grid-cols-2">
                <PeopleList
                    {...shared}
                    title={t("headUnit")}
                    positions={team.positions.head_unit}
                    people={team.headUnit}
                />
                <PeopleList
                    {...shared}
                    title={t("coreTeam")}
                    positions={team.positions.core_team}
                    people={team.coreTeam}
                    star="core"
                >
                    {rights.canManage && (
                        <p className="text-ink-muted text-sm">
                            {t("coreHint")}
                        </p>
                    )}
                </PeopleList>
            </div>
            {hasGroups && (
                <section
                    aria-labelledby="staff-team"
                    className="flex flex-col gap-4"
                >
                    <h2
                        id="staff-team"
                        className="text-heading font-heading text-xl font-semibold"
                    >
                        {t("staffTeam")}
                    </h2>
                    {rights.canManage && (
                        <p className="text-ink-muted -mt-2 text-sm">
                            {t("groupHint")}
                        </p>
                    )}
                    {groupLists(
                        t("departments"),
                        team.positions.department,
                        team.departments,
                    )}
                    {groupLists(
                        t("cellGroups"),
                        team.positions.cell_group,
                        team.cellGroups,
                    )}
                </section>
            )}
            {(team.other.length > 0 ||
                (rights.canManage && team.positions.other.length > 0)) && (
                <PeopleList
                    {...shared}
                    title={t("other")}
                    positions={team.positions.other}
                    people={team.other}
                    // Their role may belong to a block they are not placed in: changed on
                    // the appointment's page, where the role and the group are chosen.
                    editOnPage
                >
                    <p className="text-ink-muted text-sm">{t("otherHint")}</p>
                </PeopleList>
            )}
        </div>
    );
}

/** One unit: its people with their buttons, and "+" at the top right. */
function PeopleList({
    title,
    level: Heading = "h2",
    groupId = null,
    positions,
    people,
    star,
    editOnPage = false,
    members,
    canManage,
    canArrange,
    pending,
    run,
    children,
}: Shared & {
    title: string;
    level?: "h2" | "h4";
    groupId?: string | null;
    positions: Choice[];
    people: UnitPerson[];
    /**
     * Who leads the unit is marked, first, and not ordered. Set with the star button: one in
     * the Core Team, any number in a group. Head Unit has none.
     */
    star?: "core" | "group";
    editOnPage?: boolean;
    children?: React.ReactNode;
}) {
    const t = useTranslations("OrgChart");
    const format = useFormatter();
    const headingId = useId();
    const ordered = people.filter((p) => !p.leader);
    const move = (from: number, by: number) => {
        const ids = ordered.map((p) => p.id);
        [ids[from], ids[from + by]] = [ids[from + by], ids[from]];
        run(() => orderPeople(ids));
    };
    const row = (p: UnitPerson) => {
        const { leader } = p;
        const i = ordered.indexOf(p);
        const details = [
            star === "group" && leader ? t("leader") : p.position,
            p.title,
            p.startedOn &&
                t("sinceDate", {
                    date: format.dateTime(
                        new Date(`${p.startedOn}T00:00:00Z`),
                        { dateStyle: "medium", timeZone: "UTC" },
                    ),
                }),
        ].filter(Boolean);
        const moveHref = `/admin/leaders/${p.id}`;
        return (
            <li
                key={p.id}
                data-row
                data-org-person
                data-leader={leader || undefined}
                className={cn(
                    "flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2",
                    leader && "bg-gold-soft",
                )}
            >
                <div className="min-w-32 flex-1">
                    {p.personId ? (
                        <Link
                            href={`/admin/people/${p.personId}`}
                            className="text-heading font-medium break-words underline-offset-4 hover:underline"
                        >
                            {p.name}
                        </Link>
                    ) : (
                        <p className="font-medium break-words">{p.name}</p>
                    )}
                    <p className="text-ink-muted text-sm break-words">
                        {details.join(" · ")}
                    </p>
                </div>
                <div className="ml-auto flex items-center">
                    {leader && !canManage && (
                        <span className="grid size-8 place-items-center">
                            <Star
                                aria-hidden
                                className="fill-gold text-gold-text size-4"
                            />
                        </span>
                    )}
                    {star && canManage && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t(
                                star === "group"
                                    ? leader
                                        ? "unmakeGroupLeader"
                                        : "makeGroupLeader"
                                    : leader
                                      ? "unmakeLeader"
                                      : "makeLeader",
                                { name: p.name },
                            )}
                            aria-pressed={leader}
                            disabled={pending}
                            onClick={() =>
                                run(() =>
                                    star === "group"
                                        ? setGroupLeader(p.id, !leader)
                                        : setCoreLeader(p.id, !leader),
                                )
                            }
                        >
                            <Star
                                aria-hidden
                                className={cn(
                                    leader && "fill-gold text-gold-text",
                                )}
                            />
                        </Button>
                    )}
                    {canArrange && i >= 0 && ordered.length > 1 && (
                        <>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("up", { name: p.name })}
                                disabled={i === 0 || pending}
                                onClick={() => move(i, -1)}
                            >
                                <ArrowUp aria-hidden />
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("down", { name: p.name })}
                                disabled={i === ordered.length - 1 || pending}
                                onClick={() => move(i, 1)}
                            >
                                <ArrowDown aria-hidden />
                            </Button>
                        </>
                    )}
                    {canManage && (
                        <>
                            {editOnPage ? (
                                <Button asChild variant="ghost" size="sm">
                                    <Link
                                        href={moveHref}
                                        aria-label={t("edit", { name: p.name })}
                                    >
                                        {t("editShort")}
                                    </Link>
                                </Button>
                            ) : (
                                <PersonDialog
                                    heading={t("edit", { name: p.name })}
                                    members={members}
                                    // A role from another unit stays choosable.
                                    positions={
                                        positions.some(
                                            (r) => r.value === p.roleId,
                                        )
                                            ? positions
                                            : [
                                                  {
                                                      value: p.roleId,
                                                      label: p.position,
                                                  },
                                                  ...positions,
                                              ]
                                    }
                                    person={{
                                        person: p.name,
                                        roleId: p.roleId,
                                        title: p.title,
                                        startedOn: p.startedOn,
                                    }}
                                    moveHref={moveHref}
                                    save={(v) => updateUnitPerson(p.id, v)}
                                />
                            )}
                            <ConfirmDelete
                                action={removeLeader.bind(null, p.id)}
                                label={t("remove", { name: p.name })}
                                buttonLabel={<Trash2 aria-hidden />}
                                title={t("removeTitle", {
                                    name: p.name,
                                    list: title,
                                })}
                                text={t("removeText")}
                                confirm={t("removeConfirm")}
                                cancel={t("cancel")}
                                errors={{
                                    failed: t("failed"),
                                    notFound: t("failed"),
                                }}
                            />
                        </>
                    )}
                </div>
            </li>
        );
    };

    return (
        <section
            aria-labelledby={headingId}
            className="border-line bg-surface shadow-card rounded-card border"
        >
            <div className="flex flex-col gap-2 p-4">
                <div className="flex items-center justify-between gap-3">
                    <Heading
                        id={headingId}
                        className="text-heading min-w-0 font-semibold break-words"
                    >
                        {title}
                    </Heading>
                    {canManage && (
                        <PersonDialog
                            heading={t("add", { list: title })}
                            members={members}
                            positions={positions}
                            save={(v) => addUnitPerson(groupId, v)}
                        />
                    )}
                </div>
                {children}
            </div>
            {people.length > 0 ? (
                <ul className="divide-line border-line divide-y border-t">
                    {people.map(row)}
                </ul>
            ) : (
                <p className="text-ink-muted border-line border-t px-4 py-3 text-sm">
                    {t("empty")}
                </p>
            )}
        </section>
    );
}
