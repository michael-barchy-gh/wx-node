import type { PointLike, SizeLike, wxPoint, wxSize } from './geometry';
import type { wxBitmap } from './graphics';
import { wxPanel, wxWindow } from './windows';

export class wxScrolledWindow extends wxPanel {
    /** In pixels per scroll step, 0 to disable a direction. */
    SetScrollRate(x: number, y: number): void;
    SetVirtualSize(size: SizeLike): void;
    GetVirtualSize(): wxSize;
    /** Sets the virtual size from the sizer. */
    FitInside(): void;
    /** Takes a position in scroll steps, where -1 means no change. */
    Scroll(position: PointLike): void;
    /** In scroll steps. */
    GetViewStart(): wxPoint;
    /** Takes wxSHOW_SB_ constants. */
    ShowScrollbars(horizontal: number, vertical: number): void;
}

export class wxHtmlWindow extends wxScrolledWindow {
    SetPage(html: string): boolean;
    AppendToPage(html: string): boolean;
    ToText(): string;
}

export class wxSplitterWindow extends wxWindow {
    SplitVertically(left: wxWindow, right: wxWindow, sashPosition?: number): boolean;
    SplitHorizontally(top: wxWindow, bottom: wxWindow, sashPosition?: number): boolean;
    /** Hides this pane, or the second one. */
    Unsplit(pane?: wxWindow | null): boolean;
    IsSplit(): boolean;
    SetSashPosition(position: number): void;
    GetSashPosition(): number;
    SetMinimumPaneSize(size: number): void;
    /** The share of the extra space given to the first pane, from 0 to 1. */
    SetSashGravity(gravity: number): void;
}

export class wxBookCtrlBase extends wxWindow {
    protected constructor(...args: never[]);
    AddPage(page: wxWindow, text?: string, select?: boolean, imageIndex?: number): boolean;
    DeletePage(page: number): boolean;
    GetPage(page: number): wxWindow;
    GetPageCount(): number;
    SetPageText(page: number, text: string): boolean;
    GetPageText(page: number): string;
    /** Sets the bitmaps used by AddPage() and SetPageImage(). */
    SetImages(bitmaps: readonly wxBitmap[]): void;
    /** Takes an index in the array given to SetImages(), or -1 for none. */
    SetPageImage(page: number, imageIndex: number): boolean;
    /** Returns the previous page. */
    SetSelection(page: number): number;
    GetSelection(): number;
    /** Like SetSelection(), but without events. */
    ChangeSelection(page: number): number;
}

export class wxNotebook extends wxBookCtrlBase {
    constructor(parent: wxWindow, id?: number | null, pos?: PointLike, size?: SizeLike, style?: number);
}

/** A book without tabs. */
export class wxSimplebook extends wxBookCtrlBase {
    constructor(parent: wxWindow, id?: number | null, pos?: PointLike, size?: SizeLike, style?: number);
    /** Takes wxSHOW_EFFECT_ constants, and a duration in milliseconds. No wxSHOW_EFFECT_BLEND on Windows. */
    SetEffects(showEffect: number, hideEffect?: number, timeout?: number): void;
}
