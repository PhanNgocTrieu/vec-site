import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { ClipboardCheck, Contact, Settings, UsersRound } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { PersonCell } from "@/components/admin/PersonCell";
import { StatCard } from "@/components/admin/StatCard";
import { Button } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, Tag } from "@/components/ui/status-badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/permissions";
import type { Tone } from "@/lib/ui/status-tones";
import {
    StyleGuideFields,
    StyleGuideRowActions,
    StyleGuideTabs,
    StyleGuideToast,
} from "./StyleGuideInteractive";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("StyleGuide");
    return { title: t("title") };
}

const SWATCHES = [
    ["navy", "bg-navy"],
    ["gold", "bg-gold"],
    ["goldSoft", "bg-gold-soft"],
    ["canvas", "bg-canvas"],
    ["surface", "bg-surface"],
    ["surfaceMuted", "bg-surface-muted"],
    ["ink", "bg-ink"],
    ["inkMuted", "bg-ink-muted"],
] as const;

const TONES: Tone[] = ["success", "warning", "danger", "info", "neutral"];

// Sample people: fixed ids so their avatar colours stay the same between visits.
const SAMPLE = [
    { id: "sample-1", key: "short", tone: "success", status: "success" },
    { id: "sample-2", key: "long", tone: "warning", status: "warning" },
    { id: "sample-3", key: "short", tone: "neutral", status: "neutral" },
] as const;

function Section({
    id,
    title,
    children,
}: {
    id: string;
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section aria-labelledby={id} className="flex flex-col gap-4">
            <h2 id={id} className="text-heading text-xl font-semibold">
                {title}
            </h2>
            {children}
        </section>
    );
}

/**
 * Every shared component with its states (010 US6), so the owner can check the look
 * before it reaches the pages. Static sample data, no database; System admin only (D13).
 */
export default async function StyleGuidePage() {
    await requirePermission("users.manage");
    const t = await getTranslations("StyleGuide");
    const format = await getFormatter();
    const name = (key: "short" | "long") => t(`people.${key}`);

    return (
        <div className="flex flex-col gap-10">
            <PageHeader title={t("title")} description={t("description")} />

            <Section id="sg-colours" title={t("sections.colours")}>
                <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    {SWATCHES.map(([key, bg]) => (
                        <li
                            key={key}
                            className="border-line bg-surface shadow-card rounded-card flex flex-col overflow-hidden border"
                        >
                            <span
                                aria-hidden="true"
                                className={`${bg} border-line h-16 border-b`}
                            />
                            <span className="p-3 text-sm font-medium">
                                {t(`colours.${key}`)}
                            </span>
                        </li>
                    ))}
                </ul>
            </Section>

            <Section id="sg-type" title={t("sections.type")}>
                <div className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-6">
                    <p className="font-heading text-heading text-4xl leading-tight font-semibold">
                        {t("type.display")}
                    </p>
                    <p className="font-heading text-heading text-3xl font-semibold">
                        {t("type.h1")}
                    </p>
                    <p className="font-heading text-heading text-xl font-semibold">
                        {t("type.h2")}
                    </p>
                    <p className="text-ink font-semibold">{t("type.h3")}</p>
                    <p className="max-w-2xl">{t("type.body")}</p>
                    <p className="text-ink-muted text-sm">{t("type.small")}</p>
                    <p className="font-heading text-heading tabular text-4xl font-semibold">
                        {format.number(1248)}
                    </p>
                </div>
            </Section>

            <Section id="sg-buttons" title={t("sections.buttons")}>
                <div className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-6">
                    <div className="flex flex-wrap items-center gap-3">
                        <Button>{t("buttons.primary")}</Button>
                        <Button variant="outline">
                            {t("buttons.outline")}
                        </Button>
                        <Button variant="secondary">
                            {t("buttons.secondary")}
                        </Button>
                        <Button variant="ghost">{t("buttons.ghost")}</Button>
                        <Button variant="destructive">
                            {t("buttons.destructive")}
                        </Button>
                        <Button variant="link">{t("buttons.link")}</Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Button size="sm">{t("buttons.small")}</Button>
                        <Button size="lg">{t("buttons.large")}</Button>
                        <Button pending>{t("buttons.pending")}</Button>
                        <Button disabled>{t("buttons.disabled")}</Button>
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label={t("buttons.icon")}
                        >
                            <Settings aria-hidden />
                        </Button>
                    </div>
                </div>
            </Section>

            <Section id="sg-fields" title={t("sections.fields")}>
                <StyleGuideFields />
            </Section>

            <Section id="sg-badges" title={t("sections.badges")}>
                <div className="border-line bg-surface shadow-card rounded-card flex flex-wrap items-center gap-3 border p-6">
                    {TONES.map((tone) => (
                        <StatusBadge
                            key={tone}
                            tone={tone}
                            label={t(`badges.${tone}`)}
                        />
                    ))}
                    <Tag>{t("badges.tag")}</Tag>
                </div>
            </Section>

            <Section id="sg-people" title={t("sections.people")}>
                <div className="border-line bg-surface shadow-card rounded-card flex flex-wrap items-center gap-4 border p-6">
                    {(["sm", "md", "lg", "xl"] as const).map((size, i) => (
                        <InitialsAvatar
                            key={size}
                            id={`sample-${i + 1}`}
                            name={name("short")}
                            size={size}
                        />
                    ))}
                    <PersonCell
                        id="sample-2"
                        name={name("long")}
                        sub={t("people.sub")}
                    />
                </div>
            </Section>

            <Section id="sg-stats" title={t("sections.stats")}>
                <div className="grid gap-4 md:grid-cols-3">
                    <StatCard
                        icon={Contact}
                        label={t("stats.members")}
                        value={format.number(248)}
                        note={t("stats.membersNote")}
                        href="/admin/style-guide#sg-stats"
                    />
                    <StatCard
                        icon={UsersRound}
                        label={t("stats.groups")}
                        value={format.number(12)}
                        note={t("stats.groupsNote")}
                    />
                    <StatCard
                        icon={ClipboardCheck}
                        label={t("stats.pending")}
                        value={format.number(3)}
                        note={t("stats.pendingNote")}
                    />
                </div>
            </Section>

            <Section id="sg-table" title={t("sections.table")}>
                <DataTableCard
                    headingId="sg-table-title"
                    title={t("table.title")}
                    count={SAMPLE.length}
                    table={
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead scope="col">
                                        {t("table.colName")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {t("table.colGroup")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {t("table.colStatus")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        <span className="sr-only">
                                            {t("navigation.menu")}
                                        </span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {SAMPLE.map((p) => (
                                    <TableRow key={p.id}>
                                        <TableCell className="max-w-sm">
                                            <PersonCell
                                                id={p.id}
                                                name={name(p.key)}
                                                sub={t("people.sub")}
                                            />
                                        </TableCell>
                                        <TableCell>{t("people.sub")}</TableCell>
                                        <TableCell>
                                            <StatusBadge
                                                tone={p.tone}
                                                label={t(`badges.${p.status}`)}
                                            />
                                        </TableCell>
                                        <TableCell className="w-12 text-right">
                                            <StyleGuideRowActions
                                                label={t("table.rowActions", {
                                                    name: name(p.key),
                                                })}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    }
                    cards={
                        <RowCards>
                            {SAMPLE.map((p) => (
                                <RowCard key={p.id}>
                                    <div className="flex items-start justify-between gap-3">
                                        <PersonCell
                                            id={p.id}
                                            name={name(p.key)}
                                            sub={t("people.sub")}
                                        />
                                        <StatusBadge
                                            tone={p.tone}
                                            label={t(`badges.${p.status}`)}
                                        />
                                    </div>
                                </RowCard>
                            ))}
                        </RowCards>
                    }
                />
                <DataTableCard
                    title={t("table.title")}
                    count={0}
                    empty={
                        <EmptyState
                            headingLevel="h3"
                            title={t("table.empty")}
                            body={t("table.emptyBody")}
                            action={<Button>{t("table.add")}</Button>}
                        />
                    }
                />
            </Section>

            <Section id="sg-feedback" title={t("sections.feedback")}>
                <div className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-6">
                    <p className="bg-info-bg text-info-fg rounded-md px-4 py-3">
                        {t("feedback.inline")}
                    </p>
                    <div
                        role="status"
                        className="flex flex-col gap-2"
                        aria-label={t("feedback.loading")}
                    >
                        <Skeleton className="h-6 w-48" />
                        <Skeleton className="h-4 w-full max-w-xl" />
                        <Skeleton className="h-4 w-full max-w-md" />
                    </div>
                    <StyleGuideToast message={t("feedback.toast")} />
                </div>
            </Section>

            <Section id="sg-navigation" title={t("sections.navigation")}>
                <StyleGuideTabs />
            </Section>
        </div>
    );
}
