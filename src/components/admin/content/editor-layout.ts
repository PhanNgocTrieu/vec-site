// Two columns for content forms (owner's design, 2026-12-18): the text on the left in a
// card, the settings (kind, image, publishing, save) in a card on the right that stays in
// view on wide screens. One column on phones, settings last.
export const EDITOR_GRID =
    "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]";
export const EDITOR_MAIN =
    "border-line bg-surface rounded-card flex min-w-0 flex-col gap-5 border p-4 md:p-6";
export const EDITOR_SIDE =
    "border-line bg-surface rounded-card flex min-w-0 flex-col gap-5 border p-4 md:p-6 lg:sticky lg:top-4";
