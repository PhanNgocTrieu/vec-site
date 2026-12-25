import type { CSSProperties } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { z } from "zod";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { interFonts } from "@/lib/fonts/og-fonts";
import { createClient } from "@/lib/supabase/server";
import { adminColors, brandColors } from "@/styles/brand-colors";
import { loadProgramSheet } from "../../sheet";
import { timeSlots } from "../../slots";

// A4 landscape at 150 dpi (1754 × 1240); a long program makes the image taller.
const WIDTH = 1754;
const MIN_HEIGHT = 1240;
const PAD = 72;
const INNER = WIDTH - 2 * PAD;
const LABEL_W = 300;
const GAP = 28;
// Running order columns: time, item, details, PIC, note (details takes what is left).
const SLOT_W = 190;
const ITEM_W = 320;
const PIC_W = 230;
const NOTE_W = 250;
const DETAILS_W = INNER - SLOT_W - ITEM_W - PIC_W - NOTE_W - 4 * GAP;

/**
 * Lines a text takes in a box (a generous estimate: the renderer needs the image height
 * before it lays the text out, and a cut-off sheet is worse than some space at the bottom).
 */
function lines(text: string, width: number, size: number): number {
    const perLine = Math.max(1, Math.floor(width / (size * 0.6)));
    return text
        .split("\n")
        .reduce((n, p) => n + Math.max(1, Math.ceil(p.length / perLine)), 0);
}

const col = (width: number, style: CSSProperties = {}): CSSProperties => ({
    display: "flex",
    flexDirection: "column",
    width,
    flexShrink: 0,
    ...style,
});

/**
 * The program sheet as a PNG image to save or send (plans.view), in landscape: the same
 * content as the "View program" popup. Never cached.
 */
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const check = await checkPermission("plans.view");
    if (!check.ok) return deniedResponse(check.status);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
        return new Response(null, { status: 404 });
    const locale = await getLocale();
    const sheet = await loadProgramSheet(await createClient(), id, locale);
    if (!sheet) return new Response(null, { status: 404 });
    const t = await getTranslations("Plans");
    const brand = await getTranslations("Brand");

    const info: [string, string][] = [
        [t("sheet.when"), sheet.when],
        [t("sheet.pic"), sheet.pic || "-"],
        [t("sheet.address"), sheet.address || "-"],
        [t("sheet.goal"), sheet.goal || "-"],
    ];
    const contact = sheet.contact
        ? [sheet.contact.name, sheet.contact.phone, sheet.contact.email]
              .filter(Boolean)
              .join(" · ")
        : t("sheet.noContact");

    // Height, from the same sizes as the layout below.
    const headerH = 44 + 30 + 12 + lines(sheet.title, INNER, 50) * 60 + 44;
    const infoH = info.reduce(
        (h, [, v]) => h + lines(v, INNER - LABEL_W, 24) * 35 + 12,
        0,
    );
    const named = sheet.frames.length > 1;
    const itemsH = sheet.frames.length
        ? sheet.frames.reduce(
              (total, frame) =>
                  total +
                  (named ? lines(frame.title, INNER, 26) * 38 + 16 : 0) +
                  46 +
                  frame.items.reduce(
                      (h, item) =>
                          h +
                          30 +
                          Math.max(
                              33,
                              lines(item.title || "-", ITEM_W, 24) * 33,
                              lines(item.details || "-", DETAILS_W, 22) * 32,
                              lines(item.pic || "-", PIC_W, 22) * 32,
                              lines(item.note || "-", NOTE_W, 22) * 32,
                          ),
                      0,
                  ),
              0,
          )
        : 40;
    const contactH = 40 + 34 + lines(contact, INNER - 48, 24) * 35;
    const height = Math.min(
        12000,
        Math.max(
            MIN_HEIGHT,
            Math.ceil(
                headerH + 36 + infoH + 36 + 50 + itemsH + 36 + contactH + PAD,
            ),
        ),
    );

    const text = (size: number, style: CSSProperties = {}): CSSProperties => ({
        display: "flex",
        fontSize: size,
        lineHeight: 1.45,
        whiteSpace: "pre-wrap",
        ...style,
    });
    const heads: [string, number][] = [
        [t("frame.fields.slot"), SLOT_W],
        [t("frame.fields.title"), ITEM_W],
        [t("frame.fields.details"), DETAILS_W],
        [t("frame.fields.picId"), PIC_W],
        [t("frame.fields.note"), NOTE_W],
    ];

    const image = new ImageResponse(
        <div
            style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                background: "#ffffff",
                color: adminColors.ink,
                fontFamily: "Inter",
            }}
        >
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                    padding: `44px ${PAD}px`,
                    background: brandColors.navy,
                    borderBottom: `8px solid ${brandColors.gold}`,
                    color: brandColors.onDark,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        fontSize: 22,
                        fontWeight: 700,
                        letterSpacing: 2,
                        textTransform: "uppercase",
                        color: brandColors.gold,
                    }}
                >
                    {`${brand("name")} · ${t("sheet.name")}`}
                </div>
                <div
                    style={{
                        display: "flex",
                        fontSize: 50,
                        fontWeight: 700,
                        lineHeight: 1.2,
                    }}
                >
                    {sheet.title}
                </div>
            </div>

            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 36,
                    padding: `36px ${PAD}px ${PAD}px`,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                    }}
                >
                    {info.map(([label, value]) => (
                        <div key={label} style={{ display: "flex" }}>
                            <div
                                style={col(LABEL_W, {
                                    fontSize: 24,
                                    fontWeight: 700,
                                    color: adminColors.inkMuted,
                                })}
                            >
                                {label}
                            </div>
                            <div style={text(24, { width: INNER - LABEL_W })}>
                                {value}
                            </div>
                        </div>
                    ))}
                </div>

                <div style={{ display: "flex", flexDirection: "column" }}>
                    <div
                        style={{
                            display: "flex",
                            fontSize: 30,
                            fontWeight: 700,
                            color: brandColors.navy,
                            paddingBottom: 14,
                            borderBottom: `2px solid ${adminColors.line}`,
                        }}
                    >
                        {t("sheet.frame")}
                    </div>
                    {sheet.frames.length === 0 && (
                        <div
                            style={text(22, {
                                paddingTop: 16,
                                color: adminColors.inkMuted,
                            })}
                        >
                            {t("sheet.noItems")}
                        </div>
                    )}
                    {sheet.frames.map((frame) => (
                        <div
                            key={frame.id}
                            style={{ display: "flex", flexDirection: "column" }}
                        >
                            {named && (
                                <div
                                    style={text(26, {
                                        paddingTop: 16,
                                        fontWeight: 700,
                                        color: brandColors.navy,
                                    })}
                                >
                                    {frame.title}
                                </div>
                            )}
                            <div
                                style={{
                                    display: "flex",
                                    gap: GAP,
                                    padding: "12px 0",
                                    background: adminColors.surfaceMuted,
                                    borderBottom: `1px solid ${adminColors.line}`,
                                }}
                            >
                                {heads.map(([label, width]) => (
                                    <div
                                        key={label}
                                        style={col(width, {
                                            fontSize: 18,
                                            fontWeight: 700,
                                            letterSpacing: 1,
                                            textTransform: "uppercase",
                                            color: adminColors.inkMuted,
                                        })}
                                    >
                                        {label}
                                    </div>
                                ))}
                            </div>
                            {timeSlots(frame.items).map((rows) => (
                                <div
                                    key={rows[0].id}
                                    style={{
                                        display: "flex",
                                        gap: GAP,
                                        borderBottom: `1px solid ${adminColors.line}`,
                                    }}
                                >
                                    <div
                                        style={col(SLOT_W, {
                                            paddingTop: 15,
                                            fontSize: 24,
                                            fontWeight: 700,
                                            lineHeight: 1.35,
                                            color: brandColors.navy,
                                        })}
                                    >
                                        {rows[0].time}
                                    </div>
                                    <div style={col(INNER - SLOT_W - GAP, {})}>
                                        {rows.map((item, i) => (
                                            <div
                                                key={item.id}
                                                style={{
                                                    display: "flex",
                                                    gap: GAP,
                                                    padding: "15px 0",
                                                    borderTop: i
                                                        ? `1px solid ${adminColors.line}`
                                                        : "none",
                                                }}
                                            >
                                                <div
                                                    style={col(ITEM_W, {
                                                        fontSize: 24,
                                                        fontWeight: 700,
                                                        lineHeight: 1.35,
                                                        color: brandColors.navy,
                                                    })}
                                                >
                                                    {item.title || "-"}
                                                </div>
                                                <div
                                                    style={text(22, {
                                                        width: DETAILS_W,
                                                    })}
                                                >
                                                    {item.details || "-"}
                                                </div>
                                                <div
                                                    style={text(22, {
                                                        width: PIC_W,
                                                        fontWeight: 700,
                                                    })}
                                                >
                                                    {item.pic || "-"}
                                                </div>
                                                <div
                                                    style={text(22, {
                                                        width: NOTE_W,
                                                        color: adminColors.inkMuted,
                                                    })}
                                                >
                                                    {item.note || "-"}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>

                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        padding: 24,
                        borderRadius: 12,
                        background: adminColors.surfaceMuted,
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            fontSize: 22,
                            fontWeight: 700,
                            color: brandColors.navy,
                        }}
                    >
                        {t("sheet.contact")}
                    </div>
                    <div style={text(24)}>{contact}</div>
                </div>
            </div>
        </div>,
        { width: WIDTH, height, fonts: await interFonts() },
    );

    const name = encodeURIComponent(sheet.title.slice(0, 80));
    return new Response(await image.arrayBuffer(), {
        headers: {
            "Content-Type": "image/png",
            "Content-Disposition": `attachment; filename="program.png"; filename*=UTF-8''${name}.png`,
            "Cache-Control": "private, no-store",
        },
    });
}
