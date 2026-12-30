import type { SizeLike, wxSize } from './geometry';
import type { wxStaticBox } from './controls';
import { wxObject, wxWindow } from './windows';

type Cell = readonly [row: number, col: number];
type Span = readonly [rowSpan: number, colSpan: number];

declare class SizerBase extends wxObject {
    AddSpacer(size: number): void;
    AddStretchSpacer(proportion?: number): void;
    /** Removes a window from the sizer, without destroying it. */
    Detach(window: wxWindow): boolean;
    /** Removes everything, and deletes the sizers inside this one. */
    Clear(deleteWindows?: boolean): void;
    ShowItems(show?: boolean): void;
    SetMinSize(size: SizeLike): void;
    GetMinSize(): wxSize;
    Layout(): void;
    /** Resizes the window to the best size, and returns it. */
    Fit(window: wxWindow): wxSize;
}

/** A sizer has one owner, a window or another sizer. */
export class wxSizer extends SizerBase {
    protected constructor(...args: never[]);
    Add(item: wxWindow | AnySizer, proportion?: number, flag?: number, border?: number): void;
}

/** wxGridBagSizer is apart, because its Add() takes other arguments. */
export type AnySizer = wxSizer | wxGridBagSizer;

export class wxBoxSizer extends wxSizer {
    /** Takes wxHORIZONTAL or wxVERTICAL. */
    constructor(orientation: number);
}

export class wxStaticBoxSizer extends wxSizer {
    constructor(orientation: number, parent: wxWindow, label?: string);
    /** The parent for the controls inside the box. */
    GetStaticBox(): wxStaticBox;
}

export class wxWrapSizer extends wxSizer {
    constructor(orientation: number, flags?: number);
}

export class wxGridSizer extends wxSizer {
    constructor(rows: number, cols: number, vgap?: number, hgap?: number);
}

export class wxFlexGridSizer extends wxGridSizer {
    AddGrowableCol(col: number, proportion?: number): void;
    AddGrowableRow(row: number, proportion?: number): void;
}

export class wxGridBagSizer extends SizerBase {
    constructor(vgap?: number, hgap?: number);
    /** Adds a wxWindow or a wxSizer at [row, col], over [rowSpan, colSpan] cells. */
    Add(item: wxWindow | AnySizer, position: Cell, span?: Span | null, flag?: number, border?: number): void;
    AddGrowableCol(col: number, proportion?: number): void;
    AddGrowableRow(row: number, proportion?: number): void;
}

export {};
