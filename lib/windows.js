'use strict';
const native = require('./native');
const { wxObject, windows, unwrap, create, wrapWindow } = require('./core');
const { wxEvent } = require('./events');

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
        if (0 > index) return false;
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

module.exports = {
    wxWindow,
    wxTopLevelWindow,
    wxFrame,
    wxPanel,
    wxScrolledWindow,
    wxSplitterWindow,
    wxBookCtrlBase,
    wxNotebook,
    wxSimplebook,
    wxHtmlWindow,
    wxStatusBar,
    wxMenuBar,
};
