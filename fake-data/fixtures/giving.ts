// Fake giving funds for tests (002 T002, T006). The account numbers are obviously fake; the
// BINs are real NAPAS bank ids so the codes have a valid shape. Never shown in production
// (002 plan S2).
import type { Fund } from "../../src/content/giving.ts";

export const fakeFunds: Fund[] = [
    {
        id: "self-support",
        bankBin: "970422",
        bankName: "MB Bank",
        accountNumber: "0000000001",
        accountHolder: "VISION FAKE CHURCH",
        transferNote: "QUY TU TRI",
    },
    {
        id: "missions",
        bankBin: "970436",
        bankName: "Vietcombank",
        accountNumber: "0000000002",
        accountHolder: "VISION FAKE CHURCH",
        transferNote: "TRUYEN GIAO",
    },
];
