import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { can, requirePermission } from "@/lib/auth/permissions";
import { ORG_CHART_BLOCKS, orgChartBlocks } from "@/lib/org-chart/blocks";
import { createClient } from "@/lib/supabase/server";
import {
    AddHolder,
    ArchiveButton,
    BlockDescriptionForm,
    BoardForm,
    EndTerm,
    ReportsTo,
    RoleForm,
} from "./OrgChartForms";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("OrgChart");
    return { title: t("manageTitle") };
}

type Named = { name_en: string | null; name_vi: string | null };
const bySortOrder = (
    a: { sort_order: number; archived_at: string | null },
    b: { sort_order: number; archived_at: string | null },
) =>
    Number(a.archived_at !== null) - Number(b.archived_at !== null) ||
    a.sort_order - b.sort_order;

/**
 * Edit the org chart (org_chart.manage, 004 US6): boards and their automatic members,
 * roles, who holds each role since when and each board's term history, who each holder
 * and each group reports to (spec v1.2; the colours of the drawn chart since v1.5), and
 * the job description of each block (v1.5, plan D28). A place here never grants
 * permissions.
 */
export default async function ManageOrgChartPage() {
    const user = await requirePermission("org_chart.manage");
    const t = await getTranslations("OrgChart");
    const locale = await getLocale();
    const format = await getFormatter();
    const name = (row: Named | null | undefined) =>
        (locale === "vi"
            ? (row?.name_vi ?? row?.name_en)
            : (row?.name_en ?? row?.name_vi)) ?? "";
    const date = (value: string) =>
        // Noon UTC: the same calendar day in Vietnam whatever the server's zone.
        format.dateTime(new Date(`${value}T12:00:00Z`), {
            dateStyle: "medium",
        });

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("boards")
        .select(
            "id, name_en, name_vi, sort_order, include_group_leads, include_group_deputies, include_board_id, archived_at, board_roles (id, name_en, name_vi, sort_order, archived_at, board_terms (id, person_id, reports_to_person_id, started_on, ended_on, people!board_terms_person_id_fkey (full_name)))",
        )
        .is("board_roles.board_terms.ended_on", null);
    if (error) throw error;
    const boards = data.sort(bySortOrder);
    const boardNames = new Map(boards.map((b) => [b.id, name(b)]));
    const roleName = (e: Named & { kind: string }) =>
        e.kind === "group_lead"
            ? t("groupLead", { group: name(e) })
            : e.kind === "group_deputy"
              ? t("groupDeputy", { group: name(e) })
              : name(e);
    const [blocks, ...histories] = await Promise.all([
        orgChartBlocks(supabase),
        ...boards.map(async (b) => {
            const { data: rows, error: e } = await supabase.rpc(
                "org_chart_history",
                { p_board_id: b.id },
            );
            if (e) throw e;
            return [b.id, rows] as const;
        }),
    ]);
    const history = new Map(histories);

    // Lines go to people holding a role in an active board (the boxes of the chart).
    const holders = new Map<string, string>();
    for (const b of boards.filter((b) => !b.archived_at))
        for (const r of b.board_roles)
            for (const term of r.board_terms)
                holders.set(term.person_id, term.people?.full_name ?? "");
    const choices = [...holders]
        .map(([id, fullName]) => ({ id, name: fullName }))
        .sort((a, b) => a.name.localeCompare(b.name, locale));

    // Group lines also need groups.manage (plan D17: they decide who may edit a group).
    const canGroups = can(user, "groups.manage");
    const { data: groups, error: groupsError } = canGroups
        ? await supabase
              .from("groups")
              .select("id, kind, name_en, name_vi, reports_to_person_id")
              .is("archived_at", null)
        : { data: [], error: null };
    if (groupsError) throw groupsError;
    const groupsByKind = (["ministry", "small_group"] as const).map((kind) => ({
        kind,
        groups: groups
            .filter((g) => g.kind === kind)
            .sort((a, b) => name(a).localeCompare(name(b), locale)),
    }));

    return (
        <section className="flex flex-col gap-8">
            <PageHeader
                title={t("manageTitle")}
                crumbs={[{ label: t("title"), href: "/admin/org-chart" }]}
                description={t("manageIntro")}
            />

            <section
                aria-labelledby="block-descriptions"
                data-block-descriptions
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <div className="flex flex-col gap-1">
                    <h2
                        id="block-descriptions"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("blocksTitle")}
                    </h2>
                    <p className="text-muted-foreground max-w-prose text-sm">
                        {t("blocksIntro")}
                    </p>
                </div>
                {ORG_CHART_BLOCKS.map((code) => (
                    <details
                        key={code}
                        data-block={code}
                        className="border-t pt-3 text-sm"
                    >
                        <summary className="cursor-pointer font-medium">
                            {t("editDescriptionOf", {
                                block: t(`blocks.${code}`),
                            })}
                        </summary>
                        <div className="mt-3 max-w-xl">
                            <BlockDescriptionForm
                                code={code}
                                blockName={t(`blocks.${code}`)}
                                defaults={{
                                    descriptionEn:
                                        blocks.get(code)?.descriptionEn ?? "",
                                    descriptionVi:
                                        blocks.get(code)?.descriptionVi ?? "",
                                }}
                            />
                        </div>
                    </details>
                ))}
            </section>

            {boards.map((board) => {
                const automatic = [
                    board.include_group_leads && t("auto.leads"),
                    board.include_group_deputies && t("auto.deputies"),
                    board.include_board_id &&
                        t("auto.board", {
                            board: boardNames.get(board.include_board_id) ?? "",
                        }),
                ].filter(Boolean);
                return (
                    <section
                        key={board.id}
                        aria-labelledby={`board-${board.id}`}
                        data-board
                        className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                    >
                        <div className="flex flex-col gap-1">
                            <h2
                                id={`board-${board.id}`}
                                className="text-heading text-xl font-semibold"
                            >
                                {name(board)}
                            </h2>
                            {board.archived_at && (
                                <p className="text-muted-foreground text-sm">
                                    {t("archivedBoard")}
                                </p>
                            )}
                            {automatic.length > 0 && (
                                <p className="text-muted-foreground text-sm">
                                    {t("autoIntro")} {automatic.join("; ")}
                                </p>
                            )}
                        </div>

                        {board.board_roles.sort(bySortOrder).map((role) => (
                            <section
                                key={role.id}
                                aria-labelledby={`role-${role.id}`}
                                data-role
                                className="flex flex-col gap-3 border-t pt-3"
                            >
                                <h3
                                    id={`role-${role.id}`}
                                    className="font-semibold"
                                >
                                    {name(role)}
                                    {role.archived_at && (
                                        <span className="text-muted-foreground font-normal">
                                            {" · "}
                                            {t("archivedRole")}
                                        </span>
                                    )}
                                </h3>
                                {role.board_terms.length === 0 ? (
                                    <p className="text-muted-foreground text-sm">
                                        {t("noHolders")}
                                    </p>
                                ) : (
                                    <ul className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border">
                                        {role.board_terms
                                            .sort((a, b) =>
                                                (
                                                    a.people?.full_name ?? ""
                                                ).localeCompare(
                                                    b.people?.full_name ?? "",
                                                    locale,
                                                ),
                                            )
                                            .map((term) => (
                                                <li
                                                    key={term.id}
                                                    data-holder
                                                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                                                >
                                                    <span>
                                                        <Link
                                                            href={`/admin/people/${term.person_id}`}
                                                            className="font-medium underline-offset-4 hover:underline"
                                                        >
                                                            {
                                                                term.people
                                                                    ?.full_name
                                                            }
                                                        </Link>
                                                        <span className="text-muted-foreground">
                                                            {" · "}
                                                            {t("since", {
                                                                date: date(
                                                                    term.started_on,
                                                                ),
                                                            })}
                                                        </span>
                                                    </span>
                                                    {!board.archived_at && (
                                                        <ReportsTo
                                                            kind="term"
                                                            id={term.id}
                                                            name={
                                                                term.people
                                                                    ?.full_name ??
                                                                ""
                                                            }
                                                            current={
                                                                term.reports_to_person_id
                                                            }
                                                            choices={choices.filter(
                                                                (c) =>
                                                                    c.id !==
                                                                    term.person_id,
                                                            )}
                                                        />
                                                    )}
                                                    <EndTerm
                                                        termId={term.id}
                                                        fullName={
                                                            term.people
                                                                ?.full_name ??
                                                            ""
                                                        }
                                                        roleName={name(role)}
                                                    />
                                                </li>
                                            ))}
                                    </ul>
                                )}
                                {!role.archived_at && !board.archived_at && (
                                    <AddHolder
                                        roleId={role.id}
                                        roleName={name(role)}
                                    />
                                )}
                                <details className="text-sm">
                                    <summary className="cursor-pointer font-medium">
                                        {t("editRoleSummary", {
                                            role: name(role),
                                        })}
                                    </summary>
                                    <div className="mt-3 flex flex-col gap-4">
                                        <RoleForm
                                            boardId={board.id}
                                            roleId={role.id}
                                            defaults={{
                                                nameEn: role.name_en ?? "",
                                                nameVi: role.name_vi ?? "",
                                                sortOrder: role.sort_order,
                                            }}
                                        />
                                        <ArchiveButton
                                            kind="role"
                                            id={role.id}
                                            archived={role.archived_at !== null}
                                            blocked={
                                                role.board_terms.length > 0
                                            }
                                        />
                                    </div>
                                </details>
                            </section>
                        ))}

                        <details className="border-t pt-3 text-sm">
                            <summary className="cursor-pointer font-medium">
                                {t("history")}
                            </summary>
                            {(history.get(board.id) ?? []).length === 0 ? (
                                <p className="text-muted-foreground mt-2">
                                    {t("noHistory")}
                                </p>
                            ) : (
                                <ul
                                    aria-label={t("historyOf", {
                                        board: name(board),
                                    })}
                                    className="mt-2 flex flex-col gap-1"
                                >
                                    {(history.get(board.id) ?? []).map(
                                        (h, i) => (
                                            <li key={i} data-term>
                                                {h.full_name}
                                                <span className="text-muted-foreground">
                                                    {" · "}
                                                    {roleName(h)}
                                                    {" · "}
                                                    {h.ended_on
                                                        ? t("period", {
                                                              from: date(
                                                                  h.started_on,
                                                              ),
                                                              to: date(
                                                                  h.ended_on,
                                                              ),
                                                          })
                                                        : t("since", {
                                                              date: date(
                                                                  h.started_on,
                                                              ),
                                                          })}
                                                </span>
                                            </li>
                                        ),
                                    )}
                                </ul>
                            )}
                        </details>
                        <details className="text-sm">
                            <summary className="cursor-pointer font-medium">
                                {t("addRole")}
                            </summary>
                            <div className="mt-3">
                                <RoleForm boardId={board.id} />
                            </div>
                        </details>
                        <details className="text-sm">
                            <summary className="cursor-pointer font-medium">
                                {t("editBoardSummary", { board: name(board) })}
                            </summary>
                            <div className="mt-3 flex flex-col gap-4">
                                <BoardForm
                                    boardId={board.id}
                                    defaults={{
                                        nameEn: board.name_en ?? "",
                                        nameVi: board.name_vi ?? "",
                                        sortOrder: board.sort_order,
                                        includeGroupLeads:
                                            board.include_group_leads,
                                        includeGroupDeputies:
                                            board.include_group_deputies,
                                        includeBoardId:
                                            board.include_board_id ?? "",
                                    }}
                                    otherBoards={boards
                                        .filter((b) => b.id !== board.id)
                                        .map((b) => ({
                                            id: b.id,
                                            name: name(b),
                                        }))}
                                />
                                <ArchiveButton
                                    kind="board"
                                    id={board.id}
                                    archived={board.archived_at !== null}
                                />
                            </div>
                        </details>
                    </section>
                );
            })}

            {canGroups && (
                <section
                    aria-labelledby="group-lines"
                    data-group-lines
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <div className="flex flex-col gap-1">
                        <h2
                            id="group-lines"
                            className="text-heading text-xl font-semibold"
                        >
                            {t("groupLines")}
                        </h2>
                        <p className="text-muted-foreground max-w-prose text-sm">
                            {t("groupLinesIntro")}
                        </p>
                    </div>
                    {groupsByKind
                        .filter((k) => k.groups.length > 0)
                        .map((k) => (
                            <section
                                key={k.kind}
                                aria-labelledby={`group-lines-${k.kind}`}
                                className="flex flex-col gap-2"
                            >
                                <h3
                                    id={`group-lines-${k.kind}`}
                                    className="font-semibold"
                                >
                                    {t(
                                        `chart.${k.kind === "ministry" ? "ministries" : "smallGroups"}`,
                                    )}
                                </h3>
                                <ul className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border">
                                    {k.groups.map((g) => (
                                        <li
                                            key={g.id}
                                            data-group
                                            className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                                        >
                                            <Link
                                                href={`/admin/groups/${g.id}`}
                                                className="font-medium underline-offset-4 hover:underline"
                                            >
                                                {name(g)}
                                            </Link>
                                            <ReportsTo
                                                kind="group"
                                                id={g.id}
                                                name={name(g)}
                                                current={g.reports_to_person_id}
                                                choices={choices}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                </section>
            )}

            <section
                aria-labelledby="add-board"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="add-board"
                    className="text-heading text-xl font-semibold"
                >
                    {t("addBoard")}
                </h2>
                <BoardForm
                    otherBoards={boards.map((b) => ({
                        id: b.id,
                        name: name(b),
                    }))}
                />
            </section>
        </section>
    );
}
