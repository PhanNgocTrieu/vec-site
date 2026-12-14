// The Excel file of an event's registrations (005 US4): sheet data for write-excel-file.
// Pure, so it is unit tested; the route handler turns it into a file.

import type { Cell, Row, SheetData } from "write-excel-file/node";

export type ExportRegistration = {
    name: string;
    email: string | null;
    phone: string | null;
    guests: number;
    status: string;
    attended: boolean;
    registeredAt: string;
    answers: Record<string, string>;
};

export type RegistrationLabels = {
    name: string;
    email: string;
    phone: string;
    guests: string;
    status: string;
    attended: string;
    registeredAt: string;
    yes: string;
    no: string;
    none: string;
};

const bold = (value: string): Cell => ({ value, fontWeight: "bold" });

export function registrationColumns(questions: number) {
    return [
        { width: 28 },
        { width: 28 },
        { width: 16 },
        { width: 10 },
        { width: 16 },
        { width: 10 },
        { width: 20 },
        ...Array.from({ length: questions }, () => ({ width: 30 })),
    ];
}

export function registrationsSheet(
    rows: ExportRegistration[],
    header: {
        church: string;
        title: string;
        exportedAt: string;
        exportedBy: string;
    },
    questions: { id: string; label: string }[],
    l: RegistrationLabels,
): SheetData {
    const sheet: Row[] = [
        [{ value: header.church, fontWeight: "bold", fontSize: 14 }],
        [bold(header.title)],
        [header.exportedAt],
        [header.exportedBy],
        [],
        [
            bold(l.name),
            bold(l.email),
            bold(l.phone),
            bold(l.guests),
            bold(l.status),
            bold(l.attended),
            bold(l.registeredAt),
            ...questions.map((q) => bold(q.label)),
        ],
    ];
    if (rows.length === 0) sheet.push([l.none]);
    for (const r of rows) {
        sheet.push([
            { value: r.name },
            { value: r.email ?? "" },
            { value: r.phone ?? "" },
            { value: r.guests, type: Number },
            { value: r.status },
            { value: r.attended ? l.yes : l.no },
            { value: r.registeredAt },
            ...questions.map((q) => ({ value: r.answers[q.id] ?? "" })),
        ]);
    }
    return sheet;
}
