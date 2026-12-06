// 002 T002, spike S1: compares our VietQR builder with a real code made by a bank app.
// Run on your machine only (never in CI):
//   pnpm check:vietqr-reference [image.png]   (default: private/vietqr-reference.png)
// The image holds a real account, so it stays in private/ (git-ignored) and this script never
// prints the account number: only whether the codes match, and which fields differ.
// It also writes private/vietqr-test-with-note.png: the same account with a transfer note,
// to scan with a bank app.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import QRCode from "qrcode";
import { buildVietQr, parseVietQr } from "../src/lib/vietqr.ts";

const path = process.argv[2] ?? "private/vietqr-reference.png";
if (!existsSync(path)) {
    console.error(`No ${path}: put a QR image from your bank app there first.`);
    process.exit(1);
}

const png = PNG.sync.read(readFileSync(path));
const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
if (!code) {
    console.error("No QR code found in the image.");
    process.exit(1);
}

const reference = parseVietQr(code.data);
console.log(
    `Reference: checksum OK, bank BIN ${reference.bin}, account of ${reference.accountNumber.length} characters, ` +
        `note ${reference.note === null ? "none" : `${reference.note.length} characters`}, ` +
        `fields ${Object.keys(reference.fields).sort().join(" ")}`,
);

// The account fields must match exactly. Field 62 (extra data) differs by design: a bank app
// may add its own reference there; we put only the transfer note. 63 is the checksum.
const ours = parseVietQr(
    buildVietQr({ bin: reference.bin, accountNumber: reference.accountNumber }),
).fields;
const ids = new Set([...Object.keys(ours), ...Object.keys(reference.fields)]);
const core = ["00", "01", "38", "53", "58"];
const differ = [...ids]
    .filter((id) => ours[id] !== reference.fields[id])
    .sort();
const coreDiffer = differ.filter((id) => core.includes(id));
if (coreDiffer.length === 0) {
    console.log(
        `MATCH: fields ${core.join(" ")} are identical to the bank's code.` +
            (differ.length
                ? ` Expected differences only: ${differ.join(" ")}.`
                : ""),
    );
} else {
    console.log(
        `DIFFERENT fields: ${coreDiffer.join(" ")} (values not printed).`,
    );
    for (const id of coreDiffer) {
        console.log(
            `  ${id}: ours ${ours[id]?.length ?? "absent"} chars, bank ${reference.fields[id]?.length ?? "absent"} chars`,
        );
    }
    process.exitCode = 1;
}

const withNote = buildVietQr({
    bin: reference.bin,
    accountNumber: reference.accountNumber,
    note: "VEC TEST QR",
});
writeFileSync(
    "private/vietqr-test-with-note.png",
    await QRCode.toBuffer(withNote, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 480,
    }),
);
console.log(
    'Wrote private/vietqr-test-with-note.png: scan it in a bank app; it should fill the same account and the note "VEC TEST QR", with no amount.',
);
