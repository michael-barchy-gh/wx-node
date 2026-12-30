import type {
    wxEventType,
    wxActivateEvent,
    wxBookCtrlEvent,
    wxCloseEvent,
    wxCommandEvent,
    wxContextMenuEvent,
    wxDateEvent,
    wxEvent,
    wxGestureEvent,
    wxHtmlLinkEvent,
    wxKeyEvent,
    wxMouseEvent,
    wxMoveEvent,
    wxPanGestureEvent,
    wxRotateGestureEvent,
    wxScrollWinEvent,
    wxShowEvent,
    wxSizeEvent,
    wxSplitterEvent,
    wxWebViewEvent,
    wxZoomGestureEvent,
} from './events';

export const wxEVT_BUTTON: wxEventType<wxCommandEvent>;
export const wxEVT_CHECKBOX: wxEventType<wxCommandEvent>;
export const wxEVT_CHOICE: wxEventType<wxCommandEvent>;
export const wxEVT_COMBOBOX: wxEventType<wxCommandEvent>;
export const wxEVT_LISTBOX: wxEventType<wxCommandEvent>;
export const wxEVT_LISTBOX_DCLICK: wxEventType<wxCommandEvent>;
export const wxEVT_MENU: wxEventType<wxCommandEvent>;
export const wxEVT_RADIOBOX: wxEventType<wxCommandEvent>;
export const wxEVT_RADIOBUTTON: wxEventType<wxCommandEvent>;
export const wxEVT_SLIDER: wxEventType<wxCommandEvent>;
export const wxEVT_SPINCTRL: wxEventType<wxCommandEvent>;
export const wxEVT_TEXT: wxEventType<wxCommandEvent>;
export const wxEVT_TEXT_ENTER: wxEventType<wxCommandEvent>;
export const wxEVT_TOGGLEBUTTON: wxEventType<wxCommandEvent>;
export const wxEVT_NOTEBOOK_PAGE_CHANGED: wxEventType<wxBookCtrlEvent>;
export const wxEVT_NOTEBOOK_PAGE_CHANGING: wxEventType<wxBookCtrlEvent>;
export const wxEVT_CLOSE_WINDOW: wxEventType<wxCloseEvent>;
export const wxEVT_DESTROY: wxEventType<wxCommandEvent>;
export const wxEVT_SIZE: wxEventType<wxSizeEvent>;
export const wxEVT_MOVE: wxEventType<wxMoveEvent>;
export const wxEVT_SHOW: wxEventType<wxShowEvent>;
export const wxEVT_ACTIVATE: wxEventType<wxActivateEvent>;
export const wxEVT_ICONIZE: wxEventType<wxEvent>;
export const wxEVT_MAXIMIZE: wxEventType<wxEvent>;
export const wxEVT_CONTEXT_MENU: wxEventType<wxContextMenuEvent>;
export const wxEVT_SET_FOCUS: wxEventType<wxEvent>;
export const wxEVT_KILL_FOCUS: wxEventType<wxEvent>;
export const wxEVT_CHAR: wxEventType<wxKeyEvent>;
export const wxEVT_CHAR_HOOK: wxEventType<wxKeyEvent>;
export const wxEVT_KEY_DOWN: wxEventType<wxKeyEvent>;
export const wxEVT_KEY_UP: wxEventType<wxKeyEvent>;
export const wxEVT_LEFT_DOWN: wxEventType<wxMouseEvent>;
export const wxEVT_LEFT_UP: wxEventType<wxMouseEvent>;
export const wxEVT_LEFT_DCLICK: wxEventType<wxMouseEvent>;
export const wxEVT_RIGHT_DOWN: wxEventType<wxMouseEvent>;
export const wxEVT_RIGHT_UP: wxEventType<wxMouseEvent>;
export const wxEVT_MIDDLE_DOWN: wxEventType<wxMouseEvent>;
export const wxEVT_MIDDLE_UP: wxEventType<wxMouseEvent>;
export const wxEVT_MOTION: wxEventType<wxMouseEvent>;
export const wxEVT_MOUSEWHEEL: wxEventType<wxMouseEvent>;
export const wxEVT_ENTER_WINDOW: wxEventType<wxMouseEvent>;
export const wxEVT_LEAVE_WINDOW: wxEventType<wxMouseEvent>;
export const wxEVT_MOUSE_CAPTURE_LOST: wxEventType<wxEvent>;
export const wxEVT_IDLE: wxEventType<wxEvent>;
export const wxEVT_PAINT: wxEventType<wxEvent>;
export const wxEVT_SEARCH: wxEventType<wxCommandEvent>;
export const wxEVT_SEARCH_CANCEL: wxEventType<wxCommandEvent>;
export const wxEVT_DATE_CHANGED: wxEventType<wxDateEvent>;
export const wxEVT_TIME_CHANGED: wxEventType<wxDateEvent>;
export const wxEVT_TOOL: wxEventType<wxCommandEvent>;
export const wxEVT_SPLITTER_SASH_POS_CHANGED: wxEventType<wxSplitterEvent>;
export const wxEVT_SPLITTER_SASH_POS_CHANGING: wxEventType<wxSplitterEvent>;
export const wxEVT_SPLITTER_DOUBLECLICKED: wxEventType<wxSplitterEvent>;
export const wxEVT_SPLITTER_UNSPLIT: wxEventType<wxSplitterEvent>;
export const wxEVT_HTML_LINK_CLICKED: wxEventType<wxHtmlLinkEvent>;
export const wxEVT_BOOKCTRL_PAGE_CHANGED: wxEventType<wxBookCtrlEvent>;
export const wxEVT_BOOKCTRL_PAGE_CHANGING: wxEventType<wxBookCtrlEvent>;
export const wxEVT_SCROLLED: wxEventType<wxScrollWinEvent>;
export const wxEVT_SCROLLWIN_TOP: wxEventType<wxScrollWinEvent>;
export const wxEVT_SCROLLWIN_BOTTOM: wxEventType<wxScrollWinEvent>;
export const wxEVT_SCROLLWIN_LINEUP: wxEventType<wxScrollWinEvent>;
export const wxEVT_SCROLLWIN_LINEDOWN: wxEventType<wxScrollWinEvent>;
export const wxEVT_SCROLLWIN_PAGEUP: wxEventType<wxScrollWinEvent>;
export const wxEVT_SCROLLWIN_PAGEDOWN: wxEventType<wxScrollWinEvent>;
export const wxEVT_SCROLLWIN_THUMBTRACK: wxEventType<wxScrollWinEvent>;
export const wxEVT_SCROLLWIN_THUMBRELEASE: wxEventType<wxScrollWinEvent>;
export const wxEVT_GESTURE_PAN: wxEventType<wxPanGestureEvent>;
export const wxEVT_GESTURE_ZOOM: wxEventType<wxZoomGestureEvent>;
export const wxEVT_GESTURE_ROTATE: wxEventType<wxRotateGestureEvent>;
export const wxEVT_LONG_PRESS: wxEventType<wxGestureEvent>;
export const wxEVT_WEBVIEW_NAVIGATING: wxEventType<wxWebViewEvent>;
export const wxEVT_WEBVIEW_NAVIGATED: wxEventType<wxWebViewEvent>;
export const wxEVT_WEBVIEW_LOADED: wxEventType<wxWebViewEvent>;
export const wxEVT_WEBVIEW_ERROR: wxEventType<wxWebViewEvent>;
export const wxEVT_WEBVIEW_NEWWINDOW: wxEventType<wxWebViewEvent>;
export const wxEVT_WEBVIEW_TITLE_CHANGED: wxEventType<wxWebViewEvent>;
export const wxEVT_WEBVIEW_SCRIPT_MESSAGE_RECEIVED: wxEventType<wxWebViewEvent>;
export const wxEVT_WEBVIEW_SCRIPT_RESULT: wxEventType<wxWebViewEvent>;
