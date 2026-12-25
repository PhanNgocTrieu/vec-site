import type { TaskStatus } from "@/lib/plans/progress";

type Named = { name_en: string | null; name_vi: string | null };

export type Choice = { value: string; label: string };

/** Who a task or a program frame row can be given to, besides a typed name. */
export type PicOptions = {
    departments: Choice[];
    cellGroups: Choice[];
    members: Choice[];
};

export type TaskView = {
    id: string;
    title: string;
    /** "yyyy-mm-dd" or "". */
    deadline: string;
    status: TaskStatus;
    notes: string;
    /** See `picSchema`. */
    pic: string;
    picName: string | null;
    /** The account of the PIC member, who then works on the task. */
    picProfileId: string | null;
    subtasks: {
        id: string;
        title: string;
        assigneeId: string;
        assigneeName: string | null;
        status: TaskStatus;
    }[];
};

type PicRow = {
    pic_group_id: string | null;
    pic_person_id: string | null;
    pic_other: string | null;
    groups: Named | null;
    people: { full_name: string } | null;
};

export const groupName = (g: Named, locale: string) =>
    (locale === "vi" ? g.name_vi || g.name_en : g.name_en || g.name_vi) ?? "";

export function picValue(r: PicRow) {
    if (r.pic_group_id) return `g:${r.pic_group_id}`;
    if (r.pic_person_id) return `p:${r.pic_person_id}`;
    return r.pic_other ? `o:${r.pic_other}` : "";
}

export function picName(r: PicRow, locale: string): string | null {
    if (r.groups) return groupName(r.groups, locale);
    return r.people?.full_name ?? r.pic_other;
}
