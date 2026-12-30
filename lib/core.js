'use strict';
const native = require('./native');

const classes = {};
const windows = new Map();
const menus = new Map();
const released = new FinalizationRegistry(({ remove, id }) => remove(id));

const unwrap = (value) => (value instanceof wxObject ? value.id : value);

class wxObject {
    constructor(id) {
        Object.defineProperty(this, 'id', { value: id, enumerable: true });
    }
}

/** Creates the C++ object for a class, or for the wx class it extends. */
function create(target, args) {
    for (let cls = target; wxObject !== cls; cls = Object.getPrototypeOf(cls)) {
        if (cls !== classes[cls.name]) continue;
        const factory = native[`${cls.name}_new`];
        if (!factory) throw new TypeError(`${cls.name} cannot be created directly`);
        return factory(...args.map(unwrap));
    }
    throw new TypeError('Not a wx class');
}

/** The JS object for a window id, made here for the windows wxWidgets creates itself. */
function wrapWindow(id) {
    if (!id) return null;
    let window = windows.get(id);
    if (!window) {
        const cls = classes[native.wxWindow_GetClassName(id)];
        const isWindow = cls && cls.prototype instanceof classes.wxWindow;
        window = Object.create((isWindow ? cls : classes.wxWindow).prototype, {
            id: { value: id, enumerable: true },
        });
        windows.set(id, window);
    }
    return window;
}

/** Calls remove(id) once JS has collected the object. */
function releaseWith(value, remove) {
    released.register(value, { remove, id: value.id });
}

/** The JS object for the id of a font, a bitmap, a brush... */
function wrapValue(cls, id, remove) {
    const value = Object.create(cls.prototype, { id: { value: id, enumerable: true } });
    releaseWith(value, remove);
    return value;
}

function forgetDestroyed() {
    for (const id of native.takeDestroyedWindows()) windows.delete(id);
    for (const id of native.takeDestroyedMenus()) menus.delete(id);
}

module.exports = {
    wxObject,
    classes,
    windows,
    menus,
    unwrap,
    create,
    wrapWindow,
    releaseWith,
    wrapValue,
    forgetDestroyed,
};
