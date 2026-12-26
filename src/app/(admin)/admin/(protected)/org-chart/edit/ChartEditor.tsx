"use client";

import { ArrowDown, ArrowUp, Star, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import {
    addOrgPerson,
    orderBoxes,
    removeOrgPerson,
    setCoreLeader,
    setOverseer,
    updateOrgPerson,
    type OrgList,
    type OrgResult,
} from "../actions";
import type { GroupBox, LeaderBox } from "../data";
import { PersonDialog } from "./PersonDialog";

type Person = { id: string; name: string; ownTitle: string };

/**
 * The people of the chart, list by list: Head Unit, Core Team (its leader starred), then
 * each department and cell group with who oversees it. Every change is saved at once.
 */
export function ChartEditor({
    headUnit,
    coreLeaders,
    core,
    departments,
    cellGroups,
    members,
}: {
    headUnit: LeaderBox[];
    coreLeaders: LeaderBox[];
    core: LeaderBox[];
    departments: GroupBox[];
    cellGroups: GroupBox[];
    /** Member names, suggested while typing. */
    members: string[];
}) {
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
    const list = { members, pending, run };
    const groupLists = (heading: string, kind: OrgList, groups: GroupBox[]) =>
        groups.length > 0 && (
            <section className="flex flex-col gap-3">
                <h2 className="text-heading font-heading text-xl font-semibold">
                    {heading}
                </h2>
                <div className="grid items-start gap-4 lg:grid-cols-2">
                    {groups.map((g) => (
                        <PeopleList
                            key={g.id}
                            {...list}
                            title={g.name}
                            level="h3"
                            place={{ list: kind, groupId: g.id }}
                            people={g.leaders}
                        >
                            <label className="flex flex-wrap items-center gap-2 text-sm">
                                <span className="text-ink-muted">
                                    {t("overseer")}
                                </span>
                                <NativeSelect
                                    className="w-52 max-w-full"
                                    aria-label={t("overseerLabel", {
                                        name: g.name,
                                    })}
                                    defaultValue={g.overseerId}
                                    onChange={(e) => {
                                        const next = e.target.value;
                                        run(() => setOverseer(g.id, next));
                                    }}
                                >
                                    <option value="">{t("none")}</option>
                                    {[...coreLeaders, ...core].map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.name}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </label>
                        </PeopleList>
                    ))}
                </div>
            </section>
        );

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
                    {...list}
                    title={t("headUnit")}
                    place={{ list: "head_unit", groupId: null }}
                    people={headUnit}
                />
                <PeopleList
                    {...list}
                    title={t("coreTeam")}
                    place={{ list: "core_team", groupId: null }}
                    leaders={coreLeaders}
                    people={core}
                >
                    <p className="text-ink-muted text-sm">{t("coreHint")}</p>
                </PeopleList>
            </div>
            {groupLists(t("departments"), "department", departments)}
            {groupLists(t("cellGroups"), "cell_group", cellGroups)}
        </div>
    );
}

/** One list: its people with their buttons, and "+" at the top right. */
function PeopleList({
    title,
    level: Heading = "h2",
    place,
    leaders,
    people,
    members,
    pending,
    run,
    children,
}: {
    title: string;
    level?: "h2" | "h3";
    place: { list: OrgList; groupId: string | null };
    /** Core Team only: starred and first; they are not ordered (the middle of the chart). */
    leaders?: Person[];
    people: Person[];
    members: string[];
    pending: boolean;
    run: (action: () => Promise<OrgResult>) => void;
    children?: React.ReactNode;
}) {
    const t = useTranslations("OrgChart");
    const headingId = useId();
    const move = (from: number, by: number) => {
        const ids = people.map((p) => p.id);
        [ids[from], ids[from + by]] = [ids[from + by], ids[from]];
        run(() => orderBoxes(ids));
    };
    const row = (p: Person, i: number | null) => {
        const leader = i === null;
        return (
            <li
                key={p.id}
                data-org-person
                data-leader={leader || undefined}
                className={cn(
                    "flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2",
                    leader && "bg-gold-soft",
                )}
            >
                <div className="min-w-32 flex-1">
                    <p className="font-medium break-words">{p.name}</p>
                    {(leader || p.ownTitle) && (
                        <p className="text-ink-muted text-sm break-words">
                            {[leader && t("leader"), p.ownTitle]
                                .filter(Boolean)
                                .join(" · ")}
                        </p>
                    )}
                </div>
                <div className="ml-auto flex items-center">
                    {leaders && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t(
                                leader ? "unmakeLeader" : "makeLeader",
                                { name: p.name },
                            )}
                            aria-pressed={leader}
                            disabled={pending}
                            onClick={() =>
                                run(() => setCoreLeader(p.id, !leader))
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
                    {i !== null && people.length > 1 && (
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
                                disabled={i === people.length - 1 || pending}
                                onClick={() => move(i, 1)}
                            >
                                <ArrowDown aria-hidden />
                            </Button>
                        </>
                    )}
                    <PersonDialog
                        // A saved change starts the form again from the new values.
                        key={`${p.name}|${p.ownTitle}`}
                        heading={t("edit", { name: p.name })}
                        members={members}
                        person={{ name: p.name, title: p.ownTitle }}
                        save={(v) => updateOrgPerson(p.id, v)}
                    />
                    <ConfirmDelete
                        action={removeOrgPerson.bind(null, p.id)}
                        label={t("remove", { name: p.name })}
                        buttonLabel={<Trash2 aria-hidden />}
                        title={t("removeTitle", { name: p.name, list: title })}
                        text={t("removeText")}
                        confirm={t("removeConfirm")}
                        cancel={t("cancel")}
                        errors={{ failed: t("failed") }}
                    />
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
                    <PersonDialog
                        heading={t("add", { list: title })}
                        members={members}
                        save={(v) => addOrgPerson({ ...place, ...v })}
                    />
                </div>
                {children}
            </div>
            {people.length + (leaders?.length ?? 0) > 0 ? (
                <ul className="divide-line border-line divide-y border-t">
                    {leaders?.map((p) => row(p, null))}
                    {people.map((p, i) => row(p, i))}
                </ul>
            ) : (
                <p className="text-ink-muted border-line border-t px-4 py-3 text-sm">
                    {t("empty")}
                </p>
            )}
        </section>
    );
}
