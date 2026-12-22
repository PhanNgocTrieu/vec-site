import { getLocale, getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { z } from "zod";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { interFonts } from "@/lib/fonts/og-fonts";
import { createClient } from "@/lib/supabase/server";
import { adminColors, brandColors } from "@/styles/brand-colors";
import { loadProgramSheet } from "../../sheet";

const WIDTH = 1200;
const PAD = 64;
const INNER = WIDTH - 2 * PAD;
const LABEL_W = 290;
const SLOT_W = 210;
const PIC_W = 230;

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

/**
 * The program sheet as a PNG image to save or send (plans.view): the same content as the
 * "View program" popup. Never cached.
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
    const meta = (item: (typeof sheet.items)[number]) =>
        item.note ? `${t("frame.fields.note")}: ${item.note}` : "";

    // Height, from the same sizes as the layout below.
    const itemW = INNER - SLOT_W - PIC_W - 48;
    const headerH = 48 + 30 + 12 + lines(sheet.title, INNER, 46) * 56 + 48;
    const infoH = info.reduce(
        (h, [, v]) => h + lines(v, INNER - LABEL_W, 24) * 35 + 14,
        0,
    );
    const itemsH = sheet.items.length
        ? sheet.items.reduce((h, item) => {
              const m = meta(item);
              const text =
                  lines(item.title, itemW, 26) * 36 +
                  (item.details ? lines(item.details, itemW, 22) * 32 + 6 : 0) +
                  (m ? lines(m, itemW, 20) * 29 + 6 : 0);
              return (
                  h +
                  32 +
                  Math.max(
                      text,
                      item.day ? 66 : 33,
                      lines(item.pic || "-", PIC_W, 22) * 32,
                  )
              );
          }, 0)
        : 40;
    const contactH = 40 + 34 + lines(contact, INNER - 48, 24) * 35;
    const height = Math.min(
        12000,
        Math.ceil(
            headerH + 40 + infoH + 40 + 50 + 44 + itemsH + 40 + contactH + PAD,
        ),
    );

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
                    padding: `48px ${PAD}px`,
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
                        fontSize: 46,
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
                    gap: 40,
                    padding: `40px ${PAD}px ${PAD}px`,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 14,
                    }}
                >
                    {info.map(([label, value]) => (
                        <div
                            key={label}
                            style={{
                                display: "flex",
                                fontSize: 24,
                                lineHeight: 1.45,
                            }}
                        >
                            <div
                                style={{
                                    display: "flex",
                                    width: LABEL_W,
                                    flexShrink: 0,
                                    fontWeight: 700,
                                    color: adminColors.inkMuted,
                                }}
                            >
                                {label}
                            </div>
                            <div
                                style={{
                                    display: "flex",
                                    width: INNER - LABEL_W,
                                    whiteSpace: "pre-wrap",
                                }}
                            >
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
                    {sheet.items.length > 0 && (
                        <div
                            style={{
                                display: "flex",
                                gap: 24,
                                padding: "12px 0",
                                fontSize: 18,
                                fontWeight: 700,
                                letterSpacing: 1,
                                textTransform: "uppercase",
                                color: adminColors.inkMuted,
                                borderBottom: `1px solid ${adminColors.line}`,
                            }}
                        >
                            <div style={{ display: "flex", width: SLOT_W }}>
                                {t("frame.fields.slot")}
                            </div>
                            <div style={{ display: "flex", width: itemW }}>
                                {t("frame.fields.title")}
                            </div>
                            <div style={{ display: "flex", width: PIC_W }}>
                                {t("frame.fields.picId")}
                            </div>
                        </div>
                    )}
                    {sheet.items.length === 0 && (
                        <div
                            style={{
                                display: "flex",
                                paddingTop: 16,
                                fontSize: 22,
                                color: adminColors.inkMuted,
                            }}
                        >
                            {t("sheet.noItems")}
                        </div>
                    )}
                    {sheet.items.map((item) => {
                        const m = meta(item);
                        return (
                            <div
                                key={item.id}
                                style={{
                                    display: "flex",
                                    gap: 24,
                                    padding: "16px 0",
                                    borderBottom: `1px solid ${adminColors.line}`,
                                }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        width: SLOT_W,
                                        flexShrink: 0,
                                        fontSize: 24,
                                        lineHeight: 1.35,
                                    }}
                                >
                                    {item.day && (
                                        <div
                                            style={{
                                                display: "flex",
                                                color: adminColors.inkMuted,
                                            }}
                                        >
                                            {item.day}
                                        </div>
                                    )}
                                    <div
                                        style={{
                                            display: "flex",
                                            fontWeight: 700,
                                            color: brandColors.navy,
                                        }}
                                    >
                                        {item.time}
                                    </div>
                                </div>
                                <div
                                    style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 6,
                                        width: itemW,
                                    }}
                                >
                                    <div
                                        style={{
                                            display: "flex",
                                            fontSize: 26,
                                            fontWeight: 700,
                                            lineHeight: 1.35,
                                            color: brandColors.navy,
                                        }}
                                    >
                                        {item.title}
                                    </div>
                                    {item.details && (
                                        <div
                                            style={{
                                                display: "flex",
                                                fontSize: 22,
                                                lineHeight: 1.45,
                                                whiteSpace: "pre-wrap",
                                            }}
                                        >
                                            {item.details}
                                        </div>
                                    )}
                                    {m && (
                                        <div
                                            style={{
                                                display: "flex",
                                                fontSize: 20,
                                                lineHeight: 1.45,
                                                color: adminColors.inkMuted,
                                                whiteSpace: "pre-wrap",
                                            }}
                                        >
                                            {m}
                                        </div>
                                    )}
                                </div>
                                <div
                                    style={{
                                        display: "flex",
                                        width: PIC_W,
                                        flexShrink: 0,
                                        fontSize: 22,
                                        fontWeight: 700,
                                        lineHeight: 1.45,
                                    }}
                                >
                                    {item.pic || "-"}
                                </div>
                            </div>
                        );
                    })}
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
                    <div
                        style={{
                            display: "flex",
                            fontSize: 24,
                            lineHeight: 1.45,
                        }}
                    >
                        {contact}
                    </div>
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
