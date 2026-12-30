'use strict';
const wx = require('../..');

const DETAILS = [
    'string',
    'int',
    'selection',
    'oldSelection',
    'date',
    'keyCode',
    'position',
    'button',
    'wheelRotation',
    'size',
    'sashPosition',
    'url',
    'active',
    'shown',
    'canVeto',
    'orientation',
    'scrollPosition',
    'delta',
    'zoomFactor',
    'rotationAngle',
];

const circle = (colour, size) =>
    wx.wxBitmap.FromSVG(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${colour}"/></svg>`,
        [size, size],
    );

const describe = (event) =>
    DETAILS.filter((name) => undefined !== event[name] && '' !== event[name])
        .map((name) => `${name}=${JSON.stringify(event[name])}`)
        .join(' ');

/** A scrolled page, made of titled sections. */
class Page extends wx.wxScrolledWindow {
    constructor(parent, frame) {
        super(parent, wx.wxID_ANY, null, null, wx.wxVSCROLL);
        this.frame = frame;
        this.gap = this.FromDIP(6);
        this.body = new wx.wxBoxSizer(wx.wxVERTICAL);
        this.SetScrollRate(0, this.FromDIP(12));
        this.SetSizer(this.body);
    }

    Log(text) {
        this.frame.Log(text);
    }

    AddSection(title) {
        return new Section(this, title);
    }

    /** Writes each of these events in the log, and lets the default processing happen. */
    LogEvents(window, ...names) {
        for (const name of names.filter((name) => name in wx)) {
            window.Bind(wx[name], (event) => {
                this.Log(`${window.GetClassName()} ${name} ${describe(event)}`);
                event.Skip();
            });
        }
    }
}

/** Its controls must have `box` as their parent. */
class Section {
    constructor(page, title) {
        this.page = page;
        this.sizer = new wx.wxStaticBoxSizer(wx.wxVERTICAL, page, title);
        this.box = this.sizer.GetStaticBox();
        page.body.Add(this.sizer, 0, wx.wxEXPAND | wx.wxALL, page.gap);
    }

    /** Puts windows, sizers or texts side by side. */
    AddRow(...items) {
        const row = new wx.wxBoxSizer(wx.wxHORIZONTAL);
        for (const item of items) {
            const window = 'string' === typeof item ? new wx.wxStaticText(this.box, wx.wxID_ANY, item) : item;
            row.Add(window, 0, wx.wxALIGN_CENTER_VERTICAL | wx.wxRIGHT, this.page.gap);
        }
        this.sizer.Add(row, 0, wx.wxALL, this.page.gap);
        return this;
    }

    /** Adds a window or a sizer as wide as the page. The height is in device independent pixels. */
    AddWide(item, height) {
        if (item instanceof wx.wxWindow) item.SetMinSize([1, undefined === height ? -1 : this.page.FromDIP(height)]);
        this.sizer.Add(item, 0, wx.wxEXPAND | wx.wxALL, this.page.gap);
        return this;
    }

    /** Adds a row of buttons, from their labels and handlers. */
    AddButtons(actions) {
        return this.AddRow(...this.#createButtons(actions));
    }

    /** Like AddButtons(), for what waits for the user: test/kitchen-sink.test.js does not click on these. */
    AddInteractiveButtons(actions) {
        const buttons = this.#createButtons(actions);
        for (const button of buttons) button.SetName('interactive');
        return this.AddRow(...buttons);
    }

    #createButtons(actions) {
        return Object.entries(actions).map(([label, action]) => {
            const button = new wx.wxButton(this.box, wx.wxID_ANY, label);
            button.Bind(wx.wxEVT_BUTTON, action);
            return button;
        });
    }
}

module.exports = { Page, circle, describe };
