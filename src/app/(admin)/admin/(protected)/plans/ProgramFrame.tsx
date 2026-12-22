import { CalendarClock } from "lucide-react";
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
import type { createClient } from "@/lib/supabase/server";
import { deleteProgramItem } from "./actions";
import { ProgramItemDialog } from "./ProgramItemDialog";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Choice = { value: string; label: string };

/**
 * The program frame of a program (plans.view): its running order, one row per item, by day
 * and start time. plans.manage adds a row with "+", edits with the pencil, deletes with Delete.
 */
export async function ProgramFrame({
    supabase,
    planId,
    pics,
    canManage,
}: {
    supabase: Supabase;
    planId: string;
    pics: Choice[];
    canManage: boolean;
}) {
    const t = await getTranslations("Plans");
    const format = await getFormatter();
    const { data, error } = await supabase
        .from("plan_program_items")
        .select(
            "id, slot_date, start_time, end_time, title, details, pic_id, note",
        )
        .eq("plan_id", planId)
        .order("slot_date", { ascending: true, nullsFirst: true })
        .order("start_time", { ascending: true })
        .order("created_at", { ascending: true });
    if (error) throw error;

    const hhmm = (v: string | null) => (v ? v.slice(0, 5) : "");
    const slot = (r: (typeof data)[number]) => {
        const time = r.end_time
            ? `${hhmm(r.start_time)}–${hhmm(r.end_time)}`
            : hhmm(r.start_time);
        if (!r.slot_date) return time;
        const day = format.dateTime(new Date(`${r.slot_date}T12:00:00Z`), {
            weekday: "short",
            day: "numeric",
            month: "numeric",
        });
        return `${day} · ${time}`;
    };
    const picName = (id: string | null) =>
        (id && pics.find((p) => p.value === id)?.label) || "-";
    const actions = (r: (typeof data)[number]) =>
        canManage && (
            <div className="flex items-center justify-end gap-1">
                <ProgramItemDialog
                    planId={planId}
                    pics={pics}
                    item={{
                        id: r.id,
                        values: {
                            slotDate: r.slot_date ?? "",
                            startTime: hhmm(r.start_time),
                            endTime: hhmm(r.end_time),
                            title: r.title,
                            details: r.details ?? "",
                            picId: r.pic_id ?? "",
                            note: r.note ?? "",
                        },
                    }}
                    label={t("frame.editLabel", { title: r.title })}
                />
                <ConfirmDelete
                    action={deleteProgramItem.bind(null, r.id)}
                    buttonLabel={t("delete")}
                    label={t("frame.deleteLabel", { title: r.title })}
                    title={t("frame.deleteTitle", { title: r.title })}
                    text={t("frame.deleteText")}
                    confirm={t("delete")}
                    cancel={t("cancel")}
                    errors={{
                        notFound: t("errors.notFound"),
                        failed: t("errors.failed"),
                        forbidden: t("errors.forbidden"),
                    }}
                />
            </div>
        );
    const details = (r: (typeof data)[number]) =>
        r.details && (
            <p className="text-ink-muted mt-1 text-sm font-normal whitespace-pre-wrap">
                {r.details}
            </p>
        );

    return (
        <DataTableCard
            headingId="program-frame"
            title={t("frame.title")}
            count={data.length}
            actions={
                canManage && <ProgramItemDialog planId={planId} pics={pics} />
            }
            empty={
                data.length === 0 ? (
                    <EmptyState
                        icon={CalendarClock}
                        headingLevel="h3"
                        title={t("frame.empty")}
                        body={
                            canManage
                                ? t("frame.emptyBody")
                                : t("frame.emptyReadOnly")
                        }
                    />
                ) : undefined
            }
            table={
                <Table>
                    <caption className="sr-only">{t("frame.title")}</caption>
                    <TableHeader>
                        <TableRow>
                            <TableHead scope="col" className="w-44">
                                {t("frame.fields.slot")}
                            </TableHead>
                            <TableHead scope="col">
                                {t("frame.fields.title")}
                            </TableHead>
                            <TableHead scope="col">
                                {t("frame.fields.picId")}
                            </TableHead>
                            <TableHead scope="col">
                                {t("frame.fields.note")}
                            </TableHead>
                            {canManage && (
                                <TableHead scope="col">
                                    <span className="sr-only">
                                        {t("columns.actions")}
                                    </span>
                                </TableHead>
                            )}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {data.map((r) => (
                            <TableRow key={r.id} data-frame-item>
                                <TableCell className="tabular align-top whitespace-nowrap">
                                    {slot(r)}
                                </TableCell>
                                <th
                                    scope="row"
                                    className="text-heading px-4 py-2 text-left align-top font-semibold break-words"
                                >
                                    {r.title}
                                    {details(r)}
                                </th>
                                <TableCell className="align-top">
                                    {picName(r.pic_id)}
                                </TableCell>
                                <TableCell className="align-top text-sm whitespace-pre-wrap">
                                    {r.note || "-"}
                                </TableCell>
                                {canManage && (
                                    <TableCell className="align-top">
                                        {actions(r)}
                                    </TableCell>
                                )}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            }
            cards={
                <RowCards>
                    {data.map((r) => (
                        <RowCard key={r.id}>
                            <div
                                data-frame-item
                                className="flex flex-col gap-1"
                            >
                                <span className="text-ink-muted tabular text-sm">
                                    {slot(r)}
                                </span>
                                <span className="text-heading font-semibold break-words">
                                    {r.title}
                                </span>
                                {details(r)}
                                <p className="text-sm">
                                    {t("frame.fields.picId")}:{" "}
                                    {picName(r.pic_id)}
                                </p>
                                {r.note && (
                                    <p className="text-sm whitespace-pre-wrap">
                                        {t("frame.fields.note")}: {r.note}
                                    </p>
                                )}
                                {actions(r)}
                            </div>
                        </RowCard>
                    ))}
                </RowCards>
            }
        />
    );
}
