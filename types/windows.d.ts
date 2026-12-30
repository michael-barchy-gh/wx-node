import type { wxEvent, wxEventType } from './events';
import type { Colour, PointLike, SizeLike, wxPoint, wxSize } from './geometry';
import type { wxFont } from './graphics';
import type { wxMenu, wxMenuBar } from './menus';
import type { AnySizer } from './sizers';
import type { wxToolBar } from './controls';

export class wxObject {
    /** The index of the object in the arrays of the addon. Not the id given by GetId(). */
    readonly id: number;
    protected constructor(...args: never[]);
}

export class wxWindow extends wxObject {
    constructor(parent: wxWindow, id?: number | null, pos?: PointLike, size?: SizeLike, style?: number);

    /** False once the C++ window is destroyed: using it then throws. */
    IsAlive(): boolean;
    GetClassName(): string;
    GetId(): number;
    GetParent(): wxWindow | null;
    GetChildren(): wxWindow[];
    FindWindow(id: number): wxWindow | null;

    /**
     * Calls handler(event) for events of this type, optionally only those from the
     * control or menu item `id` (or from a wxWindow), or from the range id..lastId.
     * As in wxWidgets, call event.Skip() to let the default processing happen too.
     */
    Bind<E extends wxEvent>(
        type: wxEventType<E>,
        handler: (this: this, event: E) => void,
        id?: number | wxWindow,
        lastId?: number,
    ): void;
    /** Undoes a Bind() made with the same arguments. Returns false if there is none. */
    Unbind<E extends wxEvent>(
        type: wxEventType<E>,
        handler: (this: this, event: E) => void,
        id?: number | wxWindow,
        lastId?: number,
    ): boolean;

    Show(show?: boolean): boolean;
    Hide(): boolean;
    IsShown(): boolean;
    /**
     * Takes a wxSHOW_EFFECT_ constant, and a duration in milliseconds.
     * On Windows, wxSHOW_EFFECT_BLEND only works on top level windows: others have no effect.
     */
    ShowWithEffect(effect: number, timeout?: number): boolean;
    HideWithEffect(effect: number, timeout?: number): boolean;
    Enable(enable?: boolean): boolean;
    Disable(): boolean;
    IsEnabled(): boolean;
    /** Returns false if a wxEVT_CLOSE_WINDOW handler refused. */
    Close(force?: boolean): boolean;
    /**
     * In an event handler, only hides the window: it is destroyed just after the handler. A wxFrame or a
     * wxDialog always waits for the main loop.
     */
    Destroy(): boolean;

    SetLabel(label: string): void;
    GetLabel(): string;
    SetName(name: string): void;
    GetName(): string;
    SetToolTip(text: string): void;

    SetSize(size: SizeLike): void;
    GetSize(): wxSize;
    SetClientSize(size: SizeLike): void;
    GetClientSize(): wxSize;
    GetBestSize(): wxSize;
    /** The size given to SetMinSize(), completed by GetBestSize(). */
    GetEffectiveMinSize(): wxSize;
    SetMinSize(size: SizeLike): void;
    SetMaxSize(size: SizeLike): void;
    SetPosition(position: PointLike): void;
    GetPosition(): wxPoint;
    ClientToScreen(point: PointLike): wxPoint;
    ScreenToClient(point: PointLike): wxPoint;
    GetTextExtent(text: string): wxSize;
    /** Converts device independent pixels to pixels, for high DPI screens. */
    FromDIP(value: number): number;

    /** The window, or null, becomes the owner of the sizer. */
    SetSizer(sizer: AnySizer | null): void;
    SetSizerAndFit(sizer: AnySizer): void;
    Fit(): void;
    Layout(): boolean;
    /** Takes wxHORIZONTAL, wxVERTICAL or wxBOTH. */
    Centre(direction?: number): void;
    Raise(): void;
    Refresh(): void;
    Update(): void;
    Freeze(): void;
    Thaw(): void;
    SetFocus(): void;
    HasFocus(): boolean;
    /**
     * Receives all the mouse events until ReleaseMouse(), even outside of the window. The system can end it
     * earlier: wxEVT_MOUSE_CAPTURE_LOST tells it.
     */
    CaptureMouse(): void;
    /** Throws if this window does not have the mouse: see HasCapture(). */
    ReleaseMouse(): void;
    HasCapture(): boolean;

    SetFont(font: wxFont): boolean;
    GetFont(): wxFont;
    SetBackgroundColour(colour: Colour): boolean;
    GetBackgroundColour(): Colour;
    SetForegroundColour(colour: Colour): boolean;
    GetForegroundColour(): Colour;
    /** Takes a wxBG_STYLE_ constant: wxBG_STYLE_PAINT if a wxEVT_PAINT handler paints everything. */
    SetBackgroundStyle(style: number): boolean;
    /** Takes an alpha from 0 to 255. Returns false where the platform cannot do it. */
    SetTransparent(alpha: number): boolean;
    GetWindowStyleFlag(): number;
    SetWindowStyleFlag(style: number): void;
    /** Takes a wxCURSOR_ constant. */
    SetCursor(cursor: number): boolean;
    /** Takes the wxTOUCH_ gestures to receive. */
    EnableTouchEvents(gestures: number): boolean;
    PopupMenu(menu: wxMenu, position?: PointLike): boolean;
}

export class wxTopLevelWindow extends wxWindow {
    protected constructor(...args: never[]);
    SetTitle(title: string): void;
    GetTitle(): string;
    Maximize(maximize?: boolean): void;
    IsMaximized(): boolean;
    Iconize(iconize?: boolean): void;
    IsIconized(): boolean;
    ShowFullScreen(show?: boolean): boolean;
    IsActive(): boolean;
}

export class wxFrame extends wxTopLevelWindow {
    constructor(
        parent: wxWindow | null,
        id?: number | null,
        title?: string | null,
        pos?: PointLike,
        size?: SizeLike,
        style?: number,
    );
    SetMenuBar(menuBar: wxMenuBar): void;
    GetMenuBar(): wxMenuBar | null;
    CreateStatusBar(fields?: number): wxStatusBar;
    GetStatusBar(): wxStatusBar | null;
    SetStatusText(text: string, field?: number): void;
    CreateToolBar(style?: number, id?: number): wxToolBar;
    GetToolBar(): wxToolBar | null;
}

export class wxStatusBar extends wxWindow {
    private constructor();
    SetStatusText(text: string, field?: number): void;
    GetStatusText(field?: number): string;
}

export class wxPanel extends wxWindow {}
