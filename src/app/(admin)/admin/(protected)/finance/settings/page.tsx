import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Landmark, Plus, Tags, Wallet } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { StatusBadge, Tag } from "@/components/ui/status-badge";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { formatVnd } from "@/lib/finance/money";
import { fundName } from "@/lib/finance/summary";
import { createClient } from "@/lib/supabase/server";
import { ArchiveButton } from "./ArchiveButton";
import { TreasuryGroupForm } from "./TreasuryGroupForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.settings");
    return { title: t("title") };
}

const DONE = [
    "fundAdded",
    "fundSaved",
    "accountAdded",
    "accountSaved",
    "categoryAdded",
    "categorySaved",
    "openingAdded",
    "treasurySaved",
] as const;

type Named = { name_en: string | null; name_vi: string | null };

/**
 * Finance settings (006 US1): funds, money accounts and the Treasury group for fund
 * managers (Treasurer, Core Team Leader, Core Team, Head Unit); categories for the
 * Treasurer; opening balances (ledger entries) for whoever records. Nothing is deleted:
 * items stop being used and stay in the reports.
 */
export default async function FinanceSettingsPage() {
    const user = await requireAnyPermission([
        "finance.manage_funds",
        "finance.manage_categories",
    ]);
    const t = await getTranslations("Finance.settings");
    const locale = await getLocale();
    const name = (row: Named) => fundName(row, locale);
    const manageFunds = can(user, "finance.manage_funds");
    const manageCategories = can(user, "finance.manage_categories");
    const record = can(user, "finance.record");

    const supabase = await createClient();
    const [funds, accounts, categories, settings, groups, openings] =
        await Promise.all([
            supabase
                .from("funds")
                .select(
                    "id, name_en, name_vi, description_en, description_vi, receives_offerings, archived_at",
                )
                .order("archived_at", { nullsFirst: true })
                .order("sort_order")
                .order("name_en"),
            supabase
                .from("money_accounts")
                .select("id, kind, name, bank_name, account_last4, archived_at")
                .order("archived_at", { nullsFirst: true })
                .order("sort_order")
                .order("name"),
            supabase
                .from("finance_categories")
                .select("id, direction, name_en, name_vi, archived_at")
                .order("direction")
                .order("archived_at", { nullsFirst: true })
                .order("sort_order")
                .order("name_en"),
            supabase
                .from("finance_settings")
                .select("treasury_group_id")
                .maybeSingle(),
            manageFunds
                ? supabase.rpc("finance_group_options")
                : Promise.resolve({ data: [], error: null }),
            record
                ? supabase
                      .from("finance_transactions")
                      .select("id, occurred_on, amount, fund_id, account_id")
                      .eq("kind", "opening")
                      .is("voided_at", null)
                      .order("occurred_on")
                : Promise.resolve({ data: [], error: null }),
        ]);
    for (const r of [funds, accounts, categories, settings, groups, openings]) {
        if (r.error) throw r.error;
    }
    const fundList = funds.data ?? [];
    const accountList = accounts.data ?? [];
    const categoryList = categories.data ?? [];
    const ministries = (groups.data ?? [])
        .filter((g) => g.kind === "ministry")
        .map((g) => ({ id: g.id, name: name(g) }));
    const fundById = new Map(fundList.map((f) => [f.id, name(f)]));
    const accountById = new Map(accountList.map((a) => [a.id, a.name]));

    const status = (archived: string | null) => (
        <StatusBadge
            domain="financeItem"
            status={archived ? "archived" : "active"}
            label={archived ? t("archived") : t("active")}
        />
    );
    const addButton = (href: string, label: string) => (
        <Button asChild variant="outline" className="h-10 px-3">
            <Link href={href}>
                <Plus aria-hidden />
                {label}
            </Link>
        </Button>
    );
    const editLink = (href: string, label: string) => (
        <Button asChild variant="outline" className="h-10 px-3">
            <Link href={href} aria-label={label}>
                {t("edit")}
            </Link>
        </Button>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />
            <Suspense>
                <DoneToast
                    messages={Object.fromEntries(
                        DONE.map((d) => [d, t(`done.${d}`)]),
                    )}
                />
            </Suspense>

            <DataTableCard
                headingId="finance-funds"
                title={t("funds.title")}
                count={fundList.length}
                tools={
                    manageFunds &&
                    addButton(
                        "/admin/finance/settings/funds/new",
                        t("funds.add"),
                    )
                }
                empty={
                    fundList.length === 0 ? (
                        <EmptyState
                            icon={Landmark}
                            headingLevel="h3"
                            title={t("funds.empty")}
                        />
                    ) : undefined
                }
                cards={
                    <RowCards>
                        {fundList.map((f) => (
                            <RowCard
                                key={f.id}
                                className="sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div
                                    className="flex min-w-0 flex-col gap-1"
                                    data-fund={f.id}
                                >
                                    <p className="text-ink flex flex-wrap items-center gap-2 font-semibold">
                                        {name(f)}
                                        {status(f.archived_at)}
                                        {f.receives_offerings && (
                                            <Tag>{t("funds.offeringFund")}</Tag>
                                        )}
                                    </p>
                                    <p className="text-muted-foreground text-sm">
                                        <span lang="en">
                                            {f.name_en ?? "—"}
                                        </span>
                                        {" · "}
                                        <span lang="vi">
                                            {f.name_vi ?? "—"}
                                        </span>
                                    </p>
                                </div>
                                {manageFunds && (
                                    <div className="flex flex-wrap items-start gap-2">
                                        {editLink(
                                            `/admin/finance/settings/funds/${f.id}`,
                                            t("editLabel", { name: name(f) }),
                                        )}
                                        <ArchiveButton
                                            kind="fund"
                                            id={f.id}
                                            name={name(f)}
                                            archived={!!f.archived_at}
                                        />
                                    </div>
                                )}
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />

            <DataTableCard
                headingId="finance-accounts"
                title={t("accounts.title")}
                count={accountList.length}
                tools={
                    manageFunds &&
                    addButton(
                        "/admin/finance/settings/accounts/new",
                        t("accounts.add"),
                    )
                }
                empty={
                    accountList.length === 0 ? (
                        <EmptyState
                            icon={Wallet}
                            headingLevel="h3"
                            title={t("accounts.empty")}
                        />
                    ) : undefined
                }
                cards={
                    <RowCards>
                        {accountList.map((a) => (
                            <RowCard
                                key={a.id}
                                className="sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div
                                    className="flex min-w-0 flex-col gap-1"
                                    data-account={a.id}
                                >
                                    <p className="text-ink flex flex-wrap items-center gap-2 font-semibold">
                                        {a.name}
                                        {status(a.archived_at)}
                                    </p>
                                    <p className="text-muted-foreground text-sm">
                                        {a.kind === "bank"
                                            ? t("accounts.bankDetails", {
                                                  bank: a.bank_name ?? "",
                                                  last4: a.account_last4 ?? "",
                                              })
                                            : t("accounts.cash")}
                                    </p>
                                </div>
                                {manageFunds && (
                                    <div className="flex flex-wrap items-start gap-2">
                                        {editLink(
                                            `/admin/finance/settings/accounts/${a.id}`,
                                            t("editLabel", { name: a.name }),
                                        )}
                                        <ArchiveButton
                                            kind="account"
                                            id={a.id}
                                            name={a.name}
                                            archived={!!a.archived_at}
                                        />
                                    </div>
                                )}
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />

            <DataTableCard
                headingId="finance-categories"
                title={t("categories.title")}
                count={categoryList.length}
                tools={
                    manageCategories &&
                    addButton(
                        "/admin/finance/settings/categories/new",
                        t("categories.add"),
                    )
                }
                empty={
                    categoryList.length === 0 ? (
                        <EmptyState
                            icon={Tags}
                            headingLevel="h3"
                            title={t("categories.empty")}
                        />
                    ) : undefined
                }
                cards={
                    <RowCards>
                        {categoryList.map((c) => (
                            <RowCard
                                key={c.id}
                                className="sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div
                                    className="flex min-w-0 flex-col gap-1"
                                    data-category={c.id}
                                >
                                    <p className="text-ink flex flex-wrap items-center gap-2 font-semibold">
                                        {name(c)}
                                        <Tag>
                                            {t(
                                                `categories.${c.direction as "income" | "expense"}`,
                                            )}
                                        </Tag>
                                        {status(c.archived_at)}
                                    </p>
                                </div>
                                {manageCategories && (
                                    <div className="flex flex-wrap items-start gap-2">
                                        {editLink(
                                            `/admin/finance/settings/categories/${c.id}`,
                                            t("editLabel", { name: name(c) }),
                                        )}
                                        <ArchiveButton
                                            kind="category"
                                            id={c.id}
                                            name={name(c)}
                                            archived={!!c.archived_at}
                                        />
                                    </div>
                                )}
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />

            {record && (
                <DataTableCard
                    headingId="finance-openings"
                    title={t("opening.title")}
                    count={openings.data?.length ?? 0}
                    tools={
                        fundList.some((f) => !f.archived_at) &&
                        accountList.some((a) => !a.archived_at) &&
                        addButton(
                            "/admin/finance/settings/opening/new",
                            t("opening.add"),
                        )
                    }
                    empty={
                        (openings.data ?? []).length === 0 ? (
                            <EmptyState
                                icon={Wallet}
                                headingLevel="h3"
                                title={t("opening.empty")}
                                body={t("opening.intro")}
                            />
                        ) : undefined
                    }
                    cards={
                        <RowCards>
                            {(openings.data ?? []).map((o) => (
                                <RowCard key={o.id}>
                                    <p className="text-ink font-semibold">
                                        {fundById.get(o.fund_id)} ·{" "}
                                        {accountById.get(o.account_id)}
                                    </p>
                                    <p className="text-muted-foreground tabular text-sm">
                                        {t("opening.line", {
                                            date: new Intl.DateTimeFormat(
                                                locale === "vi"
                                                    ? "vi-VN"
                                                    : "en-GB",
                                                {
                                                    dateStyle: "medium",
                                                    timeZone: "UTC",
                                                },
                                            ).format(
                                                new Date(
                                                    `${o.occurred_on}T00:00:00Z`,
                                                ),
                                            ),
                                            amount: formatVnd(o.amount, locale),
                                        })}
                                    </p>
                                </RowCard>
                            ))}
                        </RowCards>
                    }
                />
            )}

            {manageFunds && (
                <section
                    aria-labelledby="finance-treasury"
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4 md:px-6"
                >
                    <h2
                        id="finance-treasury"
                        className="font-heading text-heading text-xl font-semibold"
                    >
                        {t("treasury.title")}
                    </h2>
                    <p className="text-muted-foreground text-sm">
                        {t("treasury.intro")}
                    </p>
                    <TreasuryGroupForm
                        groups={ministries}
                        current={settings.data?.treasury_group_id ?? null}
                    />
                </section>
            )}
        </div>
    );
}
