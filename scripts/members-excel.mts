// Reads the church's member list (Excel) into rows for public.people. Pure functions, no
// database access: scripts/import-members.mts writes them. Real names never go in the repo
// or in the output: problems are reported by Excel row number and field. The admin's Excel
// export (src/lib/members/export.ts) writes the same headers and values.

export type PersonRow = {
    full_name: string;
    gender: "male" | "female" | null;
    birth_date: string | null;
    ethnicity: string | null;
    phone: string | null;
    email: string | null;
    baptism: "baptized" | "not_baptized" | null;
    faithful: boolean;
    marital_status: "single" | "married" | null;
    married_on: string | null;
    village: string | null;
    commune: string | null;
    district: string | null;
    province: string | null;
    address: string | null;
    major: string | null;
    school: string | null;
    occupation: string | null;
    joined_on: string | null;
    former_church: string | null;
    faith: "believer";
    activity: "active";
};

export type ParsedRow = { excelRow: number; person: PersonRow };
export type Problem = { excelRow: number; field: string; reason: string };

/** The column header → the field it fills. Matched on the start of the header, ignoring accents. */
const COLUMNS: [prefix: string, field: string][] = [
    ["ho va ten", "name"],
    ["gioi tinh", "gender"],
    ["ngay sinh", "birth"],
    ["dan toc", "ethnicity"],
    ["so dien thoai", "phone"],
    ["dia chi email", "email"],
    ["bap-tem", "baptism"],
    ["bap tem", "baptism"],
    ["trung tin", "faithful"],
    ["tt hon nhan", "marriage"],
    ["tinh trang hon nhan", "marriage"],
    ["thon", "village"],
    ["xa", "commune"],
    ["huyen", "district"],
    ["tinh", "province"],
    ["chuyen nganh", "major"],
    ["truong", "school"],
    ["nghe nghiep", "occupation"],
    ["vision", "joined"],
    ["tung la thanh vien", "former"],
];

/** Lower case, no accents, no extra spaces ("Đăk Lăk" and "DAK  LAK" give the same). */
export function plain(value: unknown): string {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

const text = (v: unknown): string | null => {
    const s = String(v ?? "")
        .replace(/\s+/g, " ")
        .trim();
    return s === "" ? null : s;
};

const iso = (y: number, m: number, d: number): string | null => {
    const date = new Date(Date.UTC(y, m - 1, d));
    if (
        date.getUTCFullYear() !== y ||
        date.getUTCMonth() !== m - 1 ||
        date.getUTCDate() !== d
    )
        return null;
    return date.toISOString().slice(0, 10);
};

/** A date cell, or text written d/m/y or d-m-y (a leading ' is dropped). */
export function toIsoDate(value: unknown): string | null {
    if (value instanceof Date)
        return iso(
            value.getUTCFullYear(),
            value.getUTCMonth() + 1,
            value.getUTCDate(),
        );
    const m = String(value ?? "")
        .replace(/^'/, "")
        .trim()
        .match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
    if (!m) return null;
    const year = Number(m[3].length === 2 ? `20${m[3]}` : m[3]);
    return iso(year, Number(m[2]), Number(m[1]));
}

export function toPhone(value: unknown): string | null {
    const raw = String(value ?? "")
        .replace(/^'/, "")
        .trim();
    if (raw === "") return null;
    let digits = raw.replace(/[^\d+]/g, "");
    // Excel drops the leading 0 of a number typed as a number.
    if (/^[1-9]\d{8}$/.test(digits)) digits = `0${digits}`;
    return digits.replace(/\D/g, "").length >= 8 ? digits : null;
}

export function toEmail(value: unknown): string | null {
    const e = String(value ?? "")
        .replace(/\s+/g, "")
        .replace(/[.,;]+$/, "")
        .toLowerCase();
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 254 ? e : null;
}

/** Picks one spelling per group of spellings that differ only in case, accents or spaces. */
function canonicalizer(values: (string | null)[]) {
    const counts = new Map<string, Map<string, number>>();
    for (const v of values) {
        if (!v) continue;
        const key = plain(v).replace(/[^a-z0-9]/g, "");
        const forms = counts.get(key) ?? new Map<string, number>();
        forms.set(v, (forms.get(v) ?? 0) + 1);
        counts.set(key, forms);
    }
    return (v: string | null) => {
        if (!v) return null;
        const forms = counts.get(plain(v).replace(/[^a-z0-9]/g, ""));
        if (!forms) return v;
        return [...forms.entries()].sort((a, b) => b[1] - a[1])[0][0];
    };
}

/**
 * Finds the header row and reads the people under it. `rows`: the cells of the sheet.
 * Rows without a name are skipped. Anything that cannot be read is left empty and
 * returned in `problems`, so the person is still imported.
 */
export function parseMemberSheet(rows: unknown[][]): {
    people: ParsedRow[];
    problems: Problem[];
    missingColumns: string[];
} {
    const headerAt = rows.findIndex((r) =>
        r.some((c) => plain(c).startsWith("ho va ten")),
    );
    if (headerAt < 0)
        return {
            people: [],
            problems: [],
            missingColumns: ["Họ và tên"],
        };
    const col = new Map<string, number>();
    rows[headerAt].forEach((cell, i) => {
        const h = plain(cell);
        const hit = COLUMNS.find(([prefix]) => h.startsWith(prefix));
        if (hit && !col.has(hit[1])) col.set(hit[1], i);
    });
    const required = ["name"];
    const missingColumns = required.filter((f) => !col.has(f));
    if (missingColumns.length)
        return { people: [], problems: [], missingColumns };

    const cell = (r: unknown[], field: string) =>
        col.has(field) ? r[col.get(field)!] : null;
    const body = rows
        .map((r, i) => ({ r, excelRow: i + 1 }))
        .slice(headerAt + 1)
        .filter(({ r }) => text(cell(r, "name")));

    const ethnicity = canonicalizer(
        body.map(({ r }) => text(cell(r, "ethnicity"))),
    );
    const province = canonicalizer(
        body.map(({ r }) => text(cell(r, "province"))),
    );

    const problems: Problem[] = [];
    const people = body.map(({ r, excelRow }) => {
        const bad = (field: string, reason: string) =>
            problems.push({ excelRow, field, reason });

        const genderText = plain(cell(r, "gender"));
        const gender =
            genderText === "nam"
                ? "male"
                : genderText === "nu"
                  ? "female"
                  : null;
        if (genderText && !gender) bad("gender", "not Nam or Nữ");

        const birthRaw = cell(r, "birth");
        const birth_date = toIsoDate(birthRaw);
        if (text(birthRaw) && !birth_date) bad("birth date", "not a date");

        const phoneRaw = cell(r, "phone");
        const phone = toPhone(phoneRaw);
        if (text(phoneRaw) && !phone) bad("phone", "not a phone number");

        const emailRaw = cell(r, "email");
        const email = toEmail(emailRaw);
        // Text without an @ is a note such as "no email": blank, not a problem.
        if (String(emailRaw ?? "").includes("@") && !email)
            bad("email", "not an email address");

        const bap = plain(cell(r, "baptism"));
        const baptism =
            bap === "roi"
                ? "baptized"
                : bap === "chua" || bap === "chua"
                  ? "not_baptized"
                  : null;
        if (bap && !baptism) bad("baptism", "not Rồi or Chưa");

        const marriageRaw = text(cell(r, "marriage"));
        let marital_status: PersonRow["marital_status"] = null;
        let married_on: string | null = null;
        if (marriageRaw) {
            if (plain(marriageRaw).startsWith("ket hon")) {
                marital_status = "married";
                const d = marriageRaw.match(/(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/);
                married_on = d ? toIsoDate(d[1]) : null;
                if (d && !married_on) bad("marriage date", "not a date");
            } else if (plain(marriageRaw).startsWith("doc than"))
                marital_status = "single";
            else bad("marriage", "not understood");
        }

        const joinedRaw = cell(r, "joined");
        const joined_on = toIsoDate(joinedRaw);
        if (text(joinedRaw) && !joined_on) bad("Vision date", "not a date");

        const village = text(cell(r, "village"));
        const commune = text(cell(r, "commune"));
        const district = text(cell(r, "district"));
        const prov = province(text(cell(r, "province")));
        const address =
            [village, commune, district, prov].filter(Boolean).join(", ") ||
            null;

        const person: PersonRow = {
            full_name: text(cell(r, "name"))!,
            gender,
            birth_date,
            ethnicity: ethnicity(text(cell(r, "ethnicity"))),
            phone,
            email,
            baptism,
            // An "x" in the Trung tín column marks the people on the "not faithful" list.
            faithful: plain(cell(r, "faithful")) !== "x",
            marital_status,
            married_on,
            village,
            commune,
            district,
            province: prov,
            address,
            major: text(cell(r, "major")),
            school: text(cell(r, "school")),
            occupation: text(cell(r, "occupation")),
            joined_on,
            former_church: text(cell(r, "former")),
            faith: "believer",
            activity: "active",
        };
        return { excelRow, person };
    });
    return { people, problems, missingColumns: [] };
}
