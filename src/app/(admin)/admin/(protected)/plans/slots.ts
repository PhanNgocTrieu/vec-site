/** Rows grouped by time slot: a row with `sameSlot` joins the slot of the row above. */
export function timeSlots<T extends { sameSlot: boolean }>(items: T[]): T[][] {
    const slots: T[][] = [];
    for (const item of items) {
        const last = slots.at(-1);
        if (item.sameSlot && last) last.push(item);
        else slots.push([item]);
    }
    return slots;
}
