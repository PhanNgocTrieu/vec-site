"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { orderBoxes, setOverseer, type OrgResult } from "./actions";
import type { GroupBox, LeaderBox } from "./data";

/** The chart's own settings: who oversees each group, and the order of the boxes. */
export function ChartEditor({
    overseers,
    groups,
    levels,
}: {
    /** The Core Team, leader first. */
    overseers: LeaderBox[];
    groups: GroupBox[];
    levels: { name: string; boxes: LeaderBox[] }[];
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
    const move = (boxes: LeaderBox[], from: number, by: number) => {
        const ids = boxes.map((b) => b.id);
        [ids[from], ids[from + by]] = [ids[from + by], ids[from]];
        run(() => orderBoxes(ids));
    };

    return (
        <section
            aria-labelledby="org-edit"
            className="border-line bg-surface rounded-card flex flex-col gap-4 border p-4 md:p-6"
        >
            <h2 id="org-edit" className="text-heading text-xl font-semibold">
                {t("editTitle")}
            </h2>
            {failed && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t("failed")}
                </p>
            )}
            {groups.length > 0 && (
                <div className="flex flex-col gap-2">
                    <h3 className="font-semibold">{t("overseers")}</h3>
                    <p className="text-ink-muted text-sm">
                        {t("overseersHint")}
                    </p>
                    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {groups.map((g) => (
                            <li
                                key={g.id}
                                className="border-line flex items-center justify-between gap-2 rounded-md border p-2"
                            >
                                <span className="min-w-0 text-sm font-medium break-words">
                                    {g.name}
                                </span>
                                <NativeSelect
                                    className="w-44 shrink-0"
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
                                    {overseers.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.name}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {levels
                .filter((l) => l.boxes.length > 1)
                .map((level) => (
                    <div key={level.name} className="flex flex-col gap-2">
                        <h3 className="font-semibold">
                            {t("order")}: {level.name}
                        </h3>
                        <ul className="flex flex-wrap gap-2">
                            {level.boxes.map((b, i) => (
                                <li
                                    key={b.id}
                                    data-org-order
                                    className="border-line flex items-center gap-1 rounded-md border p-1"
                                >
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={t("left", { name: b.name })}
                                        disabled={i === 0 || pending}
                                        onClick={() => move(level.boxes, i, -1)}
                                    >
                                        <ArrowLeft aria-hidden />
                                    </Button>
                                    <span className="text-sm">{b.name}</span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={t("right", {
                                            name: b.name,
                                        })}
                                        disabled={
                                            i === level.boxes.length - 1 ||
                                            pending
                                        }
                                        onClick={() => move(level.boxes, i, 1)}
                                    >
                                        <ArrowRight aria-hidden />
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
        </section>
    );
}
