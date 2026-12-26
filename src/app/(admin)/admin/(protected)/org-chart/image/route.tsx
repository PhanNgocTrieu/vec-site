import type { CSSProperties } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { interFonts } from "@/lib/fonts/og-fonts";
import { createClient } from "@/lib/supabase/server";
import { adminColors, brandColors, orgColors } from "@/styles/brand-colors";
import { coreRow, loadOrgChart, type GroupBox } from "../data";

const WIDTH = 1754;
const PAD = 48;
const GAP = 20;
const ADMIN_W = 220;

/**
 * Height of one box with a name under its title, and of a row of them. The renderer needs
 * the image height before it lays the text out, so long names get room for two lines.
 */
const BOX_H = 96;

const column: CSSProperties = { display: "flex", flexDirection: "column" };
const card: CSSProperties = {
    ...column,
    gap: 12,
    padding: 20,
    borderRadius: 16,
    border: `2px solid ${adminColors.line}`,
};

function box(
    key: string,
    color: string,
    title: string,
    names: string[],
    width?: number,
) {
    return (
        <div
            key={key}
            style={{
                ...column,
                ...(width ? { width } : { flex: 1 }),
                height: BOX_H,
                alignItems: "center",
                justifyContent: "center",
                padding: "0 12px",
                borderRadius: 12,
                background: color,
                color: "#ffffff",
                fontSize: 22,
                textAlign: "center",
            }}
        >
            <div style={{ display: "flex", fontWeight: 700 }}>{title}</div>
            {names.length > 0 && (
                <div style={{ display: "flex", fontSize: 20 }}>
                    {`(${names.join(" & ")})`}
                </div>
            )}
        </div>
    );
}

const heading = (text: string) => (
    <div
        style={{
            display: "flex",
            fontSize: 26,
            fontWeight: 700,
            color: brandColors.navy,
        }}
    >
        {text}
    </div>
);

/** The org chart as a PNG to save or send (members.view). Never cached. */
export async function GET() {
    const check = await checkPermission("members.view");
    if (!check.ok) return deniedResponse(check.status);
    const chart = await loadOrgChart(await createClient(), await getLocale());
    const t = await getTranslations("OrgChart");

    const core = coreRow(chart);
    const inner = WIDTH - 2 * PAD - ADMIN_W - GAP;
    // Departments and cell groups side by side, two boxes in a row each.
    const half = (inner - 2 * 20 - GAP) / 2;
    const boxW = (half - 2 * 16 - GAP) / 2;
    const groups: [string, GroupBox[]][] = [
        [t("departments"), chart.departments],
        [t("cellGroups"), chart.cellGroups],
    ];
    const shown = groups.filter(([, list]) => list.length > 0);
    const groupRows = Math.max(
        0,
        ...shown.map(([, list]) => Math.ceil(list.length / 2)),
    );
    const levelH = 2 * 20 + 36 + 12 + BOX_H;
    const staffH = 2 * 20 + 36 + 12 + 2 * 16 + 32 + groupRows * (BOX_H + GAP);
    const body =
        (chart.headUnit.length ? levelH + GAP : 0) +
        (core.length ? levelH + GAP : 0) +
        (shown.length ? staffH + GAP : 0) +
        120;
    const height = 2 * PAD + 70 + body + 8;

    const level = (
        name: string,
        background: string,
        list: typeof chart.core,
    ) => (
        <div style={{ ...card, background }}>
            {heading(name)}
            <div style={{ display: "flex", gap: GAP }}>
                {list.map((b) =>
                    box(b.id, orgColors[b.color], b.title, [b.name]),
                )}
            </div>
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
                background: "#ffffff",
                color: adminColors.ink,
                fontFamily: "Inter",
            }}
        >
            <div
                style={{
                    display: "flex",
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
                    {chart.headUnit.length > 0 &&
                        level(t("headUnit"), "#ffffff", chart.headUnit)}
                    {core.length > 0 &&
                        level(t("coreTeam"), adminColors.surfaceMuted, core)}
                    {shown.length > 0 && (
                        <div style={card}>
                            {heading(t("staffTeam"))}
                            <div style={{ display: "flex", gap: GAP }}>
                                {shown.map(([name, list]) => (
                                    <div
                                        key={name}
                                        style={{
                                            ...column,
                                            width: half,
                                            gap: GAP,
                                            padding: 16,
                                            borderRadius: 12,
                                            background:
                                                adminColors.surfaceMuted,
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: "flex",
                                                justifyContent: "center",
                                                fontSize: 22,
                                                fontWeight: 700,
                                            }}
                                        >
                                            {name}
                                        </div>
                                        <div
                                            style={{
                                                display: "flex",
                                                flexWrap: "wrap",
                                                gap: GAP,
                                            }}
                                        >
                                            {list.map((g) =>
                                                box(
                                                    g.id,
                                                    orgColors[g.color],
                                                    g.name,
                                                    g.leaders.map(
                                                        (l) => l.name,
                                                    ),
                                                    boxW,
                                                ),
                                            )}
                                        </div>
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
                            color: "#ffffff",
                            fontSize: 28,
                            fontWeight: 700,
                        }}
                    >
                        {t("assembly")}
                    </div>
                </div>
                <div
                    style={{
                        ...column,
                        width: ADMIN_W,
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 16,
                        borderRadius: 16,
                        background: orgColors.alert,
                        color: "#ffffff",
                        fontSize: 24,
                        textAlign: "center",
                    }}
                >
                    <div style={{ display: "flex", fontWeight: 700 }}>
                        {t("systemAdmin")}
                    </div>
                    <div style={{ display: "flex", fontSize: 20 }}>
                        {`(${chart.admins.join(", ")})`}
                    </div>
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
