import { brandColors } from "@/styles/brand-colors";
import { FONT_SIZE, LINE_HEIGHT, type Box, type ChartLayout } from "./layout";

/**
 * The org chart as one SVG document (plan D22), shown in the page and served as the
 * phone image. Colours come from brandColors (a standalone image cannot read the CSS
 * tokens). Every text from the database is escaped. Each line carries the ids of the
 * boxes it joins (data-from, data-to) so tests can tell who a group reports to.
 */

export function escapeXml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

const { navy, gold, goldText, onDark } = brandColors;

const STYLE: Record<
    Box["kind"],
    { fill: string; fillOpacity?: number; stroke?: string; text: string }
> = {
    board: { fill: navy, fillOpacity: 0.04, stroke: navy, text: navy },
    section: { fill: navy, fillOpacity: 0.04, stroke: navy, text: navy },
    head: { fill: gold, stroke: gold, text: navy },
    person: { fill: navy, stroke: navy, text: onDark },
    group: { fill: onDark, stroke: navy, text: navy },
    assembly: { fill: gold, stroke: gold, text: navy },
};

const round = (n: number) => Math.round(n * 10) / 10;

function boxSvg(box: Box): string {
    const s = STYLE[box.kind];
    const container = box.kind === "board" || box.kind === "section";
    const rect = `<rect x="${round(box.x)}" y="${round(box.y)}" width="${round(box.w)}" height="${round(box.h)}" rx="${container ? 12 : 8}" fill="${s.fill}"${s.fillOpacity ? ` fill-opacity="${s.fillOpacity}"` : ""} stroke="${s.stroke}"${container ? ' stroke-opacity="0.3"' : ""}/>`;
    // Containers: title at the top left. Boxes: lines centred vertically and horizontally.
    const x = container ? box.x + 14 : box.x + box.w / 2;
    const anchor = container ? "start" : "middle";
    const firstY = container
        ? box.y + 20
        : box.y +
          box.h / 2 -
          ((box.lines.length - 1) * LINE_HEIGHT) / 2 +
          FONT_SIZE * 0.35;
    const texts = box.lines
        .map(
            (line, i) =>
                `<text x="${round(x)}" y="${round(firstY + i * LINE_HEIGHT)}" text-anchor="${anchor}" fill="${s.text}"${line.bold ? ' font-weight="600"' : ""}${line.muted ? ' fill-opacity="0.8"' : ""}>${escapeXml(line.text)}</text>`,
        )
        .join("");
    return rect + texts;
}

export function renderOrgChartSvg(
    layout: ChartLayout,
    { title, description }: { title: string; description: string },
): string {
    const edges = layout.edges
        .map(
            (e) =>
                `<polyline data-from="${escapeXml(e.from)}" data-to="${escapeXml(e.to)}" points="${e.points.map(([x, y]) => `${round(x)},${round(y)}`).join(" ")}" fill="none" stroke="${goldText}" stroke-width="1.5" marker-end="url(#arrow)"/>`,
        )
        .join("");
    // Containers first, then lines, then boxes on top (lines pass under boxes).
    const containers = layout.boxes
        .filter((b) => b.kind === "board" || b.kind === "section")
        .map(boxSvg)
        .join("");
    const boxes = layout.boxes
        .filter((b) => b.kind !== "board" && b.kind !== "section")
        .map(boxSvg)
        .join("");
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(layout.width)} ${round(layout.height)}" width="${round(layout.width)}" height="${round(layout.height)}" role="img" aria-labelledby="org-chart-title" aria-describedby="org-chart-desc" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${FONT_SIZE}">` +
        `<title id="org-chart-title">${escapeXml(title)}</title>` +
        `<desc id="org-chart-desc">${escapeXml(description)}</desc>` +
        `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${goldText}"/></marker></defs>` +
        `<rect width="100%" height="100%" fill="${onDark}"/>` +
        containers +
        edges +
        boxes +
        `</svg>`
    );
}
