/**
 * The ledger's arithmetic (006 plan D2, D3), as finance_signed_amount() does it in the
 * database: income, opening balances and transfers in add; expenses and transfers out
 * take away. Voided rows never count.
 */

export type LedgerKind =
    "income" | "expense" | "opening" | "transfer_out" | "transfer_in";

export const LEDGER_KINDS: readonly LedgerKind[] = [
    "income",
    "expense",
    "opening",
    "transfer_out",
    "transfer_in",
];

export function signedAmount(kind: string, amount: number): number {
    return ["income", "opening", "transfer_in"].includes(kind)
        ? amount
        : -amount;
}

type Row = {
    kind: string;
    amount: number;
    voided_at?: string | null;
};

/** The sum of the rows that are not voided, grouped by `key`. */
export function balancesBy<T extends Row>(
    rows: T[],
    key: (row: T) => string,
): Map<string, number> {
    const out = new Map<string, number>();
    for (const r of rows) {
        if (r.voided_at) continue;
        const k = key(r);
        out.set(k, (out.get(k) ?? 0) + signedAmount(r.kind, r.amount));
    }
    return out;
}

/** "YYYY-MM" from a month search parameter, or the fallback when it is not one. */
export function monthParam(
    value: string | string[] | undefined,
    fallback: string,
): string {
    return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
        ? value
        : fallback;
}

/** The month after "YYYY-MM". */
export function nextMonth(month: string): string {
    const [y, m] = month.split("-").map(Number);
    return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}
