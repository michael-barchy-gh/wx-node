'use strict';
const native = require('./native');
const { wxObject, menus } = require('./core');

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

module.exports = { wxMenu };
