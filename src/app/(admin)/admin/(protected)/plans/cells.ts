// The look shared by the lists edited in place (program frames and tasks).

/** A cell of the grid: ruled off from its neighbour on a wide screen. */
export const CELL = "xl:border-line xl:border-r xl:p-1.5";

/**
 * A field that reads as a cell of a table on a wide screen: its border shows only on hover
 * and focus. On a narrow screen it keeps the look of a form field.
 */
export const BARE =
    "text-sm md:text-sm xl:border-transparent xl:bg-transparent xl:shadow-none xl:hover:border-input xl:focus-visible:border-ring dark:xl:bg-transparent";
