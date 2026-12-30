'use strict';
const { isMainThread } = require('node:worker_threads');

if (!isMainThread) throw new Error('wx-node can only be used from the main thread');

const native = require('pkg-prebuilds')(__dirname, require('./binding-options'));

const windows = new Map();
const menus = new Map();
const released = new FinalizationRegistry(({ remove, id }) => remove(id));

const unwrap = (value) => (value instanceof wxObject ? value.id : value);

class wxObject {
    constructor(id) {
        Object.defineProperty(this, 'id', { value: id, enumerable: true });
    }
}

class wxWindow extends wxObject {
    constructor(...args) {
        super(create(new.target, args));
        windows.set(this.id, this);
    }

    /** False once the C++ window is destroyed: using it then throws. */
    IsAlive() {
        return native.wxWindow_IsAlive(this.id);
    }

    GetChildren() {
        return native.wxWindow_GetChildren(this.id).map(wrapWindow);
    }

    /**
     * Calls handler(event) for events of this type, optionally only those from the
     * control or menu item `id` (or from a wxWindow), or from the range id..lastId.
     * As in wxWidgets, call event.Skip() to let the default processing happen too.
     */
    Bind(type, handler, id, lastId) {
        if ('function' !== typeof handler) throw new TypeError('The event handler must be a function');
        const source = id instanceof wxWindow ? id.GetId() : id;
        const binding = { type, handler, source, lastId, active: true };
        native.wxWindow_Bind(
            this.id,
            type,
            (data) => {
                const event = Object.assign(new wxEvent(), data, { window: wrapWindow(data.window) });
                if (binding.active) handler.call(this, event);
                else event.skipped = true;
                data.skipped = event.skipped;
                data.vetoed = event.vetoed;
            },
            source,
            lastId,
        );
        bindingsOf(this).push(binding);
    }

    /** Undoes a Bind() made with the same arguments. Returns false if there is none. */
    Unbind(type, handler, id, lastId) {
        const source = id instanceof wxWindow ? id.GetId() : id;
        const bindings = bindingsOf(this);
        const index = bindings.findLastIndex(
            (b) => type === b.type && handler === b.handler && source === b.source && lastId === b.lastId,
        );
        if (index < 0) return false;
        bindings[index].active = false;
        bindings.splice(index, 1);
        return true;
    }
}

const bindingsByWindow = new WeakMap();

function bindingsOf(window) {
    if (!bindingsByWindow.has(window)) bindingsByWindow.set(window, []);
    return bindingsByWindow.get(window);
}

class wxTopLevelWindow extends wxWindow {}
class wxFrame extends wxTopLevelWindow {}
class wxDialog extends wxTopLevelWindow {
    #end = null;

    /**
     * Like ShowModal(), but Node keeps running: returns a promise for the return code.
     * The parent is disabled meanwhile. Not for the native dialogs (files, folders, messages).
     */
    ShowModalAsync() {
        if (this instanceof wxFileDialog || this instanceof wxDirDialog || this instanceof wxMessageDialog) {
            throw new TypeError(`${this.constructor.name} only supports ShowModal()`);
        }
        if (this.#end || this.IsShown()) throw new Error('This dialog is already shown');
        const parent = this.GetParent();
        const enableParent = Boolean(parent?.IsEnabled());
        return new Promise((resolve) => {
            let clicked = native.wxID_CANCEL;
            const finish = (code) => {
                if (!this.#end) return;
                this.#end = null;
                this.Unbind(native.wxEVT_SHOW, onShow);
                this.Unbind(native.wxEVT_DESTROY, onDestroy);
                this.Unbind(native.wxEVT_BUTTON, onButton);
                this.Unbind(native.wxEVT_CLOSE_WINDOW, onClose);
                if (enableParent && parent.IsAlive()) {
                    parent.Enable();
                    parent.Raise();
                }
                resolve(code);
            };
            const onShow = (event) => {
                event.Skip();
                if (!event.shown && this === event.window) finish(this.GetReturnCode() || clicked);
            };
            const onDestroy = (event) => {
                event.Skip();
                if (this === event.window) finish(native.wxID_CANCEL);
            };
            const onButton = (event) => {
                event.Skip();
                clicked = event.id;
            };
            const onClose = (event) => {
                event.Skip();
                clicked = native.wxID_CANCEL;
            };
            this.#end = finish;
            this.SetReturnCode(0);
            this.Bind(native.wxEVT_SHOW, onShow);
            this.Bind(native.wxEVT_DESTROY, onDestroy);
            this.Bind(native.wxEVT_BUTTON, onButton);
            this.Bind(native.wxEVT_CLOSE_WINDOW, onClose);
            if (enableParent) parent.Disable();
            this.Show();
        });
    }

    /** Closes a dialog shown with ShowModal() or ShowModalAsync(). */
    EndModal(code) {
        if (!this.#end) {
            native.wxDialog_EndModal(this.id, code);
            return;
        }
        const finish = this.#end;
        this.SetReturnCode(code);
        finish(code);
        this.Hide();
    }
}
class wxMessageDialog extends wxDialog {}
class wxSingleChoiceDialog extends wxDialog {}
class wxFileDialog extends wxDialog {}
class wxDirDialog extends wxDialog {}
class wxTextEntryDialog extends wxDialog {}

class wxPanel extends wxWindow {}
class wxScrolledWindow extends wxPanel {}
class wxSplitterWindow extends wxWindow {}
class wxBookCtrlBase extends wxWindow {
    /** Sets the bitmaps used by AddPage() and SetPageImage(). */
    SetImages(bitmaps) {
        native.wxBookCtrlBase_SetImages(this.id, bitmaps.map(unwrap));
    }
}
class wxNotebook extends wxBookCtrlBase {}
class wxSimplebook extends wxBookCtrlBase {}
class wxHtmlWindow extends wxScrolledWindow {}
class wxStatusBar extends wxWindow {}
class wxMenuBar extends wxWindow {}

class wxControl extends wxWindow {}
class wxToolBar extends wxControl {}
class wxStaticBitmap extends wxControl {
    static Scale_None = 0;
    static Scale_Fill = 1;
    static Scale_AspectFit = 2;
    static Scale_AspectFill = 3;
}
class wxActivityIndicator extends wxControl {}
class wxSearchCtrl extends wxControl {}
class wxDatePickerCtrl extends wxControl {}
class wxTimePickerCtrl extends wxControl {}
class wxWebView extends wxControl {
    #scripts = null;
    #lastToken = 0;

    /** Runs JavaScript in the page: returns a promise for its result, as a string. */
    RunScriptAsync(script) {
        if (!this.#scripts) {
            this.#scripts = new Map();
            this.Bind(native.wxEVT_WEBVIEW_SCRIPT_RESULT, (event) => {
                const pending = this.#scripts.get(event.token);
                this.#scripts.delete(event.token);
                if (!pending) event.Skip();
                else if (event.error) pending.reject(new Error(event.GetString()));
                else pending.resolve(event.GetString());
            });
        }
        return new Promise((resolve, reject) => {
            const token = ++this.#lastToken;
            this.#scripts.set(token, { resolve, reject });
            native.wxWebView_RunScriptAsync(this.id, script, token);
        });
    }
}
class wxButton extends wxControl {}
class wxToggleButton extends wxControl {}
class wxStaticText extends wxControl {}
class wxStaticBox extends wxControl {}
class wxStaticLine extends wxControl {}
class wxCheckBox extends wxControl {}
class wxRadioButton extends wxControl {}
class wxRadioBox extends wxControl {}
class wxTextCtrl extends wxControl {}
class wxChoice extends wxControl {}
class wxListBox extends wxControl {}
class wxComboBox extends wxControl {}
class wxSlider extends wxControl {}
class wxGauge extends wxControl {}
class wxSpinCtrl extends wxControl {}

class wxFont extends wxObject {
    constructor(...args) {
        super(native.wxFont_new(...args));
        released.register(this, { remove: native.wxFont_delete, id: this.id });
    }

    /** Makes the fonts of a file available to the application. */
    static AddPrivateFont(path) {
        if (!native.wxFont_AddPrivateFont) throw new Error('Private fonts are not supported on this platform');
        return native.wxFont_AddPrivateFont(path);
    }
}

class wxBitmap extends wxObject {
    /** Loads an image from a file path, or from the content of a file. */
    constructor(source) {
        super(native.wxBitmap_new(source));
        released.register(this, { remove: native.wxBitmap_delete, id: this.id });
    }

    static FromSVG(svg, size) {
        return wrapValue(wxBitmap, native.wxBitmap_FromSVG(svg, size), native.wxBitmap_delete);
    }
}

class wxPen extends wxObject {
    constructor(...args) {
        super(native.wxPen_new(...args));
        released.register(this, { remove: native.wxPen_delete, id: this.id });
    }
}

class wxBrush extends wxObject {
    constructor(colour) {
        super(native.wxBrush_new(colour));
        released.register(this, { remove: native.wxBrush_delete, id: this.id });
    }
}

class wxGraphicsBrush extends wxObject {}
class wxGraphicsPath extends wxObject {}

class wxDC extends wxObject {
    constructor(...args) {
        super(create(new.target, args));
    }
}

/** Paints a window. Only in its wxEVT_PAINT handler, and usable until the handler returns. */
class wxPaintDC extends wxDC {}

/** Like wxPaintDC, without flicker. Needs SetBackgroundStyle(wxBG_STYLE_PAINT). */
class wxAutoBufferedPaintDC extends wxPaintDC {}

class wxGraphicsContext extends wxObject {
    /** Usable as long as the wxDC. */
    static Create(dc) {
        return new wxGraphicsContext(native.wxGraphicsContext_Create(unwrap(dc)));
    }

    /** Takes a wxBrush, a gradient brush, or null for none. */
    SetBrush(brush) {
        if (brush instanceof wxGraphicsBrush) native.wxGraphicsContext_SetGraphicsBrush(this.id, brush.id);
        else native.wxGraphicsContext_SetPlainBrush(this.id, unwrap(brush));
    }
}

class wxMenu extends wxObject {
    constructor(title) {
        super(native.wxMenu_new(title));
        menus.set(this.id, this);
    }

    AppendCheckItem(id, text, help) {
        return this.Append(id, text, help, native.wxITEM_CHECK);
    }

    AppendRadioItem(id, text, help) {
        return this.Append(id, text, help, native.wxITEM_RADIO);
    }
}

class wxSizer extends wxObject {
    constructor(...args) {
        super(create(new.target, args));
    }

    /** Adds a wxWindow or a wxSizer. */
    Add(item, proportion, flag, border) {
        if (item instanceof wxSizer) native.wxSizer_AddSizer(this.id, item.id, proportion, flag, border);
        else native.wxSizer_AddWindow(this.id, unwrap(item), proportion, flag, border);
    }
}

class wxBoxSizer extends wxSizer {}
class wxStaticBoxSizer extends wxBoxSizer {}
class wxGridSizer extends wxSizer {}
class wxFlexGridSizer extends wxGridSizer {}
class wxWrapSizer extends wxBoxSizer {}
class wxGridBagSizer extends wxFlexGridSizer {
    /** Adds a wxWindow or a wxSizer at [row, col], over [rowSpan, colSpan] cells. */
    Add(item, position, span, flag, border) {
        const add = item instanceof wxSizer ? native.wxGridBagSizer_AddSizer : native.wxGridBagSizer_AddWindow;
        add(this.id, unwrap(item), position, span, flag, border);
    }
}

class wxEvent {
    /** Lets other handlers and the default processing see the event. */
    Skip(skip = true) {
        this.skipped = skip;
    }
    /** Refuses what the event announces, e.g. closing a window. */
    Veto() {
        this.vetoed = true;
    }
    GetEventType() {
        return this.type;
    }
    GetId() {
        return this.id;
    }
    GetEventObject() {
        return this.window;
    }
    GetInt() {
        return this.int;
    }
    GetSelection() {
        return this.selection ?? this.int;
    }
    GetString() {
        return this.string;
    }
    IsChecked() {
        return 0 !== this.int;
    }
    GetKeyCode() {
        return this.keyCode;
    }
    GetPosition() {
        return this.position;
    }
    GetSize() {
        return this.size;
    }
}

const IDLE_DELAY = 10;

class wxApp {
    constructor() {
        native.wxApp_new();
    }

    /** Override it to create the first window. Return false to give up. */
    OnInit() {
        return true;
    }

    /** Called when the main loop is over. */
    OnExit() {}

    /**
     * Runs the UI until the last top level window is closed, or ExitMainLoop() is
     * called. Unlike in C++ it returns at once, with a promise for the end of the
     * loop: Node's own event loop stays in charge, so timers and I/O keep working.
     */
    async MainLoop() {
        native.wxApp_Start();
        if (false === this.OnInit()) this.ExitMainLoop();
        await new Promise((resolve) => {
            const pump = () => {
                let running = true;
                try {
                    running = native.wxApp_Pump();
                } finally {
                    forgetDestroyed();
                    if (running) setTimeout(pump, IDLE_DELAY);
                    else resolve();
                }
            };
            pump();
        });
        this.OnExit();
    }

    ExitMainLoop() {
        native.wxApp_ExitMainLoop();
    }
    SetAppName(name) {
        native.wxApp_SetAppName(this, name);
    }
    GetAppName() {
        return native.wxApp_GetAppName();
    }
    SetTopWindow(window) {
        native.wxApp_SetTopWindow(this, unwrap(window));
    }
    GetTopWindow() {
        return wrapWindow(native.wxApp_GetTopWindow());
    }
}

function forgetDestroyed() {
    for (const id of native.takeDestroyedWindows()) windows.delete(id);
    for (const id of native.takeDestroyedMenus()) menus.delete(id);
}

const classes = {
    wxObject,
    wxMessageDialog,
    wxSingleChoiceDialog,
    wxScrolledWindow,
    wxSplitterWindow,
    wxBookCtrlBase,
    wxSimplebook,
    wxHtmlWindow,
    wxToolBar,
    wxStaticBitmap,
    wxActivityIndicator,
    wxSearchCtrl,
    wxDatePickerCtrl,
    wxTimePickerCtrl,
    wxWebView,
    wxFont,
    wxBitmap,
    wxPen,
    wxBrush,
    wxGraphicsBrush,
    wxGraphicsPath,
    wxGraphicsContext,
    wxDC,
    wxPaintDC,
    wxAutoBufferedPaintDC,
    wxWrapSizer,
    wxGridBagSizer,
    wxWindow,
    wxTopLevelWindow,
    wxFrame,
    wxDialog,
    wxFileDialog,
    wxDirDialog,
    wxTextEntryDialog,
    wxPanel,
    wxNotebook,
    wxStatusBar,
    wxMenuBar,
    wxControl,
    wxButton,
    wxToggleButton,
    wxStaticText,
    wxStaticBox,
    wxStaticLine,
    wxCheckBox,
    wxRadioButton,
    wxRadioBox,
    wxTextCtrl,
    wxChoice,
    wxListBox,
    wxComboBox,
    wxSlider,
    wxGauge,
    wxSpinCtrl,
    wxMenu,
    wxSizer,
    wxBoxSizer,
    wxStaticBoxSizer,
    wxGridSizer,
    wxFlexGridSizer,
    wxEvent,
    wxApp,
};

function create(target, args) {
    for (let cls = target; wxObject !== cls; cls = Object.getPrototypeOf(cls)) {
        if (cls !== classes[cls.name]) continue;
        const factory = native[`${cls.name}_new`];
        if (!factory) throw new TypeError(`${cls.name} cannot be created directly`);
        return factory(...args.map(unwrap));
    }
    throw new TypeError('Not a wx class');
}

function wrapWindow(id) {
    if (!id) return null;
    let window = windows.get(id);
    if (!window) {
        const cls = classes[native.wxWindow_GetClassName(id)];
        const isWindow = cls && cls.prototype instanceof wxWindow;
        window = Object.create((isWindow ? cls : wxWindow).prototype, {
            id: { value: id, enumerable: true },
        });
        windows.set(id, window);
    }
    return window;
}

function wrapValue(cls, id, remove) {
    const value = Object.create(cls.prototype, { id: { value: id, enumerable: true } });
    released.register(value, { remove, id });
    return value;
}

const returnsValue = {
    wxWindow_GetFont: wxFont,
    wxGraphicsContext_CreatePath: wxGraphicsPath,
    wxGraphicsContext_CreateLinearGradientBrush: wxGraphicsBrush,
    wxGraphicsContext_CreateRadialGradientBrush: wxGraphicsBrush,
};

const returnsWindow = new Set([
    'wxWindow_GetParent',
    'wxWindow_FindWindow',
    'wxFrame_GetMenuBar',
    'wxFrame_CreateStatusBar',
    'wxFrame_GetStatusBar',
    'wxFrame_CreateToolBar',
    'wxFrame_GetToolBar',
    'wxBookCtrlBase_GetPage',
    'wxStaticBoxSizer_GetStaticBox',
]);

for (const [name, value] of Object.entries(native)) {
    const [className, method] = name.split('_');
    const cls = classes[className];
    if (
        'function' !== typeof value ||
        !cls ||
        wxApp === cls ||
        ['new', 'delete', 'FromSVG', 'AddPrivateFont', 'Create', 'SetPlainBrush', 'SetGraphicsBrush'].includes(method)
    )
        continue;
    if (Object.hasOwn(cls.prototype, method)) continue;
    let wrapResult = (result) => result;
    if (returnsWindow.has(name)) wrapResult = wrapWindow;
    if (returnsValue[name]) {
        const valueClass = returnsValue[name];
        wrapResult = (id) => wrapValue(valueClass, id, native[`${valueClass.name}_delete`]);
    }
    Object.defineProperty(cls.prototype, method, {
        value(...args) {
            return wrapResult(value(this.id, ...args.map(unwrap)));
        },
        configurable: true,
        writable: true,
    });
}

module.exports = {
    ...Object.fromEntries(Object.entries(native).filter(([, value]) => 'function' !== typeof value)),
    ...classes,
    wxNewEventType: native.wxNewEventType,
    wxMessageBox: (...args) => native.wxMessageBox(...args.map(unwrap)),
    /** Queues a command event, as if it came from this window. */
    wxPostEvent(window, type, { id, string, int } = {}) {
        native.wxPostEvent(unwrap(window), type, id, string, int);
    },
    /** The id based functions, without the classes. */
    native,
};
