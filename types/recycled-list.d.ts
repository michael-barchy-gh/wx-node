import type { PointLike, SizeLike } from './geometry';
import { wxScrolledWindow } from './containers';
import type { wxWindow } from './windows';

export interface wxRecycledListOptions<Row extends wxWindow = wxWindow, Type = unknown> {
    /** Makes a row, whose parent is the list. */
    createRow(list: wxRecycledList, type: Type): Row;
    /** Shows an item in a new or reused row. */
    bindRow(row: Row, index: number): void;
    /** In pixels. Without it, each row is as high as its content needs. */
    rowHeight?: number | ((index: number) => number);
    /** In pixels, without rowHeight: the height of the rows not shown yet. */
    estimatedRowHeight?: number;
    count?: number;
    /** Rows are only reused for the same type. */
    rowType?(index: number): Type;
    /** Called when the visible rows change. */
    onVisibleRows?(first: number, last: number): void;
    /** In pixels. */
    scrollStep?: number;
}

/** A scrolled list which only has windows for its visible rows, and reuses them while scrolling. */
export class wxRecycledList<Row extends wxWindow = wxWindow, Type = unknown> extends wxScrolledWindow {
    constructor(
        parent: wxWindow,
        id: number | null | undefined,
        pos: PointLike | undefined,
        size: SizeLike | undefined,
        options: wxRecycledListOptions<Row, Type>,
    );
    GetRowCount(): number;
    /** Changes the number of rows, and shows the visible ones again. */
    SetRowCount(count: number): void;
    /** Calls bindRow() again for the visible rows, after their items have changed. */
    RefreshRows(first?: number, last?: number): void;
    /** Scrolls so that this row is at the top, or as near as possible. */
    ScrollToRow(index: number): void;
    /** The first and last visible rows, or null if there is none. */
    GetVisibleRows(): [first: number, last: number] | null;
    /** The index now shown by a row, or by a window inside it: -1 if there is none. */
    GetRowIndex(window: wxWindow): number;
    /** The row showing this index, or null if it is not visible. */
    GetRow(index: number): Row | null;
}
