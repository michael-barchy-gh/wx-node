'use strict';
const native = require('./lib/native');
const { classes, wxObject, unwrap } = require('./lib/core');
const { installMethods } = require('./lib/methods');

Object.assign(
    classes,
    { wxObject },
    require('./lib/events'),
    require('./lib/windows'),
    require('./lib/dialogs'),
    require('./lib/controls'),
    require('./lib/graphics'),
    require('./lib/menus'),
    require('./lib/sizers'),
    require('./lib/app'),
);
installMethods();

const { wxRecycledList } = require('./lib/recycled-list');

module.exports = {
    ...Object.fromEntries(Object.entries(native).filter(([, value]) => 'function' !== typeof value)),
    ...classes,
    wxRecycledList,
    wxNewEventType: native.wxNewEventType,
    wxMessageBox: (...args) => native.wxMessageBox(...args.map(unwrap)),
    /** Queues a command event, as if it came from this window. */
    wxPostEvent(window, type, { id, string, int } = {}) {
        native.wxPostEvent(unwrap(window), type, id, string, int);
    },
    /** The id based functions, without the classes. */
    native,
};
