import type { CSSProperties } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { interFonts } from "@/lib/fonts/og-fonts";
import { createClient } from "@/lib/supabase/server";
import { adminColors, brandColors, orgColors } from "@/styles/brand-colors";
import {
    chartRows,
    loadLeaderTeam,
    staffPerRow,
    type ChartBox,
} from "../chart";

const WIDTH = 1754;
const PAD = 48;
const GAP = 20;
const ADMIN_W = 220;
const CARD_PAD = 20;
const BORDER = 2;
const HEADING_H = 34;
/**
 * The renderer needs the image height before it lays the text out: every box has the same
 * height, with room for a title on two lines.
 */
const BOX_H = 80;
const BOX_MAX_W = 340;

const column: CSSProperties = { display: "flex", flexDirection: "column" };
const card: CSSProperties = {
    ...column,
    gap: GAP,
    padding: CARD_PAD,
    borderRadius: 16,
    border: `${BORDER}px solid ${adminColors.line}`,
};

const rowsHeight = (rows: number) => rows * BOX_H + (rows - 1) * GAP;

/** Rows of boxes of one width, each row centred in `width`. */
function boxRows(rows: ChartBox[][], width: number) {
    const most = Math.max(...rows.map((r) => r.length));
    const boxW = Math.min(
        BOX_MAX_W,
        Math.floor((width - (most - 1) * GAP) / most),
    );
    return rows.map((row) => (
        <div
            key={row[0].id}
            style={{ display: "flex", justifyContent: "center", gap: GAP }}
        >
            {row.map((b) => (
                <div
                    key={b.id}
                    style={{
                        display: "flex",
                        width: boxW,
                        height: BOX_H,
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "0 12px",
                        borderRadius: 12,
                        background: orgColors[b.color],
                        color: brandColors.onDark,
                        fontSize: 22,
                        fontWeight: 700,
                        textAlign: "center",
                    }}
                >
                    {b.title}
                </div>
            ))}
        </div>
    ));
}

const heading = (text: string, fontSize = 26) => (
    <div
        style={{
            display: "flex",
            height: HEADING_H,
            alignItems: "center",
            justifyContent: "center",
            fontSize,
            fontWeight: 700,
            color: brandColors.navy,
        }}
    >
        {text}
    </div>
);

/** The org chart as a PNG to save or send (members.view): positions only. Never cached. */
export async function GET() {
    const check = await checkPermission("members.view");
    if (!check.ok) return deniedResponse(check.status);
    const { chart } = await loadLeaderTeam(
        await createClient(),
        await getLocale(),
    );
    const t = await getTranslations("OrgChart");

    const head = chartRows(chart.headUnit);
    const core = chartRows(chart.core);
    const perRow = staffPerRow(chart);
    const staff = (
        [
            [t("departments"), chart.departments],
            [t("cellGroups"), chart.cellGroups],
        ] as const
    )
        .filter(([, boxes]) => boxes.length > 0)
        .map(([name, others]) => ({
            name,
            rows: chartRows({ others }, perRow),
        }));

    const inner = WIDTH - 2 * PAD - ADMIN_W - GAP;
    const content = inner - 2 * (CARD_PAD + BORDER);
    const staffW = (content - (staff.length - 1) * GAP) / (staff.length || 1);
    const frame = 2 * (CARD_PAD + BORDER) + HEADING_H + GAP;
    const staffRows = Math.max(0, ...staff.map((g) => g.rows.length));
    const blocks = [
        head.length && frame + rowsHeight(head.length),
        core.length && frame + rowsHeight(core.length),
        staff.length &&
            frame + 2 * CARD_PAD + HEADING_H + GAP + rowsHeight(staffRows),
        120,
    ].filter((h) => h > 0);
    const height =
        2 * PAD +
        50 +
        GAP +
        blocks.reduce((sum, h) => sum + h, 0) +
        (blocks.length - 1) * GAP;

    const level = (name: string, background: string, rows: ChartBox[][]) => (
        <div style={{ ...card, background }}>
            {heading(name)}
            {boxRows(rows, content)}
        </div>
    );

    const image = new ImageResponse(
        <div
            style={{
                ...column,
                width: "100%",
                height: "100%",
                gap: GAP,
                padding: PAD,
                background: brandColors.onDark,
                color: adminColors.ink,
                fontFamily: "Inter",
            }}
        >
            <div
                style={{
                    display: "flex",
                    height: 50,
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 36,
                    fontWeight: 700,
                    color: brandColors.navy,
                }}
            >
                {`${t("church")} · ${t("title")}`}
            </div>
            <div style={{ display: "flex", gap: GAP }}>
                <div style={{ ...column, width: inner, gap: GAP }}>
                    {head.length > 0 &&
                        level(t("headUnit"), brandColors.onDark, head)}
                    {core.length > 0 &&
                        level(t("coreTeam"), adminColors.surfaceMuted, core)}
                    {staff.length > 0 && (
                        <div style={card}>
                            {heading(t("staffTeam"))}
                            <div style={{ display: "flex", gap: GAP }}>
                                {staff.map((g) => (
                                    <div
                                        key={g.name}
                                        style={{
                                            ...column,
                                            width: staffW,
                                            gap: GAP,
                                            padding: CARD_PAD,
                                            borderRadius: 12,
                                            background:
                                                adminColors.surfaceMuted,
                                        }}
                                    >
                                        {heading(g.name, 22)}
                                        {boxRows(g.rows, staffW - 2 * CARD_PAD)}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    <div
                        style={{
                            display: "flex",
                            height: 120,
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: 16,
                            background: orgColors.sky,
                            color: brandColors.onDark,
                            fontSize: 28,
                            fontWeight: 700,
                        }}
                    >
                        {t("assembly")}
                    </div>
                </div>
                <div
                    style={{
                        display: "flex",
                        width: ADMIN_W,
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 16,
                        borderRadius: 16,
                        background: orgColors.alert,
                        color: brandColors.onDark,
                        fontSize: 24,
                        fontWeight: 700,
                        textAlign: "center",
                    }}
                >
                    {t("systemAdmin")}
                </div>
            </div>
        </div>,
        { width: WIDTH, height, fonts: await interFonts() },
    );

    return new Response(await image.arrayBuffer(), {
        headers: {
            "Content-Type": "image/png",
            "Content-Disposition": 'attachment; filename="org-chart.png"',
            "Cache-Control": "private, no-store",
        },
    });
}
