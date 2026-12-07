import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import writeExcelFile from "write-excel-file/node";
import {
    dateFromCell,
    phoneFromCell,
    readPeopleSheet,
} from "@/lib/members/read-sheet";

// 004 T001 (spike S4): read the fake Excel files in fake-data/imports/.
const file = (name: string) =>
    new Uint8Array(readFileSync(`fake-data/imports/${name}`));

describe("readPeopleSheet", () => {
    it("reads the clean sample: titles, rows, date cells and text phones", async () => {
        const result = await readPeopleSheet(file("people-sample.xlsx"));
        if (!result.ok) throw new Error(result.error);
        expect(result.headers).toEqual([
            "Họ tên",
            "Tên khác",
            "Giới tính",
            "Ngày sinh",
            "Điện thoại",
            "Email",
            "Địa chỉ",
            "Đức tin",
            "Ghi chú",
        ]);
        expect(result.rows).toHaveLength(4);
        const [an, bich, dat] = result.rows;
        expect(an.rowNumber).toBe(2);
        expect(an.cells["Họ tên"]).toBe("Nguyễn Văn An");
        expect(an.cells["Ngày sinh"]).toBe("1990-05-17");
        expect(an.cells["Điện thoại"]).toBe("0900000101");
        expect(bich.cells["Điện thoại"]).toBe("0900 000 102");
        expect(bich.cells["Ngày sinh"]).toBe("1985-12-01");
        expect(dat.cells["Ngày sinh"]).toBeNull();
        expect(dat.cells["Họ tên"]).toBe("Lê Đức Đạt");
    });

    it("skips empty rows and keeps Excel row numbers in the file with problems", async () => {
        const result = await readPeopleSheet(file("people-with-errors.xlsx"));
        if (!result.ok) throw new Error(result.error);
        // 6 data rows, two of them empty (one only spaces): 4 left, rows 2, 3, 6, 7.
        expect(result.rows.map((r) => r.rowNumber)).toEqual([2, 3, 6, 7]);
        const [chau, , noName, hong] = result.rows;
        // A phone typed as a number lost its 0; phoneFromCell puts it back.
        expect(chau.cells["Điện thoại"]).toBe("900000104");
        expect(phoneFromCell(chau.cells["Điện thoại"])).toBe("0900000104");
        expect(chau.cells["Ngày sinh"]).toBe("03/04/1995");
        expect(dateFromCell(chau.cells["Ngày sinh"])).toBe("1995-04-03");
        expect(noName.cells["Họ tên"]).toBeNull();
        expect(dateFromCell(noName.cells["Ngày sinh"])).toBe("invalid");
        expect(hong.cells["Ngày sinh"]).toBe("1979-07-09");
    });

    it("refuses a file that is not .xlsx", async () => {
        const text = new TextEncoder().encode("Họ tên,Email\nA,b@c.d\n");
        expect(await readPeopleSheet(text)).toEqual({
            ok: false,
            error: "not_xlsx",
        });
    });
});

describe("cells", () => {
    it.each([
        ["912345678", "0912345678"],
        ["0912345678", "0912345678"],
        ["+84 912 345 678", "+84 912 345 678"],
        ["12345", "12345"],
    ])("phone %s → %s", (cell, expected) => {
        expect(phoneFromCell(cell)).toBe(expected);
    });

    it.each([
        ["2001-02-28", "2001-02-28"],
        ["3/4/1995", "1995-04-03"],
        ["03.04.1995", "1995-04-03"],
        ["29/02/2023", "invalid"],
        ["ngày 3 tháng 4", "invalid"],
    ])("date %s → %s", (cell, expected) => {
        expect(dateFromCell(cell)).toBe(expected);
    });

    it("leaves empty cells empty", () => {
        expect(phoneFromCell(null)).toBeNull();
        expect(dateFromCell(null)).toBeNull();
    });

    it("turns decomposed Vietnamese (typed on some phones) into composed", async () => {
        const decomposed = "Nguyễn Văn Đạt".normalize("NFD");
        const buffer = await writeExcelFile([
            ["Họ tên".normalize("NFD")],
            [`  ${decomposed} `],
        ]).toBuffer();
        const result = await readPeopleSheet(new Uint8Array(buffer));
        if (!result.ok) throw new Error(result.error);
        expect(result.headers).toEqual(["Họ tên"]);
        expect(result.rows[0].cells["Họ tên"]).toBe("Nguyễn Văn Đạt");
    });
});
