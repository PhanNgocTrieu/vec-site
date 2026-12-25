import { CalendarClock } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DataTableCard } from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import type { createClient } from "@/lib/supabase/server";
import { AddFrameButton, FrameEditor } from "./FrameEditor";
import { ProgramSheet } from "./ProgramSheet";
import { ProgramSheetDialog } from "./ProgramSheetDialog";
import { picOptions } from "./pic-options";
import { programFrames, programSheet } from "./sheet";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Choice = { value: string; label: string };

/**
 * The program frames of a program (plans.view): each one a running order, in the order the
 * user gives it. plans.manage adds a frame with "+" (it starts with one blank row), types
 * straight into the rows, moves them up and down, and deletes. Everyone opens the program
 * sheet ("View program"), to read it, save it as an image or PDF.
 */
export async function ProgramFrame({
    supabase,
    plan,
    pics,
    canManage,
}: {
    supabase: Supabase;
    plan: Parameters<typeof programSheet>[1] & { id: string };
    /** Accounts, for the name of the program's own PIC on the sheet. */
    pics: Choice[];
    canManage: boolean;
}) {
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const [frames, choices] = await Promise.all([
        programFrames(supabase, plan.id, locale),
        canManage ? picOptions(supabase, locale) : null,
    ]);
    const sheet = await programSheet(supabase, plan, frames, pics, locale);

    return (
        <DataTableCard
            headingId="program-frame"
            title={t("frame.title")}
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    <ProgramSheetDialog planId={plan.id}>
                        <ProgramSheet sheet={sheet} />
                    </ProgramSheetDialog>
                    {canManage && (
                        <AddFrameButton
                            planId={plan.id}
                            count={frames.length}
                        />
                    )}
                </div>
            }
            empty={
                frames.length === 0 ? (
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
            table={undefined}
            cards={
                <div className="divide-line divide-y border-t">
                    {frames.map((frame) => (
                        <FrameEditor
                            key={frame.id}
                            planId={plan.id}
                            frame={frame}
                            choices={choices}
                        />
                    ))}
                </div>
            }
        />
    );
}
