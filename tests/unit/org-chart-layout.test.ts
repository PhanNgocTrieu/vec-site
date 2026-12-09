import { describe, expect, it } from "vitest";
import {
    layoutOrgChart,
    wrap,
    type Box,
    type ChartInput,
    type ChartLabels,
} from "@/lib/org-chart/layout";
import { escapeXml, renderOrgChartSvg } from "@/lib/org-chart/svg";

const labels: ChartLabels = {
    ministries: "Ministries",
    smallGroups: "Small groups",
    leads: (names) => `Lead: ${names}`,
    deputies: (names) => `Deputy: ${names}`,
    noLead: "No lead yet",
    assembly: (count) => `The Assembly · ${count} active people`,
};

// Shaped like the fake data: Head Unit, Core Team (leader, two deacons), groups.
const input: ChartInput = {
    boards: [
        {
            id: "head",
            name: "Head Unit",
            people: [
                {
                    id: "pastor",
                    name: "Pastor",
                    role: "Senior Pastor",
                    reportsTo: null,
                },
            ],
        },
        {
            id: "core",
            name: "Core Team",
            people: [
                {
                    id: "leader",
                    name: "Leader",
                    role: "Core Team Leader",
                    reportsTo: "pastor",
                },
                {
                    id: "a",
                    name: "Deacon A",
                    role: "Deacon",
                    reportsTo: "leader",
                },
                {
                    id: "b",
                    name: "Deacon B",
                    role: "Deacon",
                    reportsTo: "leader",
                },
            ],
        },
    ],
    groups: [
        ...["Media", "Translation", "Treasury", "Welcome", "Worship"].map(
            (name, i) => ({
                id: `m${i}`,
                kind: "ministry" as const,
                name: `${name} Team`,
                leads: i === 4 ? ["Deacon B"] : [],
                deputies: [],
                reportsTo: i < 2 ? "a" : "b",
            }),
        ),
        {
            id: "s1",
            kind: "small_group",
            name: "Hai Chau group",
            leads: ["Long"],
            deputies: ["Huy"],
            reportsTo: "leader",
        },
        {
            id: "s2",
            kind: "small_group",
            name: "Son Tra group",
            leads: ["Deacon A"],
            deputies: [],
            reportsTo: null,
        },
    ],
    assembly: 13,
};

const box = (boxes: Box[], id: string) => {
    const found = boxes.find((b) => b.id === id);
    if (!found) throw new Error(`no box ${id}`);
    return found;
};
const inside = (inner: Box, outer: Box) =>
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h;
const overlap = (a: Box, b: Box) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("org chart layout", () => {
    const layout = layoutOrgChart(input, labels);
    const { boxes, edges } = layout;

    it("draws tiers top-down: Head Unit, Core Team, groups, assembly", () => {
        const head = box(boxes, "board:head");
        const core = box(boxes, "board:core");
        const ministries = box(boxes, "section:ministry");
        const assembly = box(boxes, "assembly");
        expect(head.y + head.h).toBeLessThan(core.y);
        expect(core.y + core.h).toBeLessThan(ministries.y);
        expect(ministries.y + ministries.h).toBeLessThan(assembly.y);
        expect(assembly.lines[0].text).toBe("The Assembly · 13 active people");
        expect(assembly.y + assembly.h).toBeLessThanOrEqual(layout.height);
    });

    it("puts ministries and small groups side by side", () => {
        const ministries = box(boxes, "section:ministry");
        const small = box(boxes, "section:small_group");
        expect(small.y).toBe(ministries.y);
        expect(ministries.x + ministries.w).toBeLessThan(small.x);
    });

    it("places each box inside its container, with no overlaps", () => {
        expect(
            inside(box(boxes, "person:head:pastor"), box(boxes, "board:head")),
        ).toBe(true);
        for (const id of ["leader", "a", "b"])
            expect(
                inside(
                    box(boxes, `person:core:${id}`),
                    box(boxes, "board:core"),
                ),
            ).toBe(true);
        expect(
            inside(box(boxes, "group:m4"), box(boxes, "section:ministry")),
        ).toBe(true);
        expect(
            inside(box(boxes, "group:s1"), box(boxes, "section:small_group")),
        ).toBe(true);
        const leaves = boxes.filter(
            (b) => b.kind !== "board" && b.kind !== "section",
        );
        for (const [i, a] of leaves.entries())
            for (const b of leaves.slice(i + 1))
                expect(overlap(a, b)).toBe(false);
        for (const b of boxes) {
            expect(b.x + b.w).toBeLessThanOrEqual(layout.width);
            expect(b.x).toBeGreaterThanOrEqual(0);
        }
    });

    it("puts people below the person they report to in the same board", () => {
        const leader = box(boxes, "person:core:leader");
        expect(box(boxes, "person:core:a").y).toBeGreaterThan(
            leader.y + leader.h,
        );
        expect(box(boxes, "person:core:b").y).toBe(
            box(boxes, "person:core:a").y,
        );
    });

    it("draws one line per reporting line, from the box up to the person", () => {
        const pairs = edges.map((e) => `${e.from}→${e.to}`).sort();
        expect(pairs).toEqual(
            [
                "person:core:leader→person:head:pastor",
                "person:core:a→person:core:leader",
                "person:core:b→person:core:leader",
                "group:m0→person:core:a",
                "group:m1→person:core:a",
                "group:m2→person:core:b",
                "group:m3→person:core:b",
                "group:m4→person:core:b",
                "group:s1→person:core:leader",
            ].sort(),
        );
        for (const e of edges) {
            const from = box(boxes, e.from);
            const to = box(boxes, e.to);
            const [first, last] = [e.points[0], e.points.at(-1)!];
            expect(first[1]).toBe(from.y); // leaves the top of the box
            expect(last[1]).toBe(to.y + to.h); // ends at the bottom of the person
            expect(last[0]).toBeGreaterThan(to.x);
            expect(last[0]).toBeLessThan(to.x + to.w);
            // Only horizontal and vertical segments.
            for (const [i, p] of e.points.slice(1).entries()) {
                const q = e.points[i];
                expect(p[0] === q[0] || p[1] === q[1]).toBe(true);
            }
        }
    });

    it("shows leads and deputies in a group box, or that it has no lead", () => {
        const text = (id: string) =>
            box(boxes, id)
                .lines.map((l) => l.text)
                .join(" ");
        expect(text("group:s1")).toContain("Lead: Long");
        expect(text("group:s1")).toContain("Deputy: Huy");
        expect(text("group:m0")).toContain("No lead yet");
    });

    it("survives a reporting loop and a person missing from the chart", () => {
        const looped = layoutOrgChart(
            {
                boards: [
                    {
                        id: "x",
                        name: "X",
                        people: [
                            { id: "p", name: "P", role: "R", reportsTo: "q" },
                            { id: "q", name: "Q", role: "R", reportsTo: "p" },
                        ],
                    },
                ],
                groups: [
                    {
                        id: "g",
                        kind: "ministry",
                        name: "G",
                        leads: [],
                        deputies: [],
                        reportsTo: "gone",
                    },
                ],
                assembly: 0,
            },
            labels,
        );
        expect(
            looped.boxes.filter((b) => b.id.startsWith("person:")),
        ).toHaveLength(2);
        expect(looped.edges.some((e) => e.from === "group:g")).toBe(false);
    });

    it("draws only the assembly when there is nothing else", () => {
        const empty = layoutOrgChart(
            { boards: [], groups: [], assembly: 0 },
            labels,
        );
        expect(empty.boxes.map((b) => b.kind)).toEqual(["assembly"]);
        expect(empty.edges).toEqual([]);
    });
});

describe("wrap", () => {
    it("keeps short text on one line", () => {
        expect(wrap("Media Team", 150)).toEqual(["Media Team"]);
    });
    it("cuts long text to the line limit with an ellipsis", () => {
        const lines = wrap("Lead: " + "Nguyễn Văn An, ".repeat(10), 150, 2);
        expect(lines).toHaveLength(2);
        expect(lines[1].endsWith("…")).toBe(true);
    });
});

describe("org chart SVG", () => {
    it("escapes text from the database", () => {
        expect(escapeXml(`<script>&"'`)).toBe(
            "&lt;script&gt;&amp;&quot;&apos;",
        );
        const svg = renderOrgChartSvg(
            layoutOrgChart(
                {
                    boards: [
                        {
                            id: "b",
                            name: "<b>Board</b>",
                            people: [
                                {
                                    id: "p",
                                    name: `A "<img onerror=x>"`,
                                    role: "R",
                                    reportsTo: null,
                                },
                            ],
                        },
                    ],
                    groups: [],
                    assembly: 1,
                },
                labels,
            ),
            { title: "Org chart", description: "D & E" },
        );
        expect(svg).not.toContain("<b>");
        expect(svg).not.toContain("<img");
        expect(svg).toContain("&lt;b&gt;Board&lt;/b&gt;");
        expect(svg).toContain('<desc id="org-chart-desc">D &amp; E</desc>');
        expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(
            true,
        );
    });

    it("draws an arrow per reporting line and labels the image", () => {
        const layout = layoutOrgChart(input, labels);
        const svg = renderOrgChartSvg(layout, {
            title: "Org chart",
            description: "d",
        });
        expect(svg.match(/<polyline /g)).toHaveLength(layout.edges.length);
        expect(svg).toContain(
            'data-from="group:s1" data-to="person:core:leader"',
        );
        expect(svg).toContain('role="img"');
        expect(svg).toContain('<title id="org-chart-title">Org chart</title>');
    });
});
