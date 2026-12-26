/** Whether two typed names are the same, ignoring case and outer spaces. */
export const sameName = (a: string, b: string) =>
    a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
