import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    AddHolder,
    ArchiveButton,
    BoardForm,
    EndTerm,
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
 * roles, and who holds each role since when. A place here never grants permissions.
 */
export default async function ManageOrgChartPage() {
    await requirePermission("org_chart.manage");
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
            "id, name_en, name_vi, sort_order, include_group_leads, include_group_deputies, include_board_id, archived_at, board_roles (id, name_en, name_vi, sort_order, archived_at, board_terms (id, person_id, started_on, ended_on, people (full_name)))",
        )
        .is("board_roles.board_terms.ended_on", null);
    if (error) throw error;
    const boards = data.sort(bySortOrder);
    const boardNames = new Map(boards.map((b) => [b.id, name(b)]));

    return (
        <section className="flex flex-col gap-8">
            <div className="flex flex-col gap-1">
                <Link
                    href="/admin/org-chart"
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToChart")}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("manageTitle")}
                </h1>
                <p className="text-muted-foreground max-w-prose text-sm">
                    {t("manageIntro")}
                </p>
            </div>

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
                        className="flex flex-col gap-4 rounded-lg border p-4"
                    >
                        <div className="flex flex-col gap-1">
                            <h2
                                id={`board-${board.id}`}
                                className="text-lg font-semibold"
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
                                    <ul className="flex flex-col divide-y rounded-lg border">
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

            <section
                aria-labelledby="add-board"
                className="flex flex-col gap-3"
            >
                <h2 id="add-board" className="text-lg font-semibold">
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
