import type { Metadata } from "next";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { financeFileUrl } from "@/lib/finance/file-storage";
import { formatDay, formatMoment } from "@/lib/finance/format";
import { formatVnd, formatVndNumber } from "@/lib/finance/money";
import { todayInVietnam } from "@/lib/finance/periods";
import { createClient } from "@/lib/supabase/server";
import {
    REQUEST_COLUMNS,
    groupNames,
    requestPeople,
    type RequestRow,
} from "../data";
import { CancelRequest, PayRequest, ReviewRequest } from "./RequestActions";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.requests");
    return { title: t("detailTitle") };
}

const DONE = [
    "sent",
    "sentNoFile",
    "cancelled",
    "approved",
    "rejected",
    "paid",
] as const;

/**
 * One expense request (006 US7): what it is for, who asked, who reviewed and paid. The
 * requester cancels it while pending; a reviewer who is not the requester approves or
 * rejects it; finance.manage marks an approved one as paid. The database checks each step again.
 */
export default async function ExpenseRequestPage({
    params,
}: PageProps<"/admin/invoices/[id]">) {
    const user = await requireAnyPermission([
        "expense_requests.create",
        "expense_requests.review",
        "finance.view",
    ]);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Finance.requests");
    const locale = await getLocale();
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("expense_requests")
        .select(REQUEST_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    const req = data as RequestRow | null;
    if (!req) notFound();

    const mine = req.requested_by === user.id;
    const canReview =
        can(user, "expense_requests.review") &&
        !mine &&
        req.status === "pending";
    const canPay = can(user, "finance.manage") && req.status === "approved";
    const [people, groups, fileUrl] = await Promise.all([
        requestPeople([req]),
        groupNames(user, locale),
        req.attachment_path
            ? financeFileUrl(supabase, req.attachment_path)
            : Promise.resolve(null),
    ]);
    const who = (uid: string | null) =>
        (uid && people.get(uid)) || t("someone");

    const facts: [string, React.ReactNode][] = [
        [
            t("fields.amount"),
            <span key="a" className="tabular font-semibold">
                {formatVnd(req.amount_estimate, locale)}
            </span>,
        ],
        [
            t("fields.group"),
            (req.group_id && groups.byId.get(req.group_id)) || t("noGroup"),
        ],
        [
            t("fields.requested"),
            t("by", {
                name: who(req.requested_by),
                time: formatMoment(req.created_at, locale),
            }),
        ],
    ];
    if (req.reviewed_at) {
        facts.push([
            req.status === "rejected"
                ? t("fields.rejected")
                : t("fields.approved"),
            t("by", {
                name: who(req.reviewed_by),
                time: formatMoment(req.reviewed_at, locale),
            }),
        ]);
    }
    if (req.paid_at && req.paid_amount !== null && req.paid_on) {
        facts.push(
            [
                t("fields.paidAmount"),
                <span key="m" className="tabular font-semibold">
                    {formatVnd(req.paid_amount, locale)}
                </span>,
            ],
            [t("fields.paidOn"), formatDay(req.paid_on, locale)],
            [
                t("fields.paid"),
                t("by", {
                    name: who(req.paid_by),
                    time: formatMoment(req.paid_at, locale),
                }),
            ],
        );
    }
    facts.push([
        t("fields.quote"),
        fileUrl ? (
            <a
                key="q"
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
            >
                {t("openQuote")}
            </a>
        ) : (
            t("noQuote")
        ),
    ]);

    const card =
        "border-line bg-surface shadow-card rounded-card border p-4 md:p-6";

    return (
        <section className="flex max-w-3xl flex-col gap-6">
            <PageHeader
                title={req.purpose}
                crumbs={[{ label: t("title"), href: "/admin/invoices" }]}
                meta={
                    <StatusBadge
                        domain="expenseRequest"
                        status={req.status}
                        label={t(`status.${req.status}`)}
                    />
                }
                actions={
                    mine &&
                    req.status === "pending" && (
                        <CancelRequest id={req.id} version={req.version} />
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

            {req.status === "rejected" && req.reject_reason && (
                <div
                    role="note"
                    className="bg-danger-bg text-danger-fg rounded-card flex flex-col gap-1 p-4"
                >
                    <p className="font-semibold">{t("rejectReason")}</p>
                    <p className="break-words whitespace-pre-line">
                        {req.reject_reason}
                    </p>
                </div>
            )}

            <section aria-labelledby="request-facts" className={card}>
                <h2
                    id="request-facts"
                    className="font-heading text-heading mb-3 text-xl font-semibold"
                >
                    {t("details")}
                </h2>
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
                {req.status === "pending" && (
                    <p className="text-ink-muted mt-3 text-sm">
                        {mine ? t("waitingYours") : t("waiting")}
                    </p>
                )}
                {req.status === "approved" && !canPay && (
                    <p className="text-ink-muted mt-3 text-sm">
                        {t("waitingPay")}
                    </p>
                )}
            </section>

            {canReview && (
                <section aria-labelledby="request-review" className={card}>
                    <h2
                        id="request-review"
                        className="font-heading text-heading mb-3 text-xl font-semibold"
                    >
                        {t("review.title")}
                    </h2>
                    <ReviewRequest id={req.id} version={req.version} />
                </section>
            )}

            {canPay && (
                <section aria-labelledby="request-pay" className={card}>
                    <h2
                        id="request-pay"
                        className="font-heading text-heading mb-3 text-xl font-semibold"
                    >
                        {t("pay.title")}
                    </h2>
                    <PayRequest
                        id={req.id}
                        version={req.version}
                        defaults={{
                            amount: formatVndNumber(
                                req.amount_estimate,
                                locale,
                            ),
                            paidOn: todayInVietnam(),
                        }}
                    />
                </section>
            )}
        </section>
    );
}
