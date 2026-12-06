// VietQR payloads (002 plan 4.2): the EMVCo QR format that NAPAS uses for bank transfers in
// Vietnam. A static code for a transfer to an account, with an optional pre-filled transfer
// note and no amount, so the giver types the amount in their bank app.
// Built here, at build time, so no third-party service sees the visitors (plan D5).

/** NAPAS's application id in field 38.00. */
const NAPAS_GUID = "A000000727";
/** Field 38.02: transfer to an account (not to a card). */
const SERVICE_TO_ACCOUNT = "QRIBFTTA";

export type VietQrInput = {
    /** NAPAS bank identification number, 6 digits. */
    bin: string;
    accountNumber: string;
    /** Transfer note (field 62.08); ASCII only. Omit for none. */
    note?: string;
};

export type VietQrData = Required<
    Pick<VietQrInput, "bin" | "accountNumber">
> & {
    note: string | null;
    /** Every top-level field, for comparing with a code from a bank app. */
    fields: Record<string, string>;
};

function tlv(id: string, value: string): string {
    if (value.length > 99) throw new Error(`VietQR field ${id} is too long`);
    return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as EMVCo field 63 requires. */
export function crc16(text: string): string {
    let crc = 0xffff;
    for (const byte of new TextEncoder().encode(text)) {
        crc ^= byte << 8;
        for (let i = 0; i < 8; i++) {
            crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
            crc &= 0xffff;
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildVietQr({ bin, accountNumber, note }: VietQrInput): string {
    if (!/^\d{6}$/.test(bin)) throw new Error("The bank BIN must be 6 digits");
    // Digits, or capitals and digits: some banks (MB) let people name their account.
    if (!/^[A-Z0-9]{1,19}$/.test(accountNumber)) {
        throw new Error("The account must be 1 to 19 capitals or digits");
    }
    if (note !== undefined && !/^[\x20-\x7E]{1,25}$/.test(note)) {
        throw new Error("The transfer note must be 1 to 25 ASCII characters");
    }
    const payload =
        tlv("00", "01") + // payload format indicator
        tlv("01", "11") + // static QR: the same code for every transfer
        tlv(
            "38",
            tlv("00", NAPAS_GUID) +
                tlv("01", tlv("00", bin) + tlv("01", accountNumber)) +
                tlv("02", SERVICE_TO_ACCOUNT),
        ) +
        tlv("53", "704") + // currency: VND
        tlv("58", "VN") +
        (note ? tlv("62", tlv("08", note)) : "") +
        "6304";
    return payload + crc16(payload);
}

/** Splits EMVCo fields: "0002AB0102CD" → { "00": "AB", "01": "CD" }. */
export function parseTlv(text: string): Record<string, string> {
    const fields: Record<string, string> = {};
    let i = 0;
    while (i < text.length) {
        const id = text.slice(i, i + 2);
        const length = Number(text.slice(i + 2, i + 4));
        if (id.length < 2 || !Number.isInteger(length)) {
            throw new Error("Not a VietQR payload");
        }
        const value = text.slice(i + 4, i + 4 + length);
        if (value.length !== length) throw new Error("Not a VietQR payload");
        fields[id] = value;
        i += 4 + length;
    }
    return fields;
}

/** Reads a VietQR payload back (for tests and for checking a bank's code). Checks the CRC. */
export function parseVietQr(payload: string): VietQrData {
    const body = payload.slice(0, -4);
    if (!body.endsWith("6304") || crc16(body) !== payload.slice(-4)) {
        throw new Error("The VietQR checksum does not match");
    }
    const fields = parseTlv(payload);
    const merchant = parseTlv(fields["38"] ?? "");
    if (merchant["00"] !== NAPAS_GUID)
        throw new Error("Not a NAPAS VietQR code");
    const beneficiary = parseTlv(merchant["01"] ?? "");
    const extra = fields["62"] ? parseTlv(fields["62"]) : {};
    return {
        bin: beneficiary["00"] ?? "",
        accountNumber: beneficiary["01"] ?? "",
        note: extra["08"] ?? null,
        fields,
    };
}
