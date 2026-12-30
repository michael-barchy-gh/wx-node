'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');
const wx = require('..');

const app = new wx.wxApp();
const wxEVT_GO = wx.wxNewEventType();

/** Runs check(panel, frame) with a panel shown in a frame, and the main loop running. */
async function withPanel(check) {
    const frame = new wx.wxFrame(null, wx.wxID_ANY, 'Destroy', null, [300, 200]);
    const panel = new wx.wxPanel(frame);
    const done = app.MainLoop();
    frame.Show();
    try {
        await wait(50);
        await check(panel, frame);
    } finally {
        if (frame.IsAlive()) frame.Destroy();
        await done;
    }
}

/** Calls action() in a handler of an event of this window, which skips the event. */
async function inHandler(window, action) {
    await new Promise((resolve, reject) => {
        window.Bind(wxEVT_GO, (event) => {
            event.Skip();
            try {
                resolve(action());
            } catch (error) {
                reject(error);
            }
        });
        wx.wxPostEvent(window, wxEVT_GO);
    });
    await wait(50);
}

test('a window can destroy itself in its own handler', { timeout: 10000 }, () =>
    withPanel(async (panel) => {
        for (let i = 0; 10 > i; i++) {
            const child = new wx.wxPanel(panel);
            let destroyed = 0;
            child.Bind(wx.wxEVT_DESTROY, () => {
                destroyed++;
                child.Destroy();
            });
            await inHandler(child, () => {
                assert.equal(child.Destroy(), true);
                assert.equal(child.Destroy(), true);
                assert.equal(child.IsAlive(), true);
                assert.equal(child.IsShown(), false);
                assert.equal(destroyed, 0);
            });
            assert.equal(child.IsAlive(), false);
            assert.equal(destroyed, 1);
        }
    }),
);

test('a handler can destroy the parents of its window', { timeout: 10000 }, () =>
    withPanel(async (panel) => {
        const parent = new wx.wxPanel(panel);
        const button = new wx.wxButton(new wx.wxPanel(parent), wx.wxID_ANY, 'Button');
        await inHandler(button, () => {
            button.Destroy();
            parent.Destroy();
        });
        assert.equal(parent.IsAlive(), false);
        assert.equal(button.IsAlive(), false);
    }),
);

test('controls can be destroyed by the events of a method', { timeout: 10000 }, () =>
    withPanel(async (panel) => {
        const text = new wx.wxTextCtrl(panel);
        text.Bind(wx.wxEVT_TEXT, (event) => {
            event.Skip();
            text.Destroy();
        });
        text.SetValue('Changed');
        const book = new wx.wxNotebook(panel, wx.wxID_ANY, null, [200, 100]);
        for (const name of ['One', 'Two']) book.AddPage(new wx.wxPanel(book), name);
        book.Bind(wx.wxEVT_NOTEBOOK_PAGE_CHANGED, (event) => {
            event.Skip();
            book.Destroy();
        });
        book.SetSelection(1);
        await wait(50);
        assert.equal(text.IsAlive(), false);
        assert.equal(book.IsAlive(), false);
    }),
);

test('a page can be deleted by its own handler', { timeout: 10000 }, () =>
    withPanel(async (panel) => {
        for (const cls of [wx.wxNotebook, wx.wxSimplebook]) {
            const book = new cls(panel, wx.wxID_ANY, null, [200, 100]);
            const pages = ['One', 'Two', 'Three'].map((name) => {
                const page = new wx.wxPanel(book);
                book.AddPage(page, name);
                return page;
            });
            const button = new wx.wxButton(pages[0], wx.wxID_ANY, 'Close');
            await inHandler(button, () => {
                assert.equal(book.DeletePage(0), true);
                assert.equal(book.GetPageCount(), 2);
            });
            assert.equal(pages[0].IsAlive(), false);
            assert.equal(book.GetPage(0), pages[1]);
        }
    }),
);

test('a sizer can delete the window whose handler clears it', { timeout: 10000 }, () =>
    withPanel(async (panel) => {
        const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
        const inner = new wx.wxStaticBoxSizer(wx.wxVERTICAL, panel, 'Box');
        const button = new wx.wxButton(inner.GetStaticBox(), wx.wxID_ANY, 'Clear');
        const other = new wx.wxButton(panel, wx.wxID_ANY, 'Other');
        inner.Add(button);
        sizer.Add(inner);
        sizer.Add(other);
        panel.SetSizer(sizer);
        panel.Layout();
        await inHandler(button, () => {
            sizer.Clear(true);
            sizer.Add(new wx.wxButton(panel, wx.wxID_ANY, 'New'));
            panel.Layout();
        });
        assert.equal(button.IsAlive(), false);
        assert.equal(other.IsAlive(), false);
        assert.equal(panel.GetChildren().length, 1);
    }),
);

test('a dialog opened after Destroy() does not end the handler early', { timeout: 10000 }, () =>
    withPanel(async (panel, frame) => {
        const other = new wx.wxFrame(null, wx.wxID_ANY, 'Other');
        const child = new wx.wxPanel(other);
        other.Show();
        await inHandler(child, () => {
            other.Destroy();
            const dialog = new wx.wxDialog(frame, wx.wxID_ANY, 'Modal');
            let events = 0;
            dialog.Bind(wxEVT_GO, () => {
                if (10 > events++) wx.wxPostEvent(dialog, wxEVT_GO);
                else dialog.EndModal(wx.wxID_OK);
            });
            wx.wxPostEvent(dialog, wxEVT_GO);
            assert.equal(dialog.ShowModal(), wx.wxID_OK);
            dialog.Destroy();
            assert.equal(child.IsAlive(), true);
        });
        assert.equal(other.IsAlive(), false);
    }),
);
