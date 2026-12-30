'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const wx = require('..');

const app = new wx.wxApp();
const frame = () => new wx.wxFrame(null, wx.wxID_ANY, 'Components');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>';
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
);

test('fonts', () => {
    const label = new wx.wxStaticText(frame(), wx.wxID_ANY, 'Label');
    const small = label.GetTextExtent('Label');
    const font = new wx.wxFont(24, wx.wxFONTFAMILY_SWISS, wx.wxFONTSTYLE_ITALIC, 700, true);
    label.SetFont(font);
    assert.ok(label.GetFont() instanceof wx.wxFont);
    assert.equal(label.GetFont().GetPointSize(), 24);
    assert.equal(label.GetFont().GetWeight(), 700);
    assert.equal(label.GetFont().GetStyle(), wx.wxFONTSTYLE_ITALIC);
    assert.equal(label.GetFont().GetUnderlined(), true);
    assert.ok(label.GetTextExtent('Label').height > small.height);
    assert.throws(() => new wx.wxFont(0), RangeError);
    assert.throws(() => label.SetFont('Arial'), TypeError);
    assert.equal(label.SetLabelMarkup('<b>Bold</b> text'), true);
});

test('window appearance', () => {
    const panel = new wx.wxPanel(frame());
    panel.SetBackgroundColour('#102030');
    assert.match(panel.GetBackgroundColour(), /16, 32, 48/);
    panel.SetCursor(wx.wxCURSOR_HAND);
    assert.throws(() => panel.SetCursor(9999), RangeError);
    assert.throws(() => panel.SetTransparent(300), RangeError);
});

test('images', () => {
    const parent = frame();
    const png = new wx.wxBitmap(PNG);
    assert.deepEqual(png.GetSize(), { width: 1, height: 1 });
    const svg = wx.wxBitmap.FromSVG(SVG, [16, 16]);
    assert.deepEqual(svg.GetSize(), { width: 16, height: 16 });
    const image = new wx.wxStaticBitmap(parent, wx.wxID_ANY, png);
    image.SetScaleMode(wx.wxStaticBitmap.Scale_AspectFit);
    assert.equal(image.GetScaleMode(), wx.wxStaticBitmap.Scale_AspectFit);
    image.SetBitmap(svg);
    image.SetBitmap(null);
    new wx.wxButton(parent, wx.wxID_ANY, 'Icon').SetBitmap(svg);
    assert.throws(() => new wx.wxBitmap('missing.png'), /Could not load/);
    assert.throws(() => new wx.wxBitmap(Buffer.from('nope')), /Could not load/);
    assert.throws(() => image.SetScaleMode(12), RangeError);
});

test('pickers', () => {
    const parent = frame();
    const day = new Date(2026, 11, 30);
    const date = new wx.wxDatePickerCtrl(parent, wx.wxID_ANY, day);
    assert.equal(date.GetValue().getTime(), day.getTime());
    date.SetRange(new Date(2026, 0, 1), new Date(2027, 0, 1));
    date.SetValue(new Date(2026, 5, 15, 13, 45));
    assert.equal(date.GetValue().getTime(), new Date(2026, 5, 15).getTime());
    assert.throws(() => date.SetValue(null), /wxDP_ALLOWNONE/);
    assert.throws(() => date.SetValue('2026-01-01'), TypeError);
    assert.throws(() => date.SetValue(new Date(NaN)), TypeError);
    const time = new wx.wxTimePickerCtrl(parent);
    time.SetTime(13, 45, 10);
    assert.deepEqual(time.GetTime(), [13, 45, 10]);
    assert.throws(() => time.SetTime(25, 0), RangeError);
});

test('search and activity', () => {
    const parent = frame();
    const search = new wx.wxSearchCtrl(parent, wx.wxID_ANY, 'query');
    search.ShowCancelButton();
    assert.equal(search.GetValue(), 'query');
    const activity = new wx.wxActivityIndicator(parent);
    activity.Start();
    assert.equal(activity.IsRunning(), true);
    activity.Stop();
    assert.equal(activity.IsRunning(), false);
});

test('scrolled window', () => {
    const parent = frame();
    parent.SetClientSize([200, 200]);
    const scroll = new wx.wxScrolledWindow(parent, wx.wxID_ANY, null, [200, 200]);
    scroll.SetScrollRate(0, 10);
    const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
    for (let i = 0; 20 > i; i++) sizer.Add(new wx.wxPanel(scroll, wx.wxID_ANY, null, [50, 50]));
    scroll.SetSizer(sizer);
    scroll.FitInside();
    assert.equal(scroll.GetVirtualSize().height, 1000);
    scroll.Scroll([0, 30]);
    assert.deepEqual(scroll.GetViewStart(), { x: 0, y: 30 });
});

test('splitter', () => {
    const splitter = new wx.wxSplitterWindow(frame(), wx.wxID_ANY, null, [400, 200]);
    const left = new wx.wxPanel(splitter);
    const right = new wx.wxPanel(splitter);
    assert.throws(() => splitter.SplitVertically(left, left), /different/);
    assert.throws(() => splitter.SplitVertically(left, splitter.GetParent()), /parent of a pane/);
    splitter.SplitVertically(left, right, 150);
    assert.equal(splitter.GetSashPosition(), 150);
    assert.throws(() => splitter.SplitVertically(left, right), /already split/);
    splitter.Unsplit(right);
    assert.equal(splitter.IsSplit(), false);
    assert.equal(right.IsShown(), false);
});

test('books', () => {
    const parent = frame();
    const icon = wx.wxBitmap.FromSVG(SVG, [16, 16]);
    for (const book of [new wx.wxNotebook(parent), new wx.wxSimplebook(parent)]) {
        const pages = [new wx.wxPanel(book), new wx.wxPanel(book)];
        book.AddPage(pages[0], 'One', true);
        book.AddPage(pages[1], 'Two');
        assert.throws(() => book.AddPage(pages[1], 'Two'), /already added/);
        book.SetPageText(1, 'Second');
        assert.equal(book.GetPageText(1), 'Second');
        book.ChangeSelection(1);
        assert.equal(book.GetPage(book.GetSelection()), pages[1]);
        assert.throws(() => book.SetSelection(2), RangeError);
        assert.throws(() => book.SetPageImage(0, 0), /No such image/);
        book.SetImages([icon]);
        book.SetPageImage(0, 0);
    }
});

test('tool bar', () => {
    const parent = frame();
    const bar = parent.CreateToolBar();
    assert.ok(bar instanceof wx.wxToolBar);
    assert.equal(parent.GetToolBar(), bar);
    const icon = wx.wxBitmap.FromSVG(SVG, [16, 16]);
    const id = bar.AddTool(wx.wxID_ANY, 'Tool', icon, 'Help', wx.wxITEM_CHECK);
    bar.AddSeparator();
    bar.AddControl(new wx.wxSearchCtrl(bar));
    bar.Realize();
    bar.ToggleTool(id);
    assert.equal(bar.GetToolState(id), true);
    assert.throws(() => bar.AddTool(wx.wxID_ANY, 'No icon'), /needs a wxBitmap/);
    assert.throws(() => bar.ToggleTool(99999), RangeError);
});

test('grid bag and wrap sizers', () => {
    const parent = frame();
    const panels = Array.from({ length: 6 }, () => new wx.wxPanel(parent, wx.wxID_ANY, null, [50, 50]));
    const grid = new wx.wxGridBagSizer();
    grid.Add(panels[0], [0, 0], [1, 2], wx.wxEXPAND);
    grid.Add(panels[1], [1, 0]);
    grid.Add(panels[2], [1, 1]);
    assert.throws(() => grid.Add(panels[3], [0, 1]), /already used/);
    assert.throws(() => grid.Add(panels[3], [2, 0], [0, 1]), RangeError);
    parent.SetSizerAndFit(grid);
    assert.equal(panels[0].GetSize().width, 100);

    const host = new wx.wxPanel(parent, wx.wxID_ANY, null, [120, 200]);
    const wrap = new wx.wxWrapSizer(wx.wxHORIZONTAL);
    const items = Array.from({ length: 3 }, () => new wx.wxPanel(host, wx.wxID_ANY, null, [50, 50]));
    for (const item of items) wrap.Add(item);
    host.SetSizer(wrap);
    host.Layout();
    assert.deepEqual(items[2].GetPosition(), { x: 0, y: 50 });
    assert.equal(wrap.Detach(items[2]), true);
    wrap.Add(items[2]);
});

test('asynchronous modal dialogs let Node run', { timeout: 10000 }, async () => {
    const parent = frame();
    parent.Show();
    const done = app.MainLoop();
    const dialog = new wx.wxDialog(parent, wx.wxID_ANY, 'Async');
    const result = dialog.ShowModalAsync();
    assert.throws(() => dialog.ShowModalAsync(), /already shown/);
    assert.equal(parent.IsEnabled(), false);
    await wait(50);
    dialog.EndModal(42);
    assert.equal(await result, 42);
    assert.equal(parent.IsEnabled(), true);

    const closed = dialog.ShowModalAsync();
    await wait(50);
    dialog.Close();
    assert.equal(await closed, wx.wxID_CANCEL);

    const ok = new wx.wxButton(dialog, wx.wxID_OK, 'OK');
    const accepted = dialog.ShowModalAsync();
    assert.equal(dialog.IsShown(), true);
    wx.wxPostEvent(ok, wx.wxEVT_BUTTON);
    assert.equal(await accepted, wx.wxID_OK);

    const destroyed = dialog.ShowModalAsync();
    dialog.Destroy();
    assert.equal(await destroyed, wx.wxID_CANCEL);
    assert.equal(parent.IsEnabled(), true);
    assert.throws(() => new wx.wxMessageDialog(parent, 'x').ShowModalAsync(), /only supports ShowModal/);
    app.ExitMainLoop();
    await done;
});
