// Builds docs/ui-ux/index.html from the Markdown files in docs/ui-ux/ (the source of truth):
//   pnpm docs:ui
// One page to open in a browser: a table of contents on the left, every file as a section,
// Mermaid diagrams drawn as pictures (mermaid.js from a CDN; offline they show as text).
// A small Markdown reader for what these files use: headings, paragraphs, lists, tables,
// quotes, code blocks, bold, inline code and links. No dependency.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIR = "docs/ui-ux";
const OUT = join(DIR, "index.html");

const escape = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Section id of a file: links between the files become jumps inside the page. */
const fileId = (file: string) => `f-${file.replace(/\.md$/, "")}`;
let headingCount = 0;

function inline(text: string): string {
    const codes: string[] = [];
    let s = text.replace(/`([^`]+)`/g, (_, c: string) => {
        codes.push(`<code>${escape(c)}</code>`);
        return `\u0000${codes.length - 1}\u0000`;
    });
    s = escape(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(
        /\[([^\]]+)\]\(([^)]+)\)/g,
        (_, label: string, href: string) => {
            const local = href.match(/^([\w-]+\.md)(#.*)?$/);
            const target = local
                ? `#${fileId(local[1])}`
                : href.startsWith("http") || href.startsWith("#")
                  ? href
                  : href; // relative to docs/ui-ux/, still valid from index.html
            return `<a href="${target}">${label}</a>`;
        },
    );
    return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => codes[Number(i)]);
}

function markdown(md: string, file: string): { html: string; title: string } {
    const lines = md.split("\n");
    const out: string[] = [];
    let title = file;
    let i = 0;
    const isBlockStart = (l: string) =>
        /^(#{1,6} |```|\| |> |- |\d+\. )/.test(l) || l.trim() === "";
    while (i < lines.length) {
        const line = lines[i];
        if (line.startsWith("```")) {
            const lang = line.slice(3).trim();
            const body: string[] = [];
            i++;
            while (i < lines.length && !lines[i].startsWith("```"))
                body.push(lines[i++]);
            i++;
            out.push(
                lang === "mermaid"
                    ? `<pre class="mermaid">${escape(body.join("\n"))}</pre>`
                    : `<pre class="block"><code>${escape(body.join("\n"))}</code></pre>`,
            );
            continue;
        }
        const h = line.match(/^(#{1,6}) (.*)$/);
        if (h) {
            const level = h[1].length;
            if (level === 1) {
                title = h[2];
                out.push(`<h2 class="file-title">${inline(h[2])}</h2>`);
            } else {
                out.push(
                    `<h${level + 1} id="h${++headingCount}">${inline(h[2])}</h${level + 1}>`,
                );
            }
            i++;
            continue;
        }
        if (line.startsWith("| ")) {
            const rows: string[][] = [];
            while (i < lines.length && lines[i].startsWith("|")) {
                const cells = lines[i]
                    .replace(/^\|/, "")
                    .replace(/\|\s*$/, "")
                    .split("|")
                    .map((c) => c.trim());
                if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
                i++;
            }
            const [head, ...body] = rows;
            out.push(
                `<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body
                    .map(
                        (r) =>
                            `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`,
                    )
                    .join("")}</tbody></table></div>`,
            );
            continue;
        }
        if (line.startsWith("> ")) {
            const body: string[] = [];
            while (i < lines.length && lines[i].startsWith(">"))
                body.push(lines[i++].replace(/^> ?/, ""));
            out.push(`<blockquote>${inline(body.join(" "))}</blockquote>`);
            continue;
        }
        const list = line.match(/^(- |\d+\. )/);
        if (list) {
            const ordered = list[1] !== "- ";
            const items: string[] = [];
            while (i < lines.length) {
                const m = lines[i].match(/^(- |\d+\. )(.*)$/);
                if (m && (m[1] === "- ") !== ordered) {
                    items.push(m[2]);
                    i++;
                } else if (/^\s{2,}\S/.test(lines[i]) && items.length) {
                    // A continuation line of the previous item (indented).
                    items[items.length - 1] += ` ${lines[i].trim()}`;
                    i++;
                } else break;
            }
            const tag = ordered ? "ol" : "ul";
            out.push(
                `<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</${tag}>`,
            );
            continue;
        }
        if (line.trim() === "") {
            i++;
            continue;
        }
        const para: string[] = [];
        while (i < lines.length && !isBlockStart(lines[i]))
            para.push(lines[i++]);
        if (!para.length) para.push(lines[i++]);
        out.push(`<p>${inline(para.join(" "))}</p>`);
    }
    return { html: out.join("\n"), title };
}

// README first, then the files in the order the README lists them, then any other.
const readme = readFileSync(join(DIR, "README.md"), "utf8");
const listed = [...readme.matchAll(/\]\(([\w-]+\.md)\)/g)].map((m) => m[1]);
const all = readdirSync(DIR).filter((f) => f.endsWith(".md"));
const order = [
    "README.md",
    ...listed.filter((f, i) => all.includes(f) && listed.indexOf(f) === i),
    ...all.filter((f) => f !== "README.md" && !listed.includes(f)).sort(),
];

const sections = order.map((file) => {
    const { html, title } = markdown(
        readFileSync(join(DIR, file), "utf8"),
        file,
    );
    return { file, title, html };
});

const page = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>UI &amp; UX · Vision English Church</title>
<!-- Generated by \`pnpm docs:ui\` from docs/ui-ux/*.md. Do not edit: edit the .md files. -->
<style>
  :root { --navy: #1B2A4E; --gold: #E0A326; --bg: #f7f7f5; --surface: #fff; --ink: #1d2433;
          --muted: #5b6475; --line: #e3e4e8; --code: #f1f2f5; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #11161f; --surface: #182030; --ink: #e6e8ee; --muted: #a3abbb;
            --line: #2a3446; --code: #1f2a3d; --navy: #9fb3e6; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font: 16px/1.6 Inter, "Be Vietnam Pro", system-ui, sans-serif; color: var(--ink); background: var(--bg); }
  nav { position: fixed; inset: 0 auto 0 0; width: 270px; overflow-y: auto; padding: 24px 16px;
        background: var(--surface); border-right: 1px solid var(--line); }
  nav .brand { font-weight: 700; color: var(--navy); margin-bottom: 4px; }
  nav .sub { font-size: 13px; color: var(--muted); margin-bottom: 16px; }
  nav a { display: block; padding: 6px 10px; border-radius: 6px; color: var(--ink); text-decoration: none; font-size: 15px; }
  nav a:hover, nav a.on { background: var(--code); }
  nav a.on { border-left: 3px solid var(--gold); }
  main { margin-left: 270px; padding: 32px 48px 80px; max-width: 1100px; }
  section { background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 8px 32px 24px; margin-bottom: 28px; }
  h2.file-title { font-family: "Playfair Display", Georgia, serif; color: var(--navy); font-size: 30px; border-bottom: 3px solid var(--gold); padding-bottom: 8px; }
  h3 { color: var(--navy); margin-top: 28px; } h4 { margin-top: 20px; }
  a { color: var(--navy); }
  code { background: var(--code); padding: 1px 5px; border-radius: 4px; font-size: 0.9em; }
  pre.block { background: var(--code); padding: 14px; border-radius: 8px; overflow-x: auto; line-height: 1.35; }
  pre.block code { background: none; padding: 0; }
  pre.mermaid { background: var(--surface); border: 1px dashed var(--line); padding: 12px; border-radius: 8px; overflow-x: auto; text-align: center; }
  .table { overflow-x: auto; } table { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 15px; }
  th, td { border: 1px solid var(--line); padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: var(--code); }
  blockquote { margin: 12px 0; padding: 8px 16px; border-left: 4px solid var(--gold); background: var(--code); border-radius: 4px; }
  .menu { display: none; }
  @media (max-width: 900px) {
    nav { position: static; width: auto; border-right: 0; border-bottom: 1px solid var(--line); }
    main { margin-left: 0; padding: 16px; } section { padding: 4px 16px 16px; }
  }
</style>
</head>
<body>
<nav aria-label="Mục lục">
  <div class="brand">UI &amp; UX</div>
  <div class="sub">Trang quản trị · Vision English Church</div>
${sections.map((s) => `  <a href="#${fileId(s.file)}">${escape(s.title)}</a>`).join("\n")}
</nav>
<main>
${sections.map((s) => `<section id="${fileId(s.file)}">\n${s.html}\n</section>`).join("\n")}
</main>
<script type="module">
  // Highlight the section being read in the table of contents.
  const links = [...document.querySelectorAll("nav a")];
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting)
      links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id));
  }, { rootMargin: "-30% 0px -60% 0px" });
  document.querySelectorAll("section").forEach((s) => seen.observe(s));
  // Draw the diagrams; without internet they stay as text.
  try {
    const { default: mermaid } = await import("https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs");
    const dark = matchMedia("(prefers-color-scheme: dark)").matches;
    mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "neutral", securityLevel: "strict" });
    await mermaid.run({ querySelector: "pre.mermaid" });
  } catch { /* offline: the diagram text stays readable */ }
</script>
</body>
</html>
`;

writeFileSync(OUT, page);
console.log(`Wrote ${OUT} (${sections.length} sections).`);
