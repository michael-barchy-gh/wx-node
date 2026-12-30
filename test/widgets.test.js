'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const wx = require('..');

test('a wxApp is required, and only one', () => {
    assert.throws(() => new wx.wxFrame(null), /Create a wxApp first/);
    new wx.wxApp();
    assert.throws(() => new wx.wxApp(), /only one/);
});

const frame = () => new wx.wxFrame(null, wx.wxID_ANY, 'Test');

test('the native layer works with ids', () => {
    const id = wx.native.wxFrame_new(null, wx.wxID_ANY, 'Été 日本 🎉');
    assert.equal(typeof id, 'number');
    assert.ok(id > 0);
    assert.equal(wx.native.wxTopLevelWindow_GetTitle(id), 'Été 日本 🎉');
});

test('windows keep their JS object', () => {
    class MyFrame extends wx.wxFrame {}
    const f = new MyFrame(null, 1234, 'Mine');
    const panel = new wx.wxPanel(f);
    assert.equal(f.GetTitle(), 'Mine');
    assert.equal(f.GetId(), 1234);
    assert.equal(panel.GetParent(), f);
    assert.deepEqual(f.GetChildren(), [panel]);
    assert.equal(f.GetParent(), null);
    const bar = f.CreateStatusBar();
    assert.ok(bar instanceof wx.wxStatusBar);
    assert.equal(f.GetStatusBar(), bar);
    f.SetStatusText('ready');
    assert.equal(bar.GetStatusText(), 'ready');
});

test('controls', () => {
    const p = new wx.wxPanel(frame());
    const text = new wx.wxTextCtrl(p, wx.wxID_ANY, 'abc');
    text.AppendText('def');
    assert.equal(text.GetValue(), 'abcdef');
    const check = new wx.wxCheckBox(p, wx.wxID_ANY, 'Check');
    check.SetValue(true);
    assert.equal(check.GetValue(), true);
    const slider = new wx.wxSlider(p, wx.wxID_ANY, 5, 0, 10);
    slider.SetValue(7);
    assert.equal(slider.GetValue(), 7);
    const spin = new wx.wxSpinCtrl(p, wx.wxID_ANY, '', null, null, wx.wxSP_ARROW_KEYS, 0, 10, 3);
    assert.equal(spin.GetValue(), 3);
    const gauge = new wx.wxGauge(p, wx.wxID_ANY, 50);
    gauge.SetValue(20);
    assert.equal(gauge.GetValue(), 20);
    for (const list of [
        new wx.wxChoice(p, wx.wxID_ANY, null, null, ['a', 'b']),
        new wx.wxListBox(p, wx.wxID_ANY, null, null, ['a', 'b']),
        new wx.wxComboBox(p, wx.wxID_ANY, '', null, null, ['a', 'b']),
    ]) {
        list.Append('c');
        list.SetSelection(2);
        assert.equal(list.GetSelection(), 2);
        assert.equal(list.GetStringSelection(), 'c');
        assert.deepEqual(list.GetStrings(), ['a', 'b', 'c']);
        assert.throws(() => list.GetString(9), RangeError);
    }
    const radio = new wx.wxRadioBox(p, wx.wxID_ANY, 'R', null, null, ['x', 'y']);
    radio.SetSelection(1);
    assert.equal(radio.GetStringSelection(), 'y');
    new wx.wxStaticLine(p);
    new wx.wxStaticBox(p, wx.wxID_ANY, 'Box');
    new wx.wxToggleButton(p, wx.wxID_ANY, 'T').SetValue(true);
    new wx.wxRadioButton(p, wx.wxID_ANY, 'R');
    p.SetBackgroundColour('#ff0000');
    assert.throws(() => p.SetBackgroundColour('nope'), TypeError);
});

test('notebook', () => {
    const book = new wx.wxNotebook(frame());
    book.AddPage(new wx.wxPanel(book), 'One');
    book.AddPage(new wx.wxPanel(book), 'Two', true);
    assert.equal(book.GetPageCount(), 2);
    assert.equal(book.GetSelection(), 1);
});

test('sizers lay out windows and have one owner', () => {
    const f = frame();
    f.SetClientSize([300, 200]);
    const a = new wx.wxPanel(f);
    const b = new wx.wxPanel(f);
    const sizer = new wx.wxBoxSizer(wx.wxHORIZONTAL);
    sizer.Add(a, 1, wx.wxEXPAND);
    sizer.Add(b, 2, wx.wxEXPAND);
    assert.throws(() => sizer.Add(a), /already in a wxSizer/);
    assert.throws(() => sizer.Add(sizer), /itself/);
    f.SetSizer(sizer);
    f.Layout();
    assert.deepEqual(a.GetSize(), { width: 100, height: 200 });
    assert.deepEqual(b.GetSize(), { width: 200, height: 200 });
    assert.throws(() => new wx.wxPanel(f).SetSizer(sizer), /already belongs/);
    f.SetSizer(null);
    assert.throws(() => sizer.Layout(), /not a live wxSizer/);

    const grid = new wx.wxFlexGridSizer(0, 2, 5, 5);
    grid.AddGrowableCol(1);
    const box = new wx.wxStaticBoxSizer(wx.wxVERTICAL, f, 'Box');
    assert.ok(box.GetStaticBox() instanceof wx.wxStaticBox);
    grid.Add(box);
    f.SetSizerAndFit(grid);
});

test('menus', () => {
    const f = frame();
    const menu = new wx.wxMenu();
    const id = menu.AppendCheckItem(wx.wxID_ANY, 'Check me');
    menu.Check(id);
    assert.equal(menu.IsChecked(id), true);
    const plain = menu.Append(wx.wxID_ANY, 'Plain');
    assert.throws(() => menu.Check(plain), /cannot be checked/);
    assert.throws(() => menu.Check(99999), RangeError);
    const sub = new wx.wxMenu();
    sub.Append(wx.wxID_ANY, 'Deep');
    menu.AppendSubMenu(sub, 'More');
    const bar = new wx.wxMenuBar();
    bar.Append(menu, '&File');
    assert.throws(() => bar.Append(menu, 'Again'), /already added/);
    f.SetMenuBar(bar);
    assert.equal(f.GetMenuBar(), bar);
});

test('bad objects throw instead of crashing', () => {
    const f = frame();
    const panel = new wx.wxPanel(f);
    assert.throws(() => new wx.wxPanel(null), /not a live wxWindow/);
    assert.throws(() => wx.native.wxTopLevelWindow_GetTitle(panel.id), /not a live wxTopLevelWindow/);
    assert.throws(() => wx.native.wxWindow_Show(123456), /not a live wxWindow/);
    const child = new wx.wxButton(panel, wx.wxID_ANY, 'x');
    panel.Destroy();
    assert.equal(child.IsAlive(), false);
    assert.throws(() => child.GetLabel(), /already destroyed/);
});
