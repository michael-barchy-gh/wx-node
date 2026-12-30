'use strict';
const wx = require('../../..');
const { circle } = require('../page');

function createPage(parent, text, colour) {
    const panel = new wx.wxPanel(parent);
    panel.SetBackgroundColour(colour);
    const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
    sizer.Add(new wx.wxStaticText(panel, wx.wxID_ANY, text), 1, wx.wxALIGN_CENTER | wx.wxALL, panel.FromDIP(12));
    panel.SetSizer(sizer);
    return panel;
}

function buildNotebook(page) {
    const section = page.AddSection('wxNotebook');
    const book = new wx.wxNotebook(section.box, wx.wxID_ANY, null, null, wx.wxNB_TOP);
    const size = page.FromDIP(16);
    book.SetImages([circle('crimson', size), circle('seagreen', size)]);
    book.AddPage(createPage(book, 'First page', '#fee2e2'), 'First', true, 0);
    book.AddPage(createPage(book, 'Second page', '#dcfce7'), 'Second', false, 1);
    page.LogEvents(book, 'wxEVT_NOTEBOOK_PAGE_CHANGED');
    let locked = false;
    book.Bind(wx.wxEVT_NOTEBOOK_PAGE_CHANGING, (event) => {
        if (!locked) return;
        event.Veto();
        page.Log(`Veto: page ${event.GetSelection()} is locked`);
    });
    section.AddWide(book, 110);
    section.AddButtons({
        AddPage: () => {
            const text = `Page ${book.GetPageCount() + 1}`;
            book.AddPage(createPage(book, text, '#e0e7ff'), text);
            book.SetPageImage(book.GetPageCount() - 1, 1);
        },
        DeletePage: () => 1 < book.GetPageCount() && book.DeletePage(book.GetPageCount() - 1),
        SetPageText: () => book.SetPageText(0, `${book.GetPageText(0)}!`),
        'ChangeSelection (no event)': () => book.ChangeSelection((book.GetSelection() + 1) % book.GetPageCount()),
        'Lock (Veto)': () => {
            locked = !locked;
            page.Log(`Pages ${locked ? 'locked' : 'unlocked'}`);
        },
    });
}

function buildSimplebook(page) {
    const section = page.AddSection('wxSimplebook: pages without tabs, with transitions');
    const book = new wx.wxSimplebook(section.box);
    book.AddPage(createPage(book, 'Page A', '#fef3c7'), 'A');
    book.AddPage(createPage(book, 'Page B', '#cffafe'), 'B');
    page.LogEvents(book, 'wxEVT_BOOKCTRL_PAGE_CHANGING', 'wxEVT_BOOKCTRL_PAGE_CHANGED');
    section.AddWide(book, 70);
    const turn = (effect) => () => {
        book.SetEffects(effect, effect, 250);
        book.SetSelection(1 - book.GetSelection());
        page.Log(`${book.GetPageText(book.GetSelection())}: ${book.GetPage(book.GetSelection()).GetClassName()}`);
    };
    section.AddButtons({
        'No effect': turn(wx.wxSHOW_EFFECT_NONE),
        Slide: turn(wx.wxSHOW_EFFECT_SLIDE_TO_LEFT),
        Roll: turn(wx.wxSHOW_EFFECT_ROLL_TO_BOTTOM),
        Expand: turn(wx.wxSHOW_EFFECT_EXPAND),
        'Blend, except on Windows': turn(wx.wxSHOW_EFFECT_BLEND),
    });
}

function buildSplitter(page) {
    const section = page.AddSection('wxSplitterWindow');
    const splitter = new wx.wxSplitterWindow(section.box, wx.wxID_ANY, null, null, wx.wxSP_LIVE_UPDATE | wx.wxSP_3D);
    const panes = [createPage(splitter, 'Pane 1', '#ede9fe'), createPage(splitter, 'Pane 2', '#ffe4e6')];
    splitter.SetMinimumPaneSize(page.FromDIP(30));
    splitter.SetSashGravity(0.5);
    page.LogEvents(
        splitter,
        'wxEVT_SPLITTER_SASH_POS_CHANGED',
        'wxEVT_SPLITTER_DOUBLECLICKED',
        'wxEVT_SPLITTER_UNSPLIT',
    );
    splitter.Bind(wx.wxEVT_SPLITTER_SASH_POS_CHANGING, (event) => {
        page.frame.SetStatusText(`Sash at ${event.sashPosition}`);
        event.Skip();
    });
    section.AddWide(splitter, 110);
    splitter.SplitVertically(...panes);
    const split = (method) => () => {
        if (splitter.IsSplit()) splitter.Unsplit();
        panes.forEach((pane) => pane.Show());
        splitter[method](...panes);
    };
    section.AddButtons({
        SplitVertically: split('SplitVertically'),
        SplitHorizontally: split('SplitHorizontally'),
        Unsplit: () => splitter.IsSplit() && splitter.Unsplit(panes[1]),
        'Move the sash': () => {
            if (splitter.IsSplit()) splitter.SetSashPosition(splitter.GetSashPosition() + page.FromDIP(10));
        },
    });
}

function buildScrolled(page) {
    const section = page.AddSection('wxScrolledWindow');
    const scrolled = new wx.wxScrolledWindow(section.box, wx.wxID_ANY, null, null, wx.wxHSCROLL | wx.wxVSCROLL);
    const step = page.FromDIP(10);
    scrolled.SetScrollRate(step, step);
    for (let i = 0; 8 > i; i++) {
        new wx.wxStaticText(scrolled, wx.wxID_ANY, `Text ${i + 1}`, [page.FromDIP(150 * i), page.FromDIP(40 * i)]);
    }
    scrolled.SetVirtualSize([page.FromDIP(1250), page.FromDIP(330)]);
    page.LogEvents(
        scrolled,
        'wxEVT_SCROLLWIN_TOP',
        'wxEVT_SCROLLWIN_BOTTOM',
        'wxEVT_SCROLLWIN_LINEUP',
        'wxEVT_SCROLLWIN_LINEDOWN',
        'wxEVT_SCROLLWIN_PAGEUP',
        'wxEVT_SCROLLWIN_PAGEDOWN',
        'wxEVT_SCROLLWIN_THUMBRELEASE',
    );
    for (const type of [wx.wxEVT_SCROLLWIN_THUMBTRACK, wx.wxEVT_SCROLLED]) {
        scrolled.Bind(type, (event) => {
            page.frame.SetStatusText(`Scrolled to ${event.scrollPosition}`);
            event.Skip();
        });
    }
    section.AddWide(scrolled, 110);
    section.AddButtons({
        'Scroll to the end': () => scrolled.Scroll([1000, 1000]),
        'Scroll to the start': () => scrolled.Scroll([0, 0]),
        Position: () => {
            const { x, y } = scrolled.GetViewStart();
            page.Log(`At ${x}, ${y} steps, in ${JSON.stringify(scrolled.GetVirtualSize())}`);
        },
        'Always show scroll bars': () => scrolled.ShowScrollbars(wx.wxSHOW_SB_ALWAYS, wx.wxSHOW_SB_ALWAYS),
        'Hide scroll bars': () => scrolled.ShowScrollbars(wx.wxSHOW_SB_NEVER, wx.wxSHOW_SB_NEVER),
    });
}

function build(page) {
    buildNotebook(page);
    buildSimplebook(page);
    buildSplitter(page);
    buildScrolled(page);
}

module.exports = { title: 'Containers', build };
