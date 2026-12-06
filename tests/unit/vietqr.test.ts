import jsQR from "jsqr";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { funds, fundsSchema } from "@/content/giving";
import { buildVietQr, crc16, parseTlv, parseVietQr } from "@/lib/vietqr";
import { vietQrDataUrl } from "@/lib/vietqr-image";
import { fakeFunds } from "../../fake-data/fixtures/giving";

/** Decodes a PNG data URI the way a phone camera would read the picture. */
function decodeDataUrl(dataUrl: string): string | null {
    const png = PNG.sync.read(
        Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64"),
    );
    return (
        jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ??
        null
    );
}

describe("crc16 (CRC-16/CCITT-FALSE)", () => {
    it("gives the standard check value", () => {
        expect(crc16("123456789")).toBe("29B1");
    });
});

describe("buildVietQr", () => {
    const input = { bin: "970422", accountNumber: "0000000001" };

    it("builds the NAPAS fields in EMVCo form", () => {
        const body =
            "000201" + // 00 payload format
            "010211" + // 01 static code
            "3854" + // 38 merchant account: NAPAS id, bank and account, to-account service
            "0010A000000727" +
            "01240006970422011000000000010208QRIBFTTA" +
            "5303704" + // 53 currency VND
            "5802VN" + // 58 country
            "62130809DANG HIEN" + // 62 extra data: 08 transfer note
            "6304"; // 63 checksum follows
        expect(buildVietQr({ ...input, note: "DANG HIEN" })).toBe(
            body + crc16(body),
        );
    });

    it("has no amount field, so the giver types the amount", () => {
        expect(parseVietQr(buildVietQr(input)).fields["54"]).toBeUndefined();
    });

    it("leaves out field 62 without a note", () => {
        const data = parseVietQr(buildVietQr(input));
        expect(data.fields["62"]).toBeUndefined();
        expect(data.note).toBeNull();
    });

    it("reads back what it built", () => {
        const data = parseVietQr(
            buildVietQr({
                ...input,
                accountNumber: "VECNAME1234",
                note: "X 1",
            }),
        );
        expect(data).toMatchObject({
            bin: "970422",
            accountNumber: "VECNAME1234",
            note: "X 1",
        });
    });

    it.each([
        ["a short BIN", { bin: "97042" }],
        ["an account with symbols", { accountNumber: "12-34" }],
        ["a note longer than 25 characters", { note: "A".repeat(26) }],
        ["a note with diacritics", { note: "DÂNG HIẾN" }],
    ])("rejects %s", (_, change) => {
        expect(() => buildVietQr({ ...input, ...change })).toThrow();
    });
});

describe("parseVietQr", () => {
    it("rejects a changed payload (checksum)", () => {
        const payload = buildVietQr({
            bin: "970422",
            accountNumber: "1234567",
        });
        expect(() =>
            parseVietQr(payload.replace("1234567", "1234568")),
        ).toThrow(/checksum/);
    });

    it("splits nested fields", () => {
        expect(parseTlv("0002AB0103CDE")).toEqual({ "00": "AB", "01": "CDE" });
    });
});

// 002 spec US4: every code on /give must carry exactly the account and note shown on its card.
describe.each([
    ["fake funds (fake-data/fixtures)", fakeFunds],
    ["real funds (src/content/giving.ts)", funds],
])("QR images of %s", (_, list) => {
    it.each(list.map((f) => [f.id, f]))(
        "%s decodes to its bank, account and note",
        async (_id, fund) => {
            const payload = buildVietQr({
                bin: fund.bankBin,
                accountNumber: fund.accountNumber,
                note: fund.transferNote,
            });
            const decoded = decodeDataUrl(await vietQrDataUrl(payload));
            expect(decoded).toBe(payload);
            expect(parseVietQr(decoded!)).toMatchObject({
                bin: fund.bankBin,
                accountNumber: fund.accountNumber,
                note: fund.transferNote,
            });
        },
    );

    // Keeps the suite non-empty while the real list is still empty.
    it("is a valid list", () => {
        expect(fundsSchema.safeParse(list).success).toBe(true);
    });
});
