import { describe, expect, it } from "vitest";
import {
    checkFinanceFile,
    MAX_FINANCE_FILE_BYTES,
    sniffFinanceFileType,
    transactionFilePath,
} from "@/lib/finance/files";

const bytes = (...b: number[]) => new Uint8Array(b);
const pdf = new TextEncoder().encode("%PDF-1.7");
const png = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const jpg = bytes(0xff, 0xd8, 0xff, 0xe0);
const id = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("finance files (006 D15)", () => {
    it("tells PDF, PNG and JPEG from their first bytes", () => {
        expect(sniffFinanceFileType(pdf)).toBe("pdf");
        expect(sniffFinanceFileType(png)).toBe("png");
        expect(sniffFinanceFileType(jpg)).toBe("jpg");
    });

    it("refuses anything else, whatever its name says", () => {
        expect(
            sniffFinanceFileType(new TextEncoder().encode("PK\x03\x04")),
        ).toBeNull();
        expect(
            sniffFinanceFileType(new TextEncoder().encode("<html>")),
        ).toBeNull();
        expect(sniffFinanceFileType(bytes(0xff, 0xd8))).toBeNull();
        expect(sniffFinanceFileType(bytes())).toBeNull();
    });

    it("checks emptiness and the 10 MB limit before the type", () => {
        expect(checkFinanceFile(0, pdf)).toEqual({ problem: "empty" });
        expect(checkFinanceFile(MAX_FINANCE_FILE_BYTES + 1, pdf)).toEqual({
            problem: "tooLarge",
        });
        expect(checkFinanceFile(MAX_FINANCE_FILE_BYTES, pdf)).toEqual({
            type: "pdf",
        });
        expect(checkFinanceFile(10, bytes(1, 2, 3))).toEqual({
            problem: "wrongType",
        });
    });

    it("builds paths in the transaction's folder from ids only", () => {
        expect(transactionFilePath(id, id, "png")).toBe(
            `transactions/${id}/${id}.png`,
        );
        expect(() => transactionFilePath("../x", id, "pdf")).toThrow();
        expect(() => transactionFilePath(id, "a/b", "pdf")).toThrow();
    });
});
