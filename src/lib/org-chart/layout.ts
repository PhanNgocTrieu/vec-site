/**
 * Layout of the drawn org chart (004 spec v1.2 US6, plan D22): fixed tiers from the top
 * (management boards, then ministries and small groups side by side, then the assembly),
 * boxes in rows, and the System admin block apart on the right. Since v1.5 (plan D28) no
 * lines at all: each person in the boards has a colour of the palette (in order) and each
 * group takes the colour of the person it reports to. Pure: no DOM, no fonts, so the same
 * layout serves the page and the phone image, and unit tests can check it.
 */

export type ChartPerson = {
    id: string;
    name: string;
    /** Role names in the board, already in the reader's language. */
    role: string;
    reportsTo: string | null;
};
export type ChartBoard = { id: string; name: string; people: ChartPerson[] };
export type ChartGroup = {
    id: string;
    kind: "ministry" | "small_group";
    name: string;
    leads: string[];
    deputies: string[];
    reportsTo: string | null;
};
export type ChartInput = {
    boards: ChartBoard[];
    groups: ChartGroup[];
    assembly: number;
    /** Names of the active System admins (their own block, v1.5). */
    systemAdmins: string[];
};
export type ChartLabels = {
    ministries: string;
    smallGroups: string;
    /** "Lead: {names}" */
    leads: (names: string) => string;
    /** "Deputy: {names}" */
    deputies: (names: string) => string;
    noLead: string;
    /** "The assembly · {count} active people" */
    assembly: (count: number) => string;
    systemAdmin: string;
    /** Shown in the System admin block when nobody holds it. */
    nobody: string;
};

export type TextLine = { text: string; bold?: boolean; muted?: boolean };
/** Number of colours in the palette (--org-1 … --org-6). */
export const ORG_COLOURS = 6;

export type Box = {
    id: string;
    kind:
        | "board"
        | "person"
        | "section"
        | "group"
        | "assembly"
        | "admins"
        | "admin";
    x: number;
    y: number;
    w: number;
    h: number;
    /** Text inside the box; for board and section containers, the title at the top. */
    lines: TextLine[];
    /** Palette index (0-based) of a person, or of a group reporting to a person. */
    colour?: number;
};
export type ChartLayout = {
    width: number;
    height: number;
    boxes: Box[];
};

export const FONT_SIZE = 14;
export const LINE_HEIGHT = 18;
const PAD = 24;
const CONTAINER_PAD = 16;
const TITLE_H = 30;
const PERSON_W = 190;
const PERSON_H = 60;
const GROUP_W = 170;
const GAP = 24;
const ROW_GAP = 36;
const BOARD_GAP = 36;
const SECTION_GAP = 32;
const MAX_GROUP_COLS = 3;
const ASSEMBLY_H = 44;
const ADMIN_H = 40;
const MIN_WIDTH = 640;
/** Average glyph width as a share of the font size (Latin and Vietnamese text). */
const CHAR_WIDTH = 0.52;

/** Splits text into at most `maxLines` lines that fit `width`; the last ends with "…". */
export function wrap(text: string, width: number, maxLines = 2): string[] {
    const perLine = Math.max(4, Math.floor(width / (FONT_SIZE * CHAR_WIDTH)));
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (next.length <= perLine) {
            line = next;
            continue;
        }
        if (line) lines.push(line);
        line = word.length > perLine ? `${word.slice(0, perLine - 1)}…` : word;
    }
    if (line) lines.push(line);
    if (lines.length <= maxLines) return lines;
    const kept = lines.slice(0, maxLines);
    const last = kept[maxLines - 1];
    kept[maxLines - 1] =
        last.length >= perLine ? `${last.slice(0, perLine - 1)}…` : `${last}…`;
    return kept;
}

const boxHeight = (lines: TextLine[]) =>
    Math.max(PERSON_H, lines.length * LINE_HEIGHT + 20);

/** Rows of a board: people who report to someone in the same board go below them. */
function boardRows(board: ChartBoard): ChartPerson[][] {
    const inBoard = new Map(board.people.map((p) => [p.id, p]));
    const depth = new Map<string, number>();
    const depthOf = (p: ChartPerson, seen: Set<string>): number => {
        const known = depth.get(p.id);
        if (known !== undefined) return known;
        const parent = p.reportsTo ? inBoard.get(p.reportsTo) : undefined;
        // A loop in the data would never end: treat the person as a top.
        const d =
            parent && !seen.has(parent.id)
                ? depthOf(parent, new Set(seen).add(p.id)) + 1
                : 0;
        depth.set(p.id, d);
        return d;
    };
    const rows: ChartPerson[][] = [];
    for (const p of board.people) {
        const d = depthOf(p, new Set([p.id]));
        (rows[d] ??= []).push(p);
    }
    return rows.filter(Boolean);
}

const rowWidth = (n: number, w: number) => n * w + Math.max(0, n - 1) * GAP;

export function layoutOrgChart(
    input: ChartInput,
    labels: ChartLabels,
): ChartLayout {
    const boards = input.boards.map((b) => ({ board: b, rows: boardRows(b) }));
    const sections = (
        [
            ["ministry", labels.ministries],
            ["small_group", labels.smallGroups],
        ] as const
    )
        .map(([kind, title]) => {
            const groups = input.groups.filter((g) => g.kind === kind);
            const cols = Math.min(groups.length, MAX_GROUP_COLS);
            return { kind, title, groups, cols };
        })
        .filter((s) => s.groups.length > 0);

    // Group boxes share one height so rows line up.
    const groupLines = new Map<string, TextLine[]>(
        input.groups.map((g) => [
            g.id,
            [
                ...wrap(g.name, GROUP_W - 16).map((text) => ({
                    text,
                    bold: true,
                })),
                ...(g.leads.length
                    ? wrap(labels.leads(g.leads.join(", ")), GROUP_W - 16)
                    : [labels.noLead]
                ).map((text) => ({ text, muted: true })),
                ...(g.deputies.length
                    ? wrap(labels.deputies(g.deputies.join(", ")), GROUP_W - 16)
                    : []
                ).map((text) => ({ text, muted: true })),
            ],
        ]),
    );
    const groupH = Math.max(
        PERSON_H,
        ...[...groupLines.values()].map(boxHeight),
    );

    const sectionWidth = (cols: number) =>
        rowWidth(cols, GROUP_W) + 2 * CONTAINER_PAD;
    const groupsWidth =
        sections.reduce((sum, s) => sum + sectionWidth(s.cols), 0) +
        Math.max(0, sections.length - 1) * SECTION_GAP;
    const contentWidth = Math.max(
        MIN_WIDTH,
        groupsWidth,
        ...boards.flatMap(({ rows }) =>
            rows.map((r) => rowWidth(r.length, PERSON_W) + 2 * CONTAINER_PAD),
        ),
    );

    const boxes: Box[] = [];
    // One colour per person, in board order; a person in two boards keeps the first.
    const colourOf = new Map<string, number>();
    for (const { rows } of boards)
        for (const row of rows)
            for (const p of row)
                if (!colourOf.has(p.id))
                    colourOf.set(p.id, colourOf.size % ORG_COLOURS);
    let y = PAD;

    // Management boards, top-down.
    boards.forEach(({ board, rows }) => {
        const top = y;
        let rowY = top + TITLE_H;
        const people: Box[] = [];
        for (const row of rows) {
            let x = PAD + (contentWidth - rowWidth(row.length, PERSON_W)) / 2;
            for (const p of row) {
                const box: Box = {
                    id: `person:${board.id}:${p.id}`,
                    kind: "person",
                    colour: colourOf.get(p.id),
                    x,
                    y: rowY,
                    w: PERSON_W,
                    h: PERSON_H,
                    lines: [
                        ...wrap(p.name, PERSON_W - 16, 1).map((text) => ({
                            text,
                            bold: true,
                        })),
                        ...wrap(p.role, PERSON_W - 16, 1).map((text) => ({
                            text,
                        })),
                    ],
                };
                people.push(box);
                x += PERSON_W + GAP;
            }
            rowY += PERSON_H + ROW_GAP;
        }
        const h = Math.max(rowY - ROW_GAP, top + TITLE_H) - top + CONTAINER_PAD;
        boxes.push({
            id: `board:${board.id}`,
            kind: "board",
            x: PAD,
            y: top,
            w: contentWidth,
            h,
            lines: [{ text: board.name, bold: true }],
        });
        boxes.push(...people);
        y = top + h + BOARD_GAP;
    });

    const groupsTop = y;

    // Ministries and small groups side by side.
    let sectionX = PAD + (contentWidth - groupsWidth) / 2;
    let groupsBottom = groupsTop;
    for (const s of sections) {
        const w = sectionWidth(s.cols);
        const rows = Math.ceil(s.groups.length / s.cols);
        const h =
            TITLE_H + rows * groupH + (rows - 1) * ROW_GAP + CONTAINER_PAD;
        boxes.push({
            id: `section:${s.kind}`,
            kind: "section",
            x: sectionX,
            y: groupsTop,
            w,
            h,
            lines: [{ text: s.title, bold: true }],
        });
        s.groups.forEach((g, i) => {
            const row = Math.floor(i / s.cols);
            const col = i % s.cols;
            boxes.push({
                id: `group:${g.id}`,
                kind: "group",
                // Neutral when it reports to nobody in the chart.
                colour: g.reportsTo ? colourOf.get(g.reportsTo) : undefined,
                x: sectionX + CONTAINER_PAD + col * (GROUP_W + GAP),
                y: groupsTop + TITLE_H + row * (groupH + ROW_GAP),
                w: GROUP_W,
                h: groupH,
                lines: groupLines.get(g.id) ?? [],
            });
        });
        groupsBottom = Math.max(groupsBottom, groupsTop + h);
        sectionX += w + SECTION_GAP;
    }

    // The assembly underneath everything.
    const assemblyY = sections.length ? groupsBottom + BOARD_GAP : groupsTop;
    boxes.push({
        id: "assembly",
        kind: "assembly",
        x: PAD,
        y: assemblyY,
        w: contentWidth,
        h: ASSEMBLY_H,
        lines: [{ text: labels.assembly(input.assembly), bold: true }],
    });

    // The System admin block, apart on the right, from the top.
    const adminX = PAD + contentWidth + SECTION_GAP;
    const adminW = PERSON_W + 2 * CONTAINER_PAD;
    const adminNames = input.systemAdmins.length
        ? input.systemAdmins
        : [labels.nobody];
    adminNames.forEach((name, i) =>
        boxes.push({
            id: `admin:${i}`,
            kind: "admin",
            x: adminX + CONTAINER_PAD,
            y: PAD + TITLE_H + i * (ADMIN_H + GAP / 2),
            w: PERSON_W,
            h: ADMIN_H,
            lines: wrap(name, PERSON_W - 16, 1).map((text) => ({
                text,
                bold: input.systemAdmins.length > 0,
                muted: input.systemAdmins.length === 0,
            })),
        }),
    );
    const adminH =
        TITLE_H +
        adminNames.length * ADMIN_H +
        (adminNames.length - 1) * (GAP / 2) +
        CONTAINER_PAD;
    boxes.push({
        id: "admins",
        kind: "admins",
        x: adminX,
        y: PAD,
        w: adminW,
        h: adminH,
        lines: [{ text: labels.systemAdmin, bold: true }],
    });

    return {
        width: adminX + adminW + PAD,
        height: Math.max(assemblyY + ASSEMBLY_H, PAD + adminH) + PAD,
        boxes,
    };
}
