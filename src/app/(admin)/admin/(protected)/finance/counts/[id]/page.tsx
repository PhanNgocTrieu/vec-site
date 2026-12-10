import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { formatVnd } from "@/lib/finance/money";
import { fundName } from "@/lib/finance/summary";
import { createClient } from "@/lib/supabase/server";
import {
    COUNT_COLUMNS,
    actorNames,
    countTotalText,
    formatMoment,
    formatServiceDate,
    type CountRow,
} from "../data";
import { CheckCount, PostCount } from "./CountActions";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.counts");
    return { title: t("title") };
}

const DONE = ["added", "saved", "confirmed", "posted"] as const;

/**
 * One offering count (006 US2, US3): its amounts and who did what. The second person
 * confirms or reports a mismatch; the person who made it corrects it; the Treasurer posts
 * it. RLS decides who sees it; the functions decide who may act.
 */
export default async function OfferingCountPage({
    params,
}: PageProps<"/admin/finance/counts/[id]">) {
    const user = await requireAnyPermission([
        "offering_counts.enter",
        "finance.view",
    ]);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Finance.counts");
    const locale = await getLocale();
    const enter = can(user, "offering_counts.enter");
    const record = can(user, "finance.record");

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("offering_counts")
        .select(COUNT_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    const count = data as CountRow | null;
    if (!count) notFound();

    const [names, funds, accounts] = await Promise.all([
        actorNames([count]),
        supabase
            .from("funds")
            .select("id, name_en, name_vi")
            .in(
                "id",
                count.offering_count_lines.map((l) => l.fund_id),
            ),
        record && count.status === "confirmed"
            ? supabase
                  .from("money_accounts")
                  .select("id, name")
                  .is("archived_at", null)
                  .order("sort_order")
                  .order("name")
            : Promise.resolve({ data: [], error: null }),
    ]);
    if (funds.error) throw funds.error;
    if (accounts.error) throw accounts.error;
    const fundById = new Map(
        (funds.data ?? []).map((f) => [f.id, fundName(f, locale)]),
    );
    const who = (id: string | null) =>
        (id && names.get(id)) || t("detail.someone");
    const mine = count.created_by === user.id;
    const date = formatServiceDate(count.service_date, locale);

    const people = [
        t("detail.madeAt", {
            name: who(count.created_by),
            time: formatMoment(count.created_at, locale),
        }),
        count.confirmed_at &&
            t("detail.confirmedAt", {
                name: who(count.confirmed_by),
                time: formatMoment(count.confirmed_at, locale),
            }),
        count.posted_at &&
            t("detail.postedAt", {
                name: who(count.posted_by),
                time: formatMoment(count.posted_at, locale),
            }),
    ].filter(Boolean) as string[];

    const card =
        "border-line bg-surface shadow-card rounded-card border p-4 md:p-6";

    return (
        <section className="mx-auto flex w-full max-w-3xl flex-col gap-6">
            <PageHeader
                title={t("detailTitle", { service: count.service_name, date })}
                crumbs={[{ label: t("title"), href: "/admin/finance/counts" }]}
                meta={
                    <StatusBadge
                        domain="offeringCount"
                        status={count.status}
                        label={t(`status.${count.status}`)}
                    />
                }
                actions={
                    mine &&
                    enter &&
                    ["pending", "mismatch"].includes(count.status) && (
                        <Button asChild variant="outline" className="h-12 px-5">
                            <Link
                                href={`/admin/finance/counts/${count.id}/edit`}
                            >
                                {t("detail.edit")}
                            </Link>
                        </Button>
                    )
                }
            />
            <Suspense>
                <DoneToast
                    messages={Object.fromEntries(
                        DONE.map((d) => [d, t(`done.${d}`)]),
                    )}
                />
            </Suspense>

            {count.status === "mismatch" && count.mismatch_note && (
                <div
                    role="note"
                    className="bg-danger-bg text-danger-fg rounded-card flex flex-col gap-1 p-4"
                >
                    <p className="font-semibold">{t("detail.mismatchNote")}</p>
                    <p className="break-words whitespace-pre-line">
                        {count.mismatch_note}
                    </p>
                    {mine && (
                        <p className="text-sm">{t("detail.ownMismatch")}</p>
                    )}
                </div>
            )}

            <section aria-labelledby="count-amounts" className={card}>
                <h2
                    id="count-amounts"
                    className="font-heading text-heading mb-3 text-xl font-semibold"
                >
                    {t("detail.amounts")}
                </h2>
                <dl className="divide-line flex flex-col divide-y">
                    {count.offering_count_lines.map((l) => (
                        <div
                            key={l.fund_id}
                            className="flex items-center justify-between gap-4 py-3"
                        >
                            <dt className="text-ink min-w-0 break-words">
                                {fundById.get(l.fund_id) ?? "—"}
                            </dt>
                            <dd className="tabular text-ink text-lg font-semibold whitespace-nowrap">
                                {formatVnd(l.amount, locale)}
                            </dd>
                        </div>
                    ))}
                    <div className="flex items-center justify-between gap-4 pt-3">
                        <dt className="text-ink-muted font-medium">
                            {t("detail.total")}
                        </dt>
                        <dd className="tabular text-heading text-xl font-bold whitespace-nowrap">
                            {countTotalText(count, locale)}
                        </dd>
                    </div>
                </dl>
                {count.note && (
                    <div className="border-line mt-4 border-t pt-3">
                        <p className="text-ink-muted text-sm font-medium">
                            {t("detail.note")}
                        </p>
                        <p className="break-words whitespace-pre-line">
                            {count.note}
                        </p>
                    </div>
                )}
            </section>

            <section aria-labelledby="count-people" className={card}>
                <h2
                    id="count-people"
                    className="font-heading text-heading mb-3 text-xl font-semibold"
                >
                    {t("detail.people")}
                </h2>
                <ul className="flex flex-col gap-2 text-sm">
                    {people.map((p) => (
                        <li key={p}>{p}</li>
                    ))}
                </ul>
                {count.status === "pending" && (
                    <p className="text-ink-muted mt-3 text-sm">
                        {mine
                            ? t("detail.ownWaiting")
                            : t("detail.waitingConfirm")}
                    </p>
                )}
                {count.status === "confirmed" && !record && (
                    <p className="text-ink-muted mt-3 text-sm">
                        {t("detail.waitingPost")}
                    </p>
                )}
            </section>

            {count.status === "confirmed" && record && (
                <section aria-labelledby="count-post" className={card}>
                    <h2
                        id="count-post"
                        className="font-heading text-heading mb-3 text-xl font-semibold"
                    >
                        {t("detail.postTitle")}
                    </h2>
                    <PostCount
                        id={count.id}
                        version={count.version}
                        accounts={accounts.data ?? []}
                    />
                </section>
            )}

            {count.status === "pending" && enter && !mine && (
                <CheckCount
                    id={count.id}
                    version={count.version}
                    makerName={who(count.created_by)}
                />
            )}
        </section>
    );
}
