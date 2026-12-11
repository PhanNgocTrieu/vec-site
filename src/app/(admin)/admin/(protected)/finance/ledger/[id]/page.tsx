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
import { can, requirePermission } from "@/lib/auth/permissions";
import { financeFileUrl } from "@/lib/finance/file-storage";
import { formatDay, formatMoment } from "@/lib/finance/format";
import { signedAmount } from "@/lib/finance/ledger";
import { formatVnd } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { TX_COLUMNS, donorNames, ledgerChoices } from "../data";
import { ReceiptUpload, VoidEntry } from "./EntryActions";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.ledger");
    return { title: t("entry") };
}

const DONE = [
    "added",
    "saved",
    "savedNoFile",
    "voided",
    "receipt",
    "transferred",
] as const;

/**
 * One ledger entry (006 US4, US5): what, when, where, who gave, the receipt, and where it
 * came from (an offering count, an expense request, the other half of a transfer).
 * The Treasurer corrects it in an open month, adds a receipt, or voids it with a reason.
 */
export default async function LedgerEntryPage({
    params,
}: PageProps<"/admin/finance/ledger/[id]">) {
    const user = await requirePermission("finance.view");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Finance.ledger");
    const locale = await getLocale();
    const record = can(user, "finance.record");

    const supabase = await createClient();
    const { data: tx, error } = await supabase
        .from("finance_transactions")
        .select(`${TX_COLUMNS}, offering_count_id`)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!tx) notFound();

    const [choices, donors, closed, pair, request, names, fileUrl] =
        await Promise.all([
            ledgerChoices(locale),
            donorNames([tx.donor_person_id]),
            supabase.rpc("finance_month_closed", { p_day: tx.occurred_on }),
            tx.transfer_id
                ? supabase
                      .from("finance_transactions")
                      .select("id, kind, fund_id, account_id")
                      .eq("transfer_id", tx.transfer_id)
                      .neq("id", tx.id)
                      .maybeSingle()
                : Promise.resolve({ data: null, error: null }),
            supabase
                .from("expense_requests")
                .select("id, purpose")
                .eq("transaction_id", tx.id)
                .maybeSingle(),
            supabase.rpc("finance_actor_names", {
                p_ids: [tx.created_by, tx.voided_by].filter(
                    (v): v is string => !!v,
                ),
            }),
            tx.attachment_path
                ? financeFileUrl(supabase, tx.attachment_path)
                : Promise.resolve(null),
        ]);
    for (const r of [closed, pair, request, names]) if (r.error) throw r.error;
    const nameOf = new Map((names.data ?? []).map((n) => [n.id, n.full_name]));
    const who = (uid: string | null) =>
        (uid && nameOf.get(uid)) || t("someone");
    const fundById = new Map(choices.funds.map((f) => [f.id, f.name]));
    const accountById = new Map(choices.accounts.map((a) => [a.id, a.name]));
    const categoryById = new Map(choices.categories.map((c) => [c.id, c.name]));
    const n = signedAmount(tx.kind, tx.amount);
    const monthClosed = closed.data === true;
    const editable =
        record &&
        !tx.voided_at &&
        !monthClosed &&
        ["income", "expense"].includes(tx.kind);

    const facts: [string, React.ReactNode][] = [
        [t("columns.date"), formatDay(tx.occurred_on, locale)],
        [t("columns.kind"), t(`kind.${tx.kind}`)],
        [t("columns.fund"), fundById.get(tx.fund_id)],
        [t("columns.account"), accountById.get(tx.account_id)],
    ];
    if (tx.category_id)
        facts.push([t("columns.category"), categoryById.get(tx.category_id)]);
    if (tx.donor_person_id) {
        facts.push([t("columns.donor"), donors.get(tx.donor_person_id) ?? "—"]);
    }
    if (pair.data) {
        facts.push([
            tx.kind === "transfer_out" ? t("columns.to") : t("columns.from"),
            `${fundById.get(pair.data.fund_id)} · ${accountById.get(pair.data.account_id)}`,
        ]);
    }
    if (tx.offering_count_id) {
        facts.push([
            t("columns.source"),
            <Link
                key="count"
                href={`/admin/finance/counts/${tx.offering_count_id}`}
                className="underline underline-offset-4"
            >
                {t("fromCount")}
            </Link>,
        ]);
    }
    if (request.data) {
        facts.push([
            t("columns.source"),
            <Link
                key="request"
                href={`/admin/finance/requests/${request.data.id}`}
                className="underline underline-offset-4"
            >
                {t("fromRequest", { purpose: request.data.purpose })}
            </Link>,
        ]);
    }
    facts.push([
        t("columns.recordedBy"),
        t("recordedAt", {
            name: who(tx.created_by),
            time: formatMoment(tx.created_at, locale),
        }),
    ]);

    const card =
        "border-line bg-surface shadow-card rounded-card border p-4 md:p-6";

    return (
        <section className="flex max-w-3xl flex-col gap-6">
            <PageHeader
                title={tx.description || t(`kind.${tx.kind}`)}
                crumbs={[{ label: t("title"), href: "/admin/finance/ledger" }]}
                meta={
                    tx.voided_at ? (
                        <StatusBadge
                            domain="financeItem"
                            status="voided"
                            label={t("voided")}
                        />
                    ) : monthClosed ? (
                        <StatusBadge tone="neutral" label={t("closedMonth")} />
                    ) : undefined
                }
                actions={
                    editable && (
                        <Button asChild variant="outline" className="h-10 px-4">
                            <Link href={`/admin/finance/ledger/${tx.id}/edit`}>
                                {t("edit")}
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

            {tx.voided_at && (
                <div
                    role="note"
                    className="bg-danger-bg text-danger-fg rounded-card flex flex-col gap-1 p-4"
                >
                    <p className="font-semibold">
                        {t("voidedBy", {
                            name: who(tx.voided_by),
                            time: formatMoment(tx.voided_at, locale),
                        })}
                    </p>
                    <p className="break-words whitespace-pre-line">
                        {tx.void_reason}
                    </p>
                </div>
            )}

            <section aria-labelledby="entry-facts" className={card}>
                <h2 id="entry-facts" className="sr-only">
                    {t("entry")}
                </h2>
                <p
                    className={cn(
                        "tabular text-heading mb-4 text-3xl font-bold",
                        tx.voided_at && "text-ink-muted line-through",
                    )}
                >
                    {n > 0 ? "+" : "−"}
                    {formatVnd(Math.abs(n), locale)}
                </p>
                <dl className="divide-line flex flex-col divide-y">
                    {facts.map(([label, value], i) => (
                        <div
                            key={i}
                            className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-4"
                        >
                            <dt className="text-ink-muted text-sm sm:w-40 sm:shrink-0">
                                {label}
                            </dt>
                            <dd className="min-w-0 break-words">{value}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section aria-labelledby="entry-receipt" className={card}>
                <h2
                    id="entry-receipt"
                    className="font-heading text-heading mb-3 text-xl font-semibold"
                >
                    {t("receipt.title")}
                </h2>
                {fileUrl ? (
                    <p className="mb-3">
                        <a
                            href={fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-4"
                        >
                            {t("receipt.open")}
                        </a>
                    </p>
                ) : (
                    <p className="text-ink-muted mb-3 text-sm">
                        {t("receipt.none")}
                    </p>
                )}
                {record && !tx.voided_at && !monthClosed && (
                    <ReceiptUpload id={tx.id} replace={!!tx.attachment_path} />
                )}
            </section>

            {record && !tx.voided_at && !monthClosed && (
                <div>
                    <VoidEntry
                        id={tx.id}
                        version={tx.version}
                        transfer={!!tx.transfer_id}
                    />
                </div>
            )}
        </section>
    );
}
