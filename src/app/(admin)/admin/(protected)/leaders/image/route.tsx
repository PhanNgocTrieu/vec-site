import type { CSSProperties } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { interFonts } from "@/lib/fonts/og-fonts";
import { createClient } from "@/lib/supabase/server";
import { adminColors, brandColors, orgColors } from "@/styles/brand-colors";
import {
    chartRows,
    loadOrgChart,
    type ChartBox,
    type UnitPerson,
} from "../chart";

const WIDTH = 1754;
const PAD = 48;
const GAP = 20;
const ADMIN_W = 220;
const CARD_PAD = 20;
const BORDER = 2;
const HEADING_H = 34;
const ASSEMBLY_H = 120;
/**
 * The renderer needs the image height before it lays the text out, so every height is
 * worked out here: the heading of a box has room for two lines of title, and a name takes
 * the lines its length needs.
 */
const BOX_HEAD_H = 72;
const BOX_MAX_W = 340;
const BOX_PAD = 12;
const NAME = { size: 20, line: 28, char: 11.5 };
const TITLE = { size: 16, line: 22, char: 9 };

const column: CSSProperties = { display: "flex", flexDirection: "column" };
const card: CSSProperties = {
    ...column,
    gap: GAP,
    padding: CARD_PAD,
    borderRadius: 16,
    border: `${BORDER}px solid ${adminColors.line}`,
};

const label = (p: UnitPerson, leader: string) =>
    p.leader ? `${p.name} (${leader})` : p.name;
const lines = (text: string, width: number, char: number) =>
    Math.max(1, Math.ceil((text.length * char) / width));

/** Rows of boxes of one width, each row centred in `width`, and how high they are. */
function boxRows(rows: ChartBox[][], width: number, leader: string) {
    const most = Math.max(1, ...rows.map((r) => r.length));
    const boxW = Math.min(
        BOX_MAX_W,
        Math.floor((width - (most - 1) * GAP) / most),
    );
    const textW = boxW - 2 * BOX_PAD - 2 * BORDER;
    const nameH = (p: UnitPerson) =>
        lines(label(p, leader), textW, NAME.char) * NAME.line;
    const titleH = (p: UnitPerson) =>
        p.title ? lines(p.title, textW, TITLE.char) * TITLE.line : 0;
    const heights = rows.map(
        (row) =>
            BOX_HEAD_H +
            2 * BOX_PAD +
            2 * BORDER +
            Math.max(
                NAME.line,
                ...row.map((b) =>
                    b.people.reduce((sum, p) => sum + nameH(p) + titleH(p), 0),
                ),
            ),
    );
    const text = (content: string, height: number, style: CSSProperties) => (
        <div
            style={{
                display: "flex",
                height,
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                ...style,
            }}
        >
            {content}
        </div>
    );
    const view = rows.map((row, i) => (
        <div
            key={row[0].id}
            style={{ display: "flex", justifyContent: "center", gap: GAP }}
        >
            {row.map((b) => (
                <div
                    key={b.id}
                    style={{
                        ...column,
                        width: boxW,
                        height: heights[i],
                        borderRadius: 12,
                        overflow: "hidden",
                        border: `${BORDER}px solid ${orgColors[b.color]}`,
                        background: brandColors.onDark,
                    }}
                >
                    {text(b.title, BOX_HEAD_H, {
                        padding: `0 ${BOX_PAD}px`,
                        background: orgColors[b.color],
                        color: brandColors.onDark,
                        fontSize: 22,
                        fontWeight: 700,
                    })}
                    <div style={{ ...column, padding: BOX_PAD }}>
                        {b.people.map((p) => (
                            <div key={p.id} style={column}>
                                {text(label(p, leader), nameH(p), {
                                    fontSize: NAME.size,
                                    lineHeight: `${NAME.line}px`,
                                    fontWeight: p.leader ? 700 : 400,
                                })}
                                {p.title &&
                                    text(p.title, titleH(p), {
                                        fontSize: TITLE.size,
                                        lineHeight: `${TITLE.line}px`,
                                        color: adminColors.inkMuted,
                                    })}
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    ));
    return {
        view,
        height:
            heights.reduce((sum, h) => sum + h, 0) +
            Math.max(0, rows.length - 1) * GAP,
    };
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

/** The org chart as a PNG to save or send (members.view), with the
 * names in their boxes. Never cached. */
export async function GET() {
    const check = await checkPermission("members.view");
    if (!check.ok) return deniedResponse(check.status);
    const chart = await loadOrgChart(await createClient(), await getLocale());
    const t = await getTranslations("OrgChart");

    const inner = WIDTH - 2 * PAD - ADMIN_W - GAP;
    const content = inner - 2 * (CARD_PAD + BORDER);
    const frame = 2 * (CARD_PAD + BORDER) + HEADING_H + GAP;
    // Every block shows, also with nobody in it.
    const blocks = [
        {
            name: t("headUnit"),
            background: brandColors.onDark,
            rows: chartRows(chart.headUnit),
        },
        {
            name: t("coreTeam"),
            background: adminColors.surfaceMuted,
            rows: chartRows(chart.core),
        },
        {
            name: t("staffTeam"),
            background: brandColors.onDark,
            rows: chartRows<ChartBox>({ others: chart.ministries }),
        },
    ].map(({ rows, ...block }) => ({
        ...block,
        boxes: boxRows(rows, content, t("leader")),
    }));
    const height =
        2 * PAD +
        50 +
        GAP +
        blocks.reduce((sum, b) => sum + frame + b.boxes.height + GAP, 0) +
        ASSEMBLY_H;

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
                    {blocks.map((b) => (
                        <div
                            key={b.name}
                            style={{ ...card, background: b.background }}
                        >
                            {heading(b.name)}
                            {b.boxes.view}
                        </div>
                    ))}
                    <div
                        style={{
                            display: "flex",
                            height: ASSEMBLY_H,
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
