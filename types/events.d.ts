import type { wxPoint, wxSize } from './geometry';
import type { wxWindow } from './windows';

declare const eventOf: unique symbol;

/** The type of an event, which determines what its handlers receive. */
export type wxEventType<E extends wxEvent = wxEvent> = number & { readonly [eventOf]: E };

export class wxEvent {
    readonly type: number;
    /** The id of the control or menu item, as given by GetId(). */
    readonly id: number;
    readonly window: wxWindow | null;
    /** Lets other handlers and the default processing see the event. */
    Skip(skip?: boolean): void;
    /** Refuses what the event announces, e.g. closing a window or changing a page. */
    Veto(): void;
    GetEventType(): number;
    GetId(): number;
    GetEventObject(): wxWindow | null;
}

export interface wxCommandEvent extends wxEvent {
    readonly int: number;
    readonly string: string;
    GetInt(): number;
    GetSelection(): number;
    GetString(): string;
    IsChecked(): boolean;
}

export interface wxBookCtrlEvent extends wxCommandEvent {
    readonly selection: number;
    readonly oldSelection: number;
}

export interface wxDateEvent extends wxCommandEvent {
    readonly date: Date | null;
}

export interface wxSplitterEvent extends wxCommandEvent {
    /** Only when the sash moves. */
    readonly sashPosition?: number;
}

export interface wxHtmlLinkEvent extends wxCommandEvent {
    readonly url: string;
}

export interface wxWebViewEvent extends wxCommandEvent {
    readonly url: string;
    readonly target: string;
    /** Only for wxEVT_WEBVIEW_SCRIPT_MESSAGE_RECEIVED, whose message is GetString(). */
    readonly messageHandler?: string;
}

export interface wxKeyboardState {
    readonly controlDown: boolean;
    readonly shiftDown: boolean;
    readonly altDown: boolean;
}

export interface wxKeyEvent extends wxEvent, wxKeyboardState {
    /** A WXK_ constant, or the code of a character. */
    readonly keyCode: number;
    readonly unicodeKey: number;
    readonly position: wxPoint;
    GetKeyCode(): number;
    GetPosition(): wxPoint;
}

export interface wxMouseEvent extends wxEvent, wxKeyboardState {
    readonly position: wxPoint;
    readonly button: number;
    readonly wheelRotation: number;
    GetPosition(): wxPoint;
}

export interface wxGestureEvent extends wxEvent {
    readonly position: wxPoint;
    readonly gestureStart: boolean;
    readonly gestureEnd: boolean;
    GetPosition(): wxPoint;
}

export interface wxPanGestureEvent extends wxGestureEvent {
    readonly delta: wxPoint;
}

export interface wxZoomGestureEvent extends wxGestureEvent {
    readonly zoomFactor: number;
}

export interface wxRotateGestureEvent extends wxGestureEvent {
    /** In radians. */
    readonly rotationAngle: number;
}

export interface wxCloseEvent extends wxEvent {
    readonly canVeto: boolean;
}

export interface wxSizeEvent extends wxEvent {
    readonly size: wxSize;
    GetSize(): wxSize;
}

export interface wxMoveEvent extends wxEvent {
    readonly position: wxPoint;
    GetPosition(): wxPoint;
}

export interface wxContextMenuEvent extends wxCommandEvent {
    readonly position: wxPoint;
    GetPosition(): wxPoint;
}

export interface wxActivateEvent extends wxEvent {
    readonly active: boolean;
}

export interface wxShowEvent extends wxEvent {
    readonly shown: boolean;
}

export interface wxScrollWinEvent extends wxEvent {
    /** wxHORIZONTAL or wxVERTICAL. */
    readonly orientation: number;
    readonly scrollPosition: number;
}

/** Makes a new type of command event, for wxPostEvent(). */
export function wxNewEventType(): wxEventType<wxCommandEvent>;

/** Queues a command event, as if it came from this window. */
export function wxPostEvent(
    window: wxWindow,
    type: wxEventType<wxCommandEvent>,
    data?: { id?: number; string?: string; int?: number },
): void;

export {};
