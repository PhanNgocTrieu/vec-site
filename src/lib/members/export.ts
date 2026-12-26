// The members as one Excel sheet. The headers and values are the ones
// scripts/members-excel.mts reads (Vietnamese, as in the church's own list), so an exported
// file can be corrected and imported again: change both together. Private notes stay out.

import type { Cell, Row, SheetData } from "write-excel-file/node";
import type { Database } from "@/lib/supabase/database.types";

export const MEMBERS_SHEET = "member_list";

export const MEMBER_EXPORT_COLUMNS =
    "full_name, other_name, gender, birth_date, ethnicity, phone, email, baptism, faithful, marital_status, married_on, village, commune, district, province, address, major, school, occupation, joined_on, former_church, faith, activity, consent_on" as const;

type PersonRow = Database["public"]["Tables"]["people"]["Row"];
export type ExportedMember = Pick<
    PersonRow,
    | "full_name"
    | "other_name"
    | "gender"
    | "birth_date"
    | "ethnicity"
    | "phone"
    | "email"
    | "baptism"
    | "faithful"
    | "marital_status"
    | "married_on"
    | "village"
    | "commune"
    | "district"
    | "province"
    | "address"
    | "major"
    | "school"
    | "occupation"
    | "joined_on"
    | "former_church"
    | "faith"
    | "activity"
    | "consent_on"
>;

const text = (value: string | null): Cell =>
    value ? { value, type: String } : null;
const day = (iso: string | null): Cell =>
    iso
        ? {
              value: new Date(`${iso}T00:00:00Z`),
              type: Date,
              format: "dd/mm/yyyy",
          }
        : null;
const word = (value: string | null, words: Record<string, string>): Cell =>
    text(value && (words[value] ?? value));

function marriage(p: ExportedMember): Cell {
    if (p.marital_status === "single") return text("Độc thân");
    if (p.marital_status !== "married") return null;
    const on = p.married_on?.split("-").reverse().join("/");
    return text(on ? `Kết hôn ${on}` : "Kết hôn");
}

const COLUMNS: {
    header: string;
    width: number;
    cell: (p: ExportedMember) => Cell;
}[] = [
    { header: "Họ và tên", width: 28, cell: (p) => text(p.full_name) },
    {
        header: "Giới tính",
        width: 10,
        cell: (p) => word(p.gender, { male: "Nam", female: "Nữ" }),
    },
    { header: "Ngày sinh", width: 12, cell: (p) => day(p.birth_date) },
    { header: "Dân tộc", width: 12, cell: (p) => text(p.ethnicity) },
    { header: "Số điện thoại", width: 16, cell: (p) => text(p.phone) },
    { header: "Địa chỉ email", width: 30, cell: (p) => text(p.email) },
    {
        header: "Báp-têm",
        width: 10,
        cell: (p) => word(p.baptism, { baptized: "Rồi", not_baptized: "Chưa" }),
    },
    {
        header: "Trung tín (x = chưa)",
        width: 20,
        cell: (p) => text(p.faithful === false ? "x" : null),
    },
    { header: "Tình trạng hôn nhân", width: 22, cell: marriage },
    { header: "Thôn", width: 18, cell: (p) => text(p.village) },
    { header: "Xã", width: 18, cell: (p) => text(p.commune) },
    { header: "Huyện", width: 18, cell: (p) => text(p.district) },
    { header: "Tỉnh", width: 18, cell: (p) => text(p.province) },
    { header: "Chuyên ngành", width: 22, cell: (p) => text(p.major) },
    { header: "Trường", width: 26, cell: (p) => text(p.school) },
    { header: "Nghề nghiệp", width: 20, cell: (p) => text(p.occupation) },
    { header: "Vision (ngày vào)", width: 18, cell: (p) => day(p.joined_on) },
    {
        header: "Từng là thành viên",
        width: 26,
        cell: (p) => text(p.former_church),
    },
    // For reading only: the import does not take these.
    { header: "Tên khác", width: 16, cell: (p) => text(p.other_name) },
    { header: "Địa chỉ", width: 40, cell: (p) => text(p.address) },
    {
        header: "Đức tin",
        width: 14,
        cell: (p) =>
            word(p.faith, { believer: "Tín hữu", non_believer: "Thân hữu" }),
    },
    {
        header: "Sinh hoạt",
        width: 16,
        cell: (p) =>
            word(p.activity, {
                active: "Đang sinh hoạt",
                moved_away: "Đã chuyển đi",
                deceased: "Đã qua đời",
            }),
    },
    { header: "Ngày đồng ý", width: 14, cell: (p) => day(p.consent_on) },
];

export const memberSheetColumns = COLUMNS.map(({ width }) => ({
    width,
}));

export function membersSheet(people: ExportedMember[]): SheetData {
    const header: Row = COLUMNS.map((c) => ({
        value: c.header,
        fontWeight: "bold",
    }));
    return [header, ...people.map((p) => COLUMNS.map((c) => c.cell(p)))];
}
