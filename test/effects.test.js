'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const wx = require('..');

new wx.wxApp();

test('all the effects show and hide', () => {
    const frame = new wx.wxFrame(null);
    const panel = new wx.wxPanel(frame, wx.wxID_ANY, null, [50, 50]);
    frame.Show();
    for (const name of Object.keys(wx).filter((name) => name.startsWith('wxSHOW_EFFECT_'))) {
        assert.equal(panel.HideWithEffect(wx[name], 10), true, `hide with ${name}`);
        assert.equal(panel.IsShown(), false);
        assert.equal(panel.ShowWithEffect(wx[name], 10), true, `show with ${name}`);
        assert.equal(panel.IsShown(), true);
    }
    const book = new wx.wxSimplebook(frame);
    for (const effect of [-1, 1000]) {
        assert.throws(() => panel.ShowWithEffect(effect), RangeError);
        assert.throws(() => panel.HideWithEffect(effect), RangeError);
        assert.throws(() => book.SetEffects(effect), RangeError);
        assert.throws(() => book.SetEffects(wx.wxSHOW_EFFECT_NONE, effect), RangeError);
    }
    frame.Destroy();
});

test('pages can blend without an error of the system', () => {
    const script = `
    const wx = require(${JSON.stringify(path.join(__dirname, '..'))});
    const app = new wx.wxApp();
    const frame = new wx.wxFrame(null);
    const book = new wx.wxSimplebook(frame);
    for (const text of ['One', 'Two']) book.AddPage(new wx.wxPanel(book), text);
    frame.Show();
    book.SetEffects(wx.wxSHOW_EFFECT_BLEND, wx.wxSHOW_EFFECT_BLEND, 10);
    book.SetSelection(1);
    console.log([0, 1].map((page) => book.GetPage(page).IsShown()).join());
    app.MainLoop();
    frame.Close();`;
    const { status, stdout, stderr } = spawnSync(process.execPath, ['-e', script], {
        encoding: 'utf8',
        timeout: 20000,
    });
    assert.deepEqual({ status, stdout, stderr }, { status: 0, stdout: 'false,true\n', stderr: '' });
});
