import QRCode from "qrcode";

/**
 * A VietQR payload as a PNG data URI (002 plan D5): made at build time, so the page stays
 * static, and a PNG so people can save it on their phone. Black on white, as bank apps expect.
 */
export function vietQrDataUrl(payload: string): Promise<string> {
    return QRCode.toDataURL(payload, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 480,
    });
}
