// FAKE DATA ONLY. Mirrors fake-data/seed/01-users.sql: keep both in sync. Some accounts
// keep the names of former responsibilities (treasurer, secretary...): they now hold
// only their position.
import { fakeEmail } from "./emails";

export type Position =
    "pastoral_team" | "core_team_leader" | "deacon" | "leader" | "staff";
/** Only System admin is left (spec-structure.md section 4). */
export type Responsibility = "system_admin";

export type FakeUser = {
    id: string;
    email: string;
    fullName: string;
    position: Position;
    responsibilities: Responsibility[];
    status: "invited" | "active" | "disabled";
    locale: "en" | "vi";
};

function user(
    n: number,
    localPart: string,
    fullName: string,
    position: Position,
    responsibilities: Responsibility[] = [],
    status: FakeUser["status"] = "active",
    locale: FakeUser["locale"] = "en",
): FakeUser {
    const id = `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;
    return {
        id,
        email: fakeEmail(localPart),
        fullName,
        position,
        responsibilities,
        status,
        locale,
    };
}

export const fakeUsers = {
    pastoral: user(1, "pastoral", "Fake Pastoral Team", "pastoral_team"),
    deacon: user(2, "deacon", "Fake Deacon", "deacon", [], "active", "vi"),
    leader: user(3, "leader", "Fake Leader", "leader"),
    staffNoResponsibility: user(
        4,
        "staff",
        "Fake Staff No Responsibility",
        "staff",
    ),
    treasurer: user(
        5,
        "treasurer",
        "Fake Treasurer",
        "leader",
        [],
        "active",
        "vi",
    ),
    secretary: user(6, "secretary", "Fake Secretary", "staff"),
    media: user(7, "media", "Fake Media", "staff"),
    counter: user(
        8,
        "counter",
        "Fake Offering Counter",
        "staff",
        [],
        "active",
        "vi",
    ),
    sysadmin: user(9, "sysadmin", "Fake System Admin", "staff", [
        "system_admin",
    ]),
    multi: user(10, "multi", "Fake Media And Counter", "staff"),
    disabled: user(
        11,
        "disabled",
        "Fake Disabled Deacon",
        "deacon",
        [],
        "disabled",
    ),
    invited: user(
        12,
        "invited",
        "Fake Invited Leader",
        "leader",
        [],
        "invited",
    ),
    // Linked to Võ Văn Dũng (03-members.sql).
    coreLeader: user(
        13,
        "coreleader",
        "Fake Core Team Leader",
        "core_team_leader",
    ),
} satisfies Record<string, FakeUser>;
