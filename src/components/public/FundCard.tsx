import { getTranslations } from "next-intl/server";
import type { Fund } from "@/content/giving";
import { buildVietQr } from "@/lib/vietqr";
import { vietQrDataUrl } from "@/lib/vietqr-image";
import { CopyButton } from "./CopyButton";

/** Made once at build time (Cache Components: the PNG encoder is async work). */
async function qrImage(payload: string): Promise<string> {
    "use cache";
    return vietQrDataUrl(payload);
}

/**
 * One giving fund (002 US4): its VietQR code (made at build time) and the same details as
 * text, so people can check what their banking app filled in, or type it by hand.
 */
export async function FundCard({ fund }: { fund: Fund }) {
    const t = await getTranslations("Give");
    const name = t(`funds.${fund.id}.name`);
    const description = t.has(`funds.${fund.id}.description`)
        ? t(`funds.${fund.id}.description`)
        : null;
    const qr = await qrImage(
        buildVietQr({
            bin: fund.bankBin,
            accountNumber: fund.accountNumber,
            note: fund.transferNote,
        }),
    );
    const rows = [
        { key: "bank", label: t("bank"), value: fund.bankName, copy: false },
        {
            key: "account",
            label: t("accountNumber"),
            value: fund.accountNumber,
            copy: true,
        },
        {
            key: "holder",
            label: t("accountHolder"),
            value: fund.accountHolder,
            copy: false,
        },
        {
            key: "note",
            label: t("transferNote"),
            value: fund.transferNote,
            copy: true,
        },
    ];
    const headingId = `fund-${fund.id}`;

    return (
        <section
            aria-labelledby={headingId}
            data-fund={fund.id}
            className="flex flex-col gap-4 rounded-xl border p-5 sm:flex-row sm:items-start"
        >
            <div className="flex shrink-0 flex-col items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- a data URI made at build time */}
                <img
                    src={qr}
                    alt={t("qrAlt", { fund: name })}
                    width={200}
                    height={200}
                    className="rounded-md bg-white"
                />
                <a
                    href={qr}
                    download={`vietqr-${fund.id}.png`}
                    className="text-brand-navy text-sm font-medium underline underline-offset-4"
                >
                    {t("downloadQr")}
                </a>
            </div>
            <div className="flex min-w-0 flex-col gap-3">
                <h2
                    id={headingId}
                    className="font-heading text-brand-navy text-xl font-semibold"
                >
                    {name}
                </h2>
                {description && <p>{description}</p>}
                <dl className="flex flex-col gap-2">
                    {rows.map((row) => (
                        <div key={row.key} data-field={row.key}>
                            <dt className="text-muted-foreground text-sm">
                                {row.label}
                            </dt>
                            <dd className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span className="text-base font-semibold tracking-wide break-all tabular-nums">
                                    {row.value}
                                </span>
                                {row.copy && (
                                    <CopyButton
                                        value={row.value}
                                        label={row.label}
                                    />
                                )}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    );
}
