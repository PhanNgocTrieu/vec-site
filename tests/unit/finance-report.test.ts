import { readSheet } from "read-excel-file/universal";
import { describe, expect, it } from "vitest";
import writeExcelFile from "write-excel-file/node";
import {
    expensesSheet,
    reportSheet,
    type ExpenseLabels,
    type ReportLabels,
} from "@/lib/finance/export";
import {
    barHeights,
    isFuture,
    periodKey,
    periodQuery,
    periodRange,
    reportPeriod,
    shapeReport,
    shiftPeriod,
    switchKind,
    type RawReport,
} from "@/lib/finance/report";

// 006 T013 (US9, plan D16, D17, spike S3): the period in the address, the shape of
// finance_report() and the Excel files. Fake funds and numbers only.
const TODAY = "2026-12-11";

describe("reportPeriod", () => {
    it("defaults to the current month", () => {
        expect(reportPeriod({}, TODAY)).toEqual({
            kind: "month",
            year: 2026,
            month: 12,
        });
    });

    it("reads a month, a quarter and a year", () => {
        expect(
            reportPeriod({ period: "month", month: "2026-03" }, TODAY),
        ).toEqual({ kind: "month", year: 2026, month: 3 });
        expect(
            reportPeriod(
                { period: "quarter", year: "2025", quarter: "2" },
                TODAY,
            ),
        ).toEqual({ kind: "quarter", year: 2025, quarter: 2 });
        expect(reportPeriod({ period: "year", year: "2025" }, TODAY)).toEqual({
            kind: "year",
            year: 2025,
        });
    });

    it("falls back to now for malformed or future periods", () => {
        expect(reportPeriod({ month: "2026-13" }, TODAY)).toMatchObject({
            month: 12,
        });
        expect(reportPeriod({ month: "2027-01" }, TODAY)).toMatchObject({
            year: 2026,
            month: 12,
        });
        expect(
            reportPeriod(
                { period: "quarter", year: "2026", quarter: "5" },
                TODAY,
            ),
        ).toEqual({ kind: "quarter", year: 2026, quarter: 4 });
        expect(reportPeriod({ period: "year", year: "2030" }, TODAY)).toEqual({
            kind: "year",
            year: 2026,
        });
        expect(reportPeriod({ period: "year", year: "abc" }, TODAY)).toEqual({
            kind: "year",
            year: 2026,
        });
    });
});

describe("periods", () => {
    it("turns a period into months, a query and a file key", () => {
        const q = { kind: "quarter", year: 2026, quarter: 4 } as const;
        expect(periodRange(q)).toEqual({
            from: "2026-10-01",
            to: "2026-12-01",
        });
        expect(periodQuery(q)).toBe("period=quarter&year=2026&quarter=4");
        expect(periodKey(q)).toBe("2026-Q4");
        expect(periodKey({ kind: "month", year: 2026, month: 3 })).toBe(
            "2026-03",
        );
        expect(periodQuery({ kind: "year", year: 2025 })).toBe(
            "period=year&year=2025",
        );
    });

    it("steps across years", () => {
        expect(
            shiftPeriod({ kind: "month", year: 2026, month: 1 }, -1),
        ).toEqual({ kind: "month", year: 2025, month: 12 });
        expect(
            shiftPeriod({ kind: "quarter", year: 2025, quarter: 4 }, 1),
        ).toEqual({ kind: "quarter", year: 2026, quarter: 1 });
        expect(isFuture({ kind: "month", year: 2027, month: 1 }, TODAY)).toBe(
            true,
        );
        expect(
            isFuture({ kind: "quarter", year: 2026, quarter: 4 }, TODAY),
        ).toBe(false);
    });

    it("keeps the place when switching between month, quarter and year", () => {
        const may = { kind: "month", year: 2025, month: 5 } as const;
        expect(switchKind(may, "quarter", TODAY)).toEqual({
            kind: "quarter",
            year: 2025,
            quarter: 2,
        });
        expect(
            switchKind({ kind: "year", year: 2026 }, "month", TODAY),
        ).toEqual({ kind: "month", year: 2026, month: 12 });
        expect(
            switchKind(
                { kind: "quarter", year: 2025, quarter: 3 },
                "month",
                TODAY,
            ),
        ).toEqual({ kind: "month", year: 2025, month: 7 });
    });
});

const raw: RawReport = {
    from: "2026-10-01",
    to: "2026-12-31",
    funds: [
        {
            fund_id: "f1",
            name_en: "General",
            name_vi: "Quỹ chung",
            archived: false,
            opening_balance: 1_000_000,
            opening_entries: 0,
            income: 3_000_000,
            expense: 500_000,
            transfer_in: 0,
            transfer_out: 200_000,
            closing_balance: 3_300_000,
        },
        {
            fund_id: "f2",
            name_en: "Missions",
            name_vi: null,
            archived: true,
            opening_balance: 0,
            opening_entries: 0,
            income: 100_000,
            expense: 0,
            transfer_in: 200_000,
            transfer_out: 0,
            closing_balance: 300_000,
        },
    ],
    categories: [
        {
            direction: "income",
            category_id: "c1",
            name_en: "Offering",
            name_vi: "Dâng hiến",
            total: 3_100_000,
        },
        {
            direction: "expense",
            category_id: null,
            name_en: null,
            name_vi: null,
            total: 500_000,
        },
    ],
    months: [
        { month: "2026-10-01", fund_id: "f1", income: 3_000_000, expense: 0 },
        { month: "2026-12-01", fund_id: "f1", income: 0, expense: 500_000 },
        { month: "2026-12-01", fund_id: "f2", income: 100_000, expense: 0 },
    ],
    voided: [
        {
            id: "v1",
            occurred_on: "2026-11-15",
            kind: "income",
            fund_id: "f1",
            amount: 500_000,
            description: "Entered twice (fake)",
            void_reason: "Duplicate",
        },
    ],
};

describe("shapeReport", () => {
    const report = shapeReport(raw, "vi");

    it("names funds and categories in the reader's language, with a total row", () => {
        expect(report.funds.map((f) => f.name)).toEqual([
            "Quỹ chung",
            "Missions",
        ]);
        expect(report.total).toMatchObject({
            opening: 1_000_000,
            income: 3_100_000,
            expense: 500_000,
            closing: 3_600_000,
        });
        // The closing balance is the opening balance plus everything that moved.
        const t = report.total;
        expect(
            t.opening +
                t.openingEntries +
                t.income +
                t.transferIn -
                t.expense -
                t.transferOut,
        ).toBe(t.closing);
        expect(report.income).toEqual([
            { id: "c1", name: "Dâng hiến", total: 3_100_000 },
        ]);
        expect(report.expense).toEqual([
            { id: null, name: null, total: 500_000 },
        ]);
        expect(report.hasTransfers).toBe(true);
        expect(report.hasOpeningEntries).toBe(false);
    });

    it("lists every month of the period, also empty ones, by fund", () => {
        expect(
            report.months.map((m) => [m.month, m.income, m.expense]),
        ).toEqual([
            ["2026-10-01", 3_000_000, 0],
            ["2026-11-01", 0, 0],
            ["2026-12-01", 100_000, 500_000],
        ]);
        expect(report.months[2].byFund.get("f2")).toEqual({
            income: 100_000,
            expense: 0,
        });
        expect(report.voided[0].fundName).toBe("Quỹ chung");
    });

    it("scales the year chart to the largest month", () => {
        expect(barHeights(report.months)).toEqual([
            { month: "2026-10-01", income: 100, expense: 0 },
            { month: "2026-11-01", income: 0, expense: 0 },
            { month: "2026-12-01", income: 3, expense: 17 },
        ]);
        expect(barHeights([])).toEqual([]);
    });
});

const header = {
    church: "Fake Church",
    title: "Báo cáo tài chính: Quý 4 năm 2026",
    exportedAt: "Xuất lúc 11/12/2026",
    exportedBy: "Người xuất: Fake Treasurer",
    amountsNote: "Số tiền tính bằng VND.",
};

const reportLabels: ReportLabels = {
    funds: "Funds",
    fund: "Fund",
    opening: "Opening",
    openingEntries: "Opening entries",
    income: "Income",
    expense: "Spending",
    transferIn: "Transfers in",
    transferOut: "Transfers out",
    closing: "Closing",
    total: "All funds",
    incomeByCategory: "Income by category",
    expenseByCategory: "Spending by category",
    category: "Category",
    amount: "Amount",
    noCategory: "No category",
    byMonth: "By month",
    month: "Month",
    voided: "Voided",
    date: "Date",
    kind: "Kind",
    description: "Description",
    reason: "Reason",
    none: "Nothing",
    archived: (name) => `${name} (archived)`,
    monthName: (month) => month.slice(0, 7),
    kindName: (kind) => kind,
};

describe("Excel files (spike S3)", () => {
    it("writes the report with whole-number amounts and reads back the same", async () => {
        const data = reportSheet(shapeReport(raw, "vi"), header, reportLabels);
        const buffer = await writeExcelFile(data).toBuffer();
        const rows = (await readSheet(new Uint8Array(buffer), {
            worker: false,
        })) as unknown[][];
        expect(rows[0][0]).toBe("Fake Church");
        expect(rows[1][0]).toBe("Báo cáo tài chính: Quý 4 năm 2026");
        expect(rows[3][0]).toBe("Người xuất: Fake Treasurer");

        const head = rows.findIndex((r) => r[0] === "Fund");
        expect(rows[head]).toEqual([
            "Fund",
            "Opening",
            "Income",
            "Spending",
            "Transfers in",
            "Transfers out",
            "Closing",
        ]);
        expect(rows[head + 1]).toEqual([
            "Quỹ chung",
            1_000_000,
            3_000_000,
            500_000,
            0,
            200_000,
            3_300_000,
        ]);
        expect(rows[head + 2][0]).toBe("Missions (archived)");
        expect(rows[head + 3]).toEqual([
            "All funds",
            1_000_000,
            3_100_000,
            500_000,
            200_000,
            200_000,
            3_600_000,
        ]);
        expect(typeof rows[head + 3][6]).toBe("number");
        expect(
            rows.some((r) => r[0] === "No category" && r[1] === 500_000),
        ).toBe(true);
        expect(rows.some((r) => r[0] === "2026-11" && r[1] === 0)).toBe(true);
        const voided = rows.find((r) => r[5] === "Duplicate");
        expect(voided?.[3]).toBe(500_000);
    });

    it("writes the expenses of a quarter with their total", async () => {
        const labels: ExpenseLabels = {
            date: "Ngày",
            fund: "Quỹ",
            category: "Loại",
            account: "Tài khoản",
            description: "Nội dung",
            amount: "Số tiền",
            total: "Tổng",
            noCategory: "Chưa phân loại",
            none: "Không có",
        };
        const data = expensesSheet(
            [
                {
                    date: "2026-10-05",
                    fund: "Quỹ chung",
                    category: "Điện nước",
                    account: "Cash box (fake)",
                    description: "Tiền điện (giả)",
                    amount: 1_250_000,
                },
                {
                    date: "2026-11-20",
                    fund: "Quỹ chung",
                    category: null,
                    account: "Main account (fake)",
                    description: "Sửa loa (giả)",
                    amount: 750_000,
                },
            ],
            header,
            labels,
        );
        const buffer = await writeExcelFile(data).toBuffer();
        const rows = (await readSheet(new Uint8Array(buffer), {
            worker: false,
        })) as unknown[][];
        const head = rows.findIndex((r) => r[0] === "Ngày");
        expect(rows[head + 1][0]).toBeInstanceOf(Date);
        expect(rows[head + 1].slice(1)).toEqual([
            "Quỹ chung",
            "Điện nước",
            "Cash box (fake)",
            "Tiền điện (giả)",
            1_250_000,
        ]);
        expect(rows[head + 2][2]).toBe("Chưa phân loại");
        expect(rows[head + 3][0]).toBe("Tổng");
        expect(rows[head + 3][5]).toBe(2_000_000);
    });
});
