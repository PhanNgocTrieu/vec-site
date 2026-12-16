import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ClipboardList, Plus } from "lucide-react";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireActiveUser } from "@/lib/auth/permissions";
import { vietnamToday } from "@/lib/attendance/dates";
import { planGroupName } from "@/lib/ministries/pinned";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { planGroups } from "@/lib/ministries/data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("title") };
}

const VIEWS = ["current", "past"] as const;
type View = (typeof VIEWS)[number];

/**
 * Plans (009 US1, US3; plan D10): one page for every group, filtered by group in the
 * address so a link can be shared. Every admin user may open it; each sees the plans of
 * the groups they edit and those with a task of theirs (D3, D4).
 */
export default async function PlansPage({
    searchParams,
}: PageProps<"/admin/plans">) {
    await requireActiveUser();
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const format = await getFormatter();
    const params = await searchParams;
    const supabase = await createClient();

    const groups = await planGroups(supabase, locale);
    const groupParam = typeof params.group === "string" ? params.group : "";
    const group = groups.find((g) => g.id === groupParam) ?? null;
    const view: View = params.view === "past" ? "past" : "current";

    const { data, error } = await supabase.rpc("plan_overview", {
        p_group_id: group?.id,
    });
    if (error) throw error;
    const today = vietnamToday();
    const isPast = (p: { status: string; ends_on: string }) =>
        p.status !== "active" || p.ends_on < today;
    const plans = data
        .filter((p) => (view === "past" ? isPast(p) : !isPast(p)))
        .sort((a, b) =>
            view === "past"
                ? b.starts_on.localeCompare(a.starts_on)
                : a.starts_on.localeCompare(b.starts_on),
        );
    const canAdd = groups.some((g) => g.canEdit);
    const query = (v: View) =>
        `/admin/plans?${new URLSearchParams({
            ...(group ? { group: group.id } : {}),
            view: v,
        })}`;
    const range = (from: string, to: string) =>
        format.dateTimeRange(new Date(from), new Date(to), {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
        });

    return (
        <div className="flex flex-col gap-5">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    canAdd && (
                        <Button asChild>
                            <Link
                                href={
                                    group?.canEdit
                                        ? `/admin/plans/new?group=${group.id}`
                                        : "/admin/plans/new"
                                }
                            >
                                <Plus aria-hidden />
                                {t("addButton")}
                            </Link>
                        </Button>
                    )
                }
            />
            <Suspense>
                <DoneToast messages={{ added: t("done.added") }} />
            </Suspense>

            {groups.length > 0 && (
                <form
                    method="get"
                    aria-label={t("filter.label")}
                    className="border-line bg-surface shadow-card rounded-card flex flex-wrap items-end gap-3 border p-4"
                >
                    <input type="hidden" name="view" value={view} />
                    <div className="flex min-w-0 flex-col gap-1.5">
                        <Label htmlFor="plans-group">{t("filter.group")}</Label>
                        <select
                            id="plans-group"
                            name="group"
                            defaultValue={group?.id ?? ""}
                            className={cn(
                                NATIVE_FIELD,
                                "h-12 w-full max-w-full min-w-56 sm:w-auto",
                            )}
                        >
                            <option value="">{t("filter.all")}</option>
                            {groups.map((g) => (
                                <option key={g.id} value={g.id}>
                                    {planGroupName(g, locale)}
                                </option>
                            ))}
                        </select>
                    </div>
                    <Button
                        type="submit"
                        variant="outline"
                        className="h-12 px-5"
                    >
                        {t("filter.show")}
                    </Button>
                </form>
            )}

            <nav aria-label={t("views.label")} className="flex flex-wrap gap-2">
                {VIEWS.map((v) => (
                    <Link
                        key={v}
                        href={query(v)}
                        aria-current={v === view ? "page" : undefined}
                        className={cn(
                            "border-line rounded-full border px-4 py-2.5 text-sm font-semibold",
                            v === view
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-surface hover:bg-surface-muted",
                        )}
                    >
                        {t(`views.${v}`)}
                    </Link>
                ))}
            </nav>

            {plans.length === 0 ? (
                <EmptyState
                    icon={ClipboardList}
                    title={t(
                        groups.length === 0
                            ? "empty.noGroupsTitle"
                            : `empty.${view}Title`,
                    )}
                    body={t(
                        groups.length === 0
                            ? "empty.noGroupsBody"
                            : canAdd
                              ? "empty.addBody"
                              : "empty.body",
                    )}
                />
            ) : (
                <ul
                    aria-label={t("listLabel")}
                    className="grid gap-4 md:grid-cols-2"
                >
                    {plans.map((p) => {
                        const done =
                            p.total_tasks > 0
                                ? Math.round(
                                      (p.done_tasks / p.total_tasks) * 100,
                                  )
                                : 0;
                        return (
                            <li
                                key={p.id}
                                data-plan={p.id}
                                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <h2 className="font-heading min-w-0 text-lg font-semibold break-words">
                                        <Link
                                            href={`/admin/plans/${p.id}`}
                                            className="underline underline-offset-4"
                                        >
                                            {p.title}
                                        </Link>
                                    </h2>
                                    <StatusBadge
                                        domain="plan"
                                        status={p.status}
                                        label={t(`status.${p.status}`)}
                                    />
                                </div>
                                <p className="text-muted-foreground text-sm">
                                    {planGroupName(
                                        {
                                            id: p.group_id,
                                            kind: "",
                                            nameEn: p.group_name_en,
                                            nameVi: p.group_name_vi,
                                        },
                                        locale,
                                    )}{" "}
                                    · {range(p.starts_on, p.ends_on)}
                                    {p.owner_name &&
                                        ` · ${t("owner", { name: p.owner_name })}`}
                                </p>
                                <div className="flex flex-col gap-1.5">
                                    <div
                                        role="progressbar"
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-valuenow={done}
                                        aria-label={t("progressLabel", {
                                            title: p.title,
                                        })}
                                        className="bg-surface-muted h-2 overflow-hidden rounded-full"
                                    >
                                        <div
                                            className="bg-primary h-full rounded-full"
                                            style={{ width: `${done}%` }}
                                        />
                                    </div>
                                    <p className="text-sm">
                                        {t("progress", {
                                            done: p.done_tasks,
                                            total: p.total_tasks,
                                        })}
                                        {p.overdue_tasks > 0 && (
                                            <span className="text-danger-fg font-semibold">
                                                {" · "}
                                                {t("overdue", {
                                                    count: p.overdue_tasks,
                                                })}
                                            </span>
                                        )}
                                        {p.blocked_tasks > 0 && (
                                            <span className="text-warning-fg font-semibold">
                                                {" · "}
                                                {t("blocked", {
                                                    count: p.blocked_tasks,
                                                })}
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
