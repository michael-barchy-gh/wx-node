'use strict';
const native = require('./native');
const { wxObject, unwrap, create } = require('./core');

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

module.exports = { wxSizer, wxBoxSizer, wxStaticBoxSizer, wxGridSizer, wxFlexGridSizer, wxWrapSizer, wxGridBagSizer };
