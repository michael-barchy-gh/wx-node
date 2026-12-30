import type { PointLike, SizeLike } from './geometry';
import type { wxBitmap } from './graphics';
import { wxWindow } from './windows';

type Id = number | null;

export class wxControl extends wxWindow {
    protected constructor(...args: never[]);
    /** Sets a label with tags such as <b>, <i> and <span foreground="red">. */
    SetLabelMarkup(markup: string): boolean;
}

declare class LabelledControl extends wxControl {
    constructor(parent: wxWindow, id?: Id, label?: string | null, pos?: PointLike, size?: SizeLike, style?: number);
}

declare class PlainControl extends wxControl {
    constructor(parent: wxWindow, id?: Id, pos?: PointLike, size?: SizeLike, style?: number);
}

export class wxButton extends LabelledControl {
    SetDefault(): void;
    /** Takes null for no bitmap, and wxLEFT, wxRIGHT, wxTOP or wxBOTTOM. */
    SetBitmap(bitmap: wxBitmap | null, direction?: number): void;
}

export class wxToggleButton extends LabelledControl {
    GetValue(): boolean;
    SetValue(value: boolean): void;
}

export class wxStaticText extends LabelledControl {
    Wrap(width: number): void;
}

export class wxStaticBox extends LabelledControl {}

export class wxStaticLine extends PlainControl {}

export class wxStaticBitmap extends wxControl {
    static readonly Scale_None: number;
    static readonly Scale_Fill: number;
    static readonly Scale_AspectFit: number;
    static readonly Scale_AspectFill: number;
    constructor(parent: wxWindow, id?: Id, bitmap?: wxBitmap | null, pos?: PointLike, size?: SizeLike, style?: number);
    SetBitmap(bitmap: wxBitmap | null): void;
    SetScaleMode(mode: number): void;
    GetScaleMode(): number;
}

export class wxCheckBox extends LabelledControl {
    GetValue(): boolean;
    SetValue(value: boolean): void;
}

export class wxRadioButton extends LabelledControl {
    GetValue(): boolean;
    SetValue(value: boolean): void;
}

export class wxRadioBox extends wxControl {
    constructor(
        parent: wxWindow,
        id?: Id,
        label?: string | null,
        pos?: PointLike,
        size?: SizeLike,
        choices?: readonly string[],
        majorDimension?: number,
        style?: number,
    );
    GetSelection(): number;
    SetSelection(item: number): void;
    GetStringSelection(): string;
}

export class wxTextCtrl extends LabelledControl {
    GetValue(): string;
    SetValue(value: string): void;
    /** Like SetValue(), but without a wxEVT_TEXT event. */
    ChangeValue(value: string): void;
    SetHint(hint: string): boolean;
    AppendText(text: string): void;
    Clear(): void;
    SetEditable(editable?: boolean): void;
    /** Takes 0 for no limit. */
    SetMaxLength(length: number): void;
    SelectAll(): void;
    GetStringSelection(): string;
}

export class wxSearchCtrl extends LabelledControl {
    GetValue(): string;
    SetValue(value: string): void;
    /** Like SetValue(), but without a wxEVT_TEXT event. */
    ChangeValue(value: string): void;
    SetHint(hint: string): boolean;
    ShowCancelButton(show?: boolean): void;
    ShowSearchButton(show?: boolean): void;
}

declare class ItemsControl extends wxControl {
    /** Returns the index of the last item added. */
    Append(items: string | readonly string[]): number;
    Set(items: readonly string[]): void;
    Clear(): void;
    Delete(item: number): void;
    GetCount(): number;
    GetString(item: number): string;
    GetStrings(): string[];
    /** Returns wxNOT_FOUND if there is none. */
    FindString(text: string): number;
    /** Takes wxNOT_FOUND to select nothing. */
    SetSelection(item: number): void;
    GetSelection(): number;
    GetStringSelection(): string;
}

export class wxChoice extends ItemsControl {
    constructor(
        parent: wxWindow,
        id?: Id,
        pos?: PointLike,
        size?: SizeLike,
        choices?: readonly string[] | null,
        style?: number,
    );
}

export class wxListBox extends ItemsControl {
    constructor(
        parent: wxWindow,
        id?: Id,
        pos?: PointLike,
        size?: SizeLike,
        choices?: readonly string[] | null,
        style?: number,
    );
    /** For the wxLB_MULTIPLE and wxLB_EXTENDED styles. */
    GetSelections(): number[];
}

export class wxComboBox extends ItemsControl {
    constructor(
        parent: wxWindow,
        id?: Id,
        value?: string | null,
        pos?: PointLike,
        size?: SizeLike,
        choices?: readonly string[] | null,
        style?: number,
    );
    GetValue(): string;
    SetValue(value: string): void;
    /** Like SetValue(), but without a wxEVT_TEXT event. */
    ChangeValue(value: string): void;
    SetHint(hint: string): boolean;
}

export class wxSlider extends wxControl {
    constructor(
        parent: wxWindow,
        id?: Id,
        value?: number,
        min?: number,
        max?: number,
        pos?: PointLike,
        size?: SizeLike,
        style?: number,
    );
    GetValue(): number;
    SetValue(value: number): void;
    SetRange(min: number, max: number): void;
}

export class wxGauge extends wxControl {
    constructor(parent: wxWindow, id?: Id, range?: number, pos?: PointLike, size?: SizeLike, style?: number);
    GetValue(): number;
    SetValue(value: number): void;
    GetRange(): number;
    SetRange(range: number): void;
    /** Shows some activity, when the progress is not known. */
    Pulse(): void;
}

export class wxSpinCtrl extends wxControl {
    constructor(
        parent: wxWindow,
        id?: Id,
        value?: string | null,
        pos?: PointLike,
        size?: SizeLike,
        style?: number | null,
        min?: number,
        max?: number,
        initial?: number,
    );
    GetValue(): number;
    SetValue(value: number): void;
    SetRange(min: number, max: number): void;
}

export class wxActivityIndicator extends PlainControl {
    Start(): void;
    Stop(): void;
    IsRunning(): boolean;
}

export class wxDatePickerCtrl extends wxControl {
    constructor(parent: wxWindow, id?: Id, date?: Date | null, pos?: PointLike, size?: SizeLike, style?: number);
    /** Local midnight of the selected day, or null with the wxDP_ALLOWNONE style. */
    GetValue(): Date | null;
    /** Takes null with the wxDP_ALLOWNONE style only. */
    SetValue(date: Date | null): void;
    /** Takes null for no limit. */
    SetRange(min: Date | null, max: Date | null): void;
}

export class wxTimePickerCtrl extends wxControl {
    constructor(parent: wxWindow, id?: Id, date?: Date | null, pos?: PointLike, size?: SizeLike, style?: number);
    GetValue(): Date;
    SetValue(date: Date): void;
    GetTime(): [hour: number, minute: number, second: number];
    SetTime(hour: number, minute: number, second?: number): void;
}

export class wxToolBar extends PlainControl {
    /** Returns the id of the tool, useful with wxID_ANY. The bitmap is only optional with wxTB_NOICONS. */
    AddTool(id: number, label: string, bitmap?: wxBitmap | null, shortHelp?: string, kind?: number): number;
    /** The parent of the control must be the tool bar. */
    AddControl(control: wxControl, label?: string): void;
    AddSeparator(): void;
    AddStretchableSpace(): void;
    /** To be called once the tools are added. */
    Realize(): boolean;
    DeleteTool(id: number): boolean;
    EnableTool(id: number, enable?: boolean): void;
    GetToolEnabled(id: number): boolean;
    ToggleTool(id: number, toggle?: boolean): void;
    GetToolState(id: number): boolean;
}

/** Off by default on Linux: creating one then throws. */
export class wxWebView extends wxControl {
    constructor(parent: wxWindow, id?: Id, url?: string | null, pos?: PointLike, size?: SizeLike);
    LoadURL(url: string): void;
    SetPage(html: string, baseUrl?: string): void;
    GetCurrentURL(): string;
    GetCurrentTitle(): string;
    CanGoBack(): boolean;
    CanGoForward(): boolean;
    GoBack(): void;
    GoForward(): void;
    Reload(): void;
    Stop(): void;
    IsBusy(): boolean;
    /** Runs JavaScript in the page: returns a promise for its result, as a string. */
    RunScriptAsync(script: string): Promise<string>;
    /** The page can then send wxEVT_WEBVIEW_SCRIPT_MESSAGE_RECEIVED events. */
    AddScriptMessageHandler(name: string): boolean;
}

export {};
