import { Flag } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";
import { deleteMilestone } from "./actions";
import { MilestoneDialog } from "./MilestoneDialog";

/**
 * The milestones of a person as a list (a table, cards on a phone), newest first, with the
 * add, edit and delete buttons for members.manage.
 */
export async function Milestones({
    personId,
    canManage,
}: {
    personId: string;
    canManage: boolean;
}) {
    const t = await getTranslations("Members");
    const format = await getFormatter();
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("person_milestones")
        .select("id, content, happened_on")
        .eq("person_id", personId)
        .order("happened_on", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
    if (error) throw error;

    const day = (value: string | null) =>
        value
            ? // Noon UTC: the same calendar day in Vietnam whatever the server's zone.
              format.dateTime(new Date(`${value}T12:00:00Z`), {
                  dateStyle: "medium",
              })
            : "-";
    const actions = (m: (typeof data)[number]) =>
        canManage && (
            <div className="flex items-center justify-end gap-1">
                <MilestoneDialog
                    personId={personId}
                    milestone={{
                        id: m.id,
                        values: {
                            content: m.content,
                            happenedOn: m.happened_on ?? "",
                        },
                    }}
                    label={t("milestones.editLabel", { content: m.content })}
                />
                <ConfirmDelete
                    action={deleteMilestone.bind(null, m.id)}
                    buttonLabel={t("milestones.delete")}
                    label={t("milestones.deleteLabel", { content: m.content })}
                    title={t("milestones.deleteTitle")}
                    text={t("milestones.deleteText", { content: m.content })}
                    confirm={t("milestones.delete")}
                    cancel={t("milestones.cancel")}
                    errors={{
                        notFound: t("errors.notFound"),
                        failed: t("errors.failed"),
                    }}
                />
            </div>
        );

    return (
        <DataTableCard
            headingId="milestones"
            title={t("sections.milestones")}
            count={data.length}
            actions={canManage && <MilestoneDialog personId={personId} />}
            empty={
                data.length === 0 ? (
                    <EmptyState
                        icon={Flag}
                        headingLevel="h3"
                        title={t("milestones.empty")}
                        body={
                            canManage
                                ? t("milestones.emptyBody")
                                : t("milestones.emptyReadOnly")
                        }
                    />
                ) : undefined
            }
            table={
                <Table>
                    <caption className="sr-only">
                        {t("sections.milestones")}
                    </caption>
                    <TableHeader>
                        <TableRow>
                            <TableHead scope="col">
                                {t("milestones.fields.content")}
                            </TableHead>
                            <TableHead scope="col">
                                {t("milestones.fields.happenedOn")}
                            </TableHead>
                            {canManage && (
                                <TableHead scope="col">
                                    <span className="sr-only">
                                        {t("milestones.actions")}
                                    </span>
                                </TableHead>
                            )}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {data.map((m) => (
                            <TableRow key={m.id} data-milestone>
                                <th
                                    scope="row"
                                    className="text-heading px-4 py-2 text-left align-middle font-semibold break-words"
                                >
                                    {m.content}
                                </th>
                                <TableCell>{day(m.happened_on)}</TableCell>
                                {canManage && (
                                    <TableCell>{actions(m)}</TableCell>
                                )}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            }
            cards={
                <RowCards>
                    {data.map((m) => (
                        <RowCard key={m.id}>
                            <div data-milestone className="flex flex-col gap-2">
                                <span className="text-heading font-semibold break-words">
                                    {m.content}
                                </span>
                                <p className="text-ink-muted text-sm">
                                    {day(m.happened_on)}
                                </p>
                                {actions(m)}
                            </div>
                        </RowCard>
                    ))}
                </RowCards>
            }
        />
    );
}
