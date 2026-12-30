'use strict';
// Object oriented layer over the native addon.
//
// The addon works with ids: wxFrame_new(...) returns the index of the new frame
// in a C++ array, and wxFrame_SetTitle(id, ...) uses it. The classes below hold
// such an id, so that `new wxFrame(...)` and `frame.SetTitle(...)` work.
const { isMainThread } = require('node:worker_threads');

if (!isMainThread) throw new Error('wx-node can only be used from the main thread');

const native = require('pkg-prebuilds')(__dirname, require('./binding-options'));

// id -> JS object, so that the same C++ object always gives the same JS object
const windows = new Map();
const menus = new Map();

const unwrap = (value) => (value instanceof wxObject ? value.id : value);

class wxObject {
  constructor(id) {
    Object.defineProperty(this, 'id', { value: id, enumerable: true });
  }
}

// --- Windows ---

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
    if (typeof handler !== 'function') throw new TypeError('The event handler must be a function');
    const source = id instanceof wxWindow ? id.GetId() : id;
    const binding = { type, handler, source, lastId, active: true };
    native.wxWindow_Bind(this.id, type, (data) => {
      const event = Object.assign(new wxEvent(), data, { window: wrapWindow(data.window) });
      if (binding.active) handler.call(this, event);
      else event.skipped = true;
      data.skipped = event.skipped;
      data.vetoed = event.vetoed;
    }, source, lastId);
    bindingsOf(this).push(binding);
  }

  /** Undoes a Bind() made with the same arguments. Returns false if there is none. */
  Unbind(type, handler, id, lastId) {
    const source = id instanceof wxWindow ? id.GetId() : id;
    const bindings = bindingsOf(this);
    const index = bindings.findLastIndex((b) => b.type === type && b.handler === handler
      && b.source === source && b.lastId === lastId);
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
class wxDialog extends wxTopLevelWindow {}
class wxFileDialog extends wxDialog {}
class wxDirDialog extends wxDialog {}
class wxTextEntryDialog extends wxDialog {}

class wxPanel extends wxWindow {}
class wxNotebook extends wxWindow {}
class wxStatusBar extends wxWindow {}
class wxMenuBar extends wxWindow {}

class wxControl extends wxWindow {}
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

// --- Menus ---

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

// --- Sizers ---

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

// --- Events ---

class wxEvent {
  /** Lets other handlers and the default processing see the event. */
  Skip(skip = true) { this.skipped = skip; }
  /** Refuses what the event announces, e.g. closing a window. */
  Veto() { this.vetoed = true; }
  GetEventType() { return this.type; }
  GetId() { return this.id; }
  GetEventObject() { return this.window; }
  GetInt() { return this.int; }
  GetSelection() { return this.selection ?? this.int; }
  GetString() { return this.string; }
  IsChecked() { return this.int !== 0; }
  GetKeyCode() { return this.keyCode; }
  GetPosition() { return this.position; }
  GetSize() { return this.size; }
}

// --- App ---

// How often to look for UI events when there are none, in milliseconds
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
    if (this.OnInit() === false) this.ExitMainLoop();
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

  ExitMainLoop() { native.wxApp_ExitMainLoop(); }
  SetAppName(name) { native.wxApp_SetAppName(this, name); }
  GetAppName() { return native.wxApp_GetAppName(); }
  SetTopWindow(window) { native.wxApp_SetTopWindow(this, unwrap(window)); }
  GetTopWindow() { return wrapWindow(native.wxApp_GetTopWindow()); }
}

function forgetDestroyed() {
  for (const id of native.takeDestroyedWindows()) windows.delete(id);
  for (const id of native.takeDestroyedMenus()) menus.delete(id);
}

// --- Glue ---

const classes = {
  wxObject, wxWindow, wxTopLevelWindow, wxFrame, wxDialog, wxFileDialog, wxDirDialog,
  wxTextEntryDialog, wxPanel, wxNotebook, wxStatusBar, wxMenuBar, wxControl, wxButton,
  wxToggleButton, wxStaticText, wxStaticBox, wxStaticLine, wxCheckBox, wxRadioButton,
  wxRadioBox, wxTextCtrl, wxChoice, wxListBox, wxComboBox, wxSlider, wxGauge, wxSpinCtrl,
  wxMenu, wxSizer, wxBoxSizer, wxStaticBoxSizer, wxGridSizer, wxFlexGridSizer, wxEvent, wxApp,
};

// Creates the C++ object for a class, or for the wx class it extends
function create(target, args) {
  for (let cls = target; cls !== wxObject; cls = Object.getPrototypeOf(cls)) {
    if (classes[cls.name] !== cls) continue; // a user's subclass
    const factory = native[`${cls.name}_new`];
    if (!factory) throw new TypeError(`${cls.name} cannot be created directly`);
    return factory(...args.map(unwrap));
  }
  throw new TypeError('Not a wx class');
}

// The JS object for a window id. Windows created by wxWidgets itself, such as a
// status bar, get theirs here.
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

const returnsWindow = new Set([
  'wxWindow_GetParent', 'wxWindow_FindWindow', 'wxFrame_GetMenuBar', 'wxFrame_CreateStatusBar',
  'wxFrame_GetStatusBar', 'wxStaticBoxSizer_GetStaticBox',
]);

// Every native wxClass_Method becomes a method, unless the class defines its own
for (const [name, value] of Object.entries(native)) {
  const [className, method] = name.split('_');
  const cls = classes[className];
  if (typeof value !== 'function' || !cls || cls === wxApp || method === 'new') continue;
  if (Object.hasOwn(cls.prototype, method)) continue;
  const wrapResult = returnsWindow.has(name) ? wrapWindow : (result) => result;
  Object.defineProperty(cls.prototype, method, {
    value(...args) { return wrapResult(value(this.id, ...args.map(unwrap))); },
    configurable: true,
    writable: true,
  });
}

module.exports = {
  ...Object.fromEntries(Object.entries(native).filter(([, value]) => typeof value !== 'function')),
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
