import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { routing } from "@/i18n/routing";
import { brandColors } from "@/styles/brand-colors";

// Link preview for every public page (Facebook, Zalo...), one per language, made at build
// time (002 plan D11, spike S3). Pages below this segment inherit it.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Vision English Church";

export function generateStaticParams() {
    return routing.locales.map((locale) => ({ locale }));
}

// Inter (as on the site), Latin plus the Vietnamese subset so every diacritic renders.
// woff, because the image renderer does not read woff2.
async function interFonts() {
    const dir = join(process.cwd(), "node_modules/@fontsource/inter/files");
    const load = (file: string) => readFile(join(dir, file));
    const [latin400, vi400, latin700, vi700] = await Promise.all([
        load("inter-latin-400-normal.woff"),
        load("inter-vietnamese-400-normal.woff"),
        load("inter-latin-700-normal.woff"),
        load("inter-vietnamese-700-normal.woff"),
    ]);
    return [
        { name: "Inter", data: latin400, weight: 400 as const },
        { name: "Inter", data: vi400, weight: 400 as const },
        { name: "Inter", data: latin700, weight: 700 as const },
        { name: "Inter", data: vi700, weight: 700 as const },
    ];
}

export default async function OpenGraphImage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale: requested } = await params;
    const locale = hasLocale(routing.locales, requested)
        ? requested
        : routing.defaultLocale;
    return new Response(await renderPng(locale), {
        headers: { "Content-Type": contentType },
    });
}

// Rendered once per language and kept (Cache Components), so the route never redraws it.
async function renderPng(locale: string): Promise<Uint8Array<ArrayBuffer>> {
    "use cache";
    const t = await getTranslations({ locale, namespace: "Public" });

    // The logo mark (src/components/brand/Logo.tsx), drawn with absolutely placed circles.
    const scale = 2;
    const dot = (cx: number, cy: number, r: number, color: string) => (
        <div
            key={`${cx}-${cy}`}
            style={{
                position: "absolute",
                left: (cx - r) * scale,
                top: (cy - r) * scale,
                width: 2 * r * scale,
                height: 2 * r * scale,
                borderRadius: "50%",
                background: color,
            }}
        />
    );
    const white = brandColors.onDark;

    const image = new ImageResponse(
        <div
            style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                gap: 56,
                padding: "0 72px",
                background: brandColors.navy,
                fontFamily: "Inter",
            }}
        >
            <div
                style={{
                    position: "relative",
                    display: "flex",
                    flexShrink: 0,
                    width: 120 * scale,
                    height: 120 * scale,
                }}
            >
                {dot(60, 52, 14, brandColors.gold)}
                {dot(60, 26, 9, white)}
                {dot(60, 8, 6, white)}
                {dot(34, 52, 9, white)}
                {dot(15, 52, 6, white)}
                {dot(86, 52, 9, white)}
                {dot(105, 52, 6, white)}
                {dot(60, 78, 9, white)}
                {dot(60, 97, 6, white)}
                {dot(60, 113, 4.5, white)}
            </div>
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 28,
                    // What is left of the 1200px width after padding, mark and gap.
                    width: 1200 - 2 * 72 - 120 * scale - 56,
                }}
            >
                <div
                    style={{
                        fontSize: 64,
                        fontWeight: 700,
                        lineHeight: 1.1,
                        color: white,
                    }}
                >
                    {t("churchName")}
                </div>
                <div
                    style={{
                        width: 96,
                        height: 6,
                        borderRadius: 3,
                        background: brandColors.gold,
                    }}
                />
                <div
                    style={{
                        fontSize: 30,
                        fontWeight: 400,
                        lineHeight: 1.4,
                        color: white,
                    }}
                >
                    {t("vision")}
                </div>
            </div>
        </div>,
        { ...size, fonts: await interFonts() },
    );
    return new Uint8Array(await image.arrayBuffer());
}
