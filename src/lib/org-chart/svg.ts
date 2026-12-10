import { brandColors, orgColors } from "@/styles/brand-colors";
import { FONT_SIZE, LINE_HEIGHT, type Box, type ChartLayout } from "./layout";

/**
 * The org chart as one SVG document (plan D22), shown in the page and served as the
 * phone image. Colours come from brandColors and orgColors (a standalone image cannot
 * read the CSS tokens). Every text from the database is escaped. No lines (v1.5, plan
 * D28): each box is a group carrying its id (data-box) and palette colour (data-colour,
 * 1-based, empty when neutral), so tests can tell a group shares a person's colour.
 */

export function escapeXml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

const { navy, gold, onDark } = brandColors;

type Style = {
    fill: string;
    fillOpacity?: number;
    stroke: string;
    text: string;
    /** Muted lines are lighter; not on coloured boxes, where white text must stay solid. */
    mutedOpacity?: number;
};

const CONTAINER: Style = {
    fill: navy,
    fillOpacity: 0.04,
    stroke: navy,
    text: navy,
};
const NEUTRAL: Style = {
    fill: onDark,
    stroke: navy,
    text: navy,
    mutedOpacity: 0.8,
};

function styleOf(box: Box): Style {
    if (box.colour !== undefined) {
        const colour = orgColors[box.colour % orgColors.length];
        return { fill: colour, stroke: colour, text: onDark };
    }
    switch (box.kind) {
        case "board":
        case "section":
        case "admins":
            return CONTAINER;
        case "assembly":
            return { fill: gold, stroke: gold, text: navy };
        default:
            return NEUTRAL;
    }
}

const round = (n: number) => Math.round(n * 10) / 10;
const isContainer = (box: Box) =>
    box.kind === "board" || box.kind === "section" || box.kind === "admins";

function boxSvg(box: Box): string {
    const s = styleOf(box);
    const container = isContainer(box);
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
                `<text x="${round(x)}" y="${round(firstY + i * LINE_HEIGHT)}" text-anchor="${anchor}" fill="${s.text}"${line.bold ? ' font-weight="600"' : ""}${line.muted && s.mutedOpacity ? ` fill-opacity="${s.mutedOpacity}"` : ""}>${escapeXml(line.text)}</text>`,
        )
        .join("");
    const colour = box.colour === undefined ? "" : String(box.colour + 1);
    return `<g data-box="${escapeXml(box.id)}" data-colour="${colour}">${rect}${texts}</g>`;
}

export function renderOrgChartSvg(
    layout: ChartLayout,
    { title, description }: { title: string; description: string },
): string {
    // Containers first, boxes on top.
    const containers = layout.boxes.filter(isContainer).map(boxSvg).join("");
    const boxes = layout.boxes
        .filter((b) => !isContainer(b))
        .map(boxSvg)
        .join("");
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(layout.width)} ${round(layout.height)}" width="${round(layout.width)}" height="${round(layout.height)}" role="img" aria-labelledby="org-chart-title" aria-describedby="org-chart-desc" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${FONT_SIZE}">` +
        `<title id="org-chart-title">${escapeXml(title)}</title>` +
        `<desc id="org-chart-desc">${escapeXml(description)}</desc>` +
        `<rect width="100%" height="100%" fill="${onDark}"/>` +
        containers +
        boxes +
        `</svg>`
    );
}
