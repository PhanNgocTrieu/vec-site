// Seats and the waiting list (005 plan D12), as the database counts them
// (event_seats_taken(), promote_registration()): pure, for the event page.

export type RegistrationStatus = "registered" | "waitlisted" | "cancelled";

export type SeatRow = {
    id: string;
    status: RegistrationStatus;
    guests: number;
    createdAt: string;
};

/** Seats held: each registration that holds one, with its guests. */
export const seatsTaken = (rows: SeatRow[]) =>
    rows
        .filter((r) => r.status === "registered")
        .reduce((n, r) => n + 1 + r.guests, 0);

/** The first on the waiting list, by the moment they registered. */
export function firstWaitlisted(rows: SeatRow[]): SeatRow | undefined {
    return rows
        .filter((r) => r.status === "waitlisted")
        .sort(
            (a, b) =>
                a.createdAt.localeCompare(b.createdAt) ||
                a.id.localeCompare(b.id),
        )[0];
}

/** Whether the first on the waiting list fits in the seats left. */
export function canPromote(rows: SeatRow[], capacity: number | null): boolean {
    const first = firstWaitlisted(rows);
    if (!first) return false;
    return capacity === null || seatsTaken(rows) + 1 + first.guests <= capacity;
}
