'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const wx = require('..');

const app = new wx.wxApp();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('events, timers and I/O work during the main loop', async () => {
    const frame = new wx.wxFrame(null, wx.wxID_ANY, 'Loop');
    const button = new wx.wxButton(frame, wx.wxID_ANY, 'Go');
    const log = [];
    const done = app.MainLoop();

    button.Bind(wx.wxEVT_BUTTON, (event) => {
        log.push('button');
        assert.equal(event.GetEventObject(), button);
        event.Skip();
    });
    const onFrame = (event) => log.push(`frame ${event.GetString()} ${event.GetInt()}`);
    frame.Bind(wx.wxEVT_BUTTON, onFrame, button);
    wx.wxPostEvent(button, wx.wxEVT_BUTTON, { string: 'é', int: 3 });
    assert.deepEqual(log, []);
    await wait(100);
    assert.deepEqual(log, ['button', 'frame é 3']);

    assert.equal(frame.Unbind(wx.wxEVT_BUTTON, onFrame, button), true);
    assert.equal(frame.Unbind(wx.wxEVT_BUTTON, onFrame, button), false);
    wx.wxPostEvent(button, wx.wxEVT_BUTTON);
    await wait(100);
    assert.deepEqual(log.slice(2), ['button']);
    assert.ok((await readFile(__filename)).length > 0);

    let vetoes = 0;
    frame.Bind(wx.wxEVT_CLOSE_WINDOW, (event) => {
        if (0 === vetoes++) event.Veto();
        else event.Skip();
    });
    assert.equal(frame.Close(), false);
    assert.equal(frame.IsAlive(), true);
    assert.equal(frame.Close(), true);
    await done;
    assert.equal(frame.IsAlive(), false);
});

test('the loop can run again, and be ended by hand', async () => {
    const frame = new wx.wxFrame(null);
    const done = app.MainLoop();
    await assert.rejects(app.MainLoop(), /already running/);
    setTimeout(() => app.ExitMainLoop(), 30);
    await done;
    frame.Destroy();
});

test('modal dialogs block, and return what EndModal() is given', () => {
    const dialog = new wx.wxDialog(null, wx.wxID_ANY, 'Modal');
    dialog.Bind(wx.wxEVT_BUTTON, () => dialog.EndModal(42));
    wx.wxPostEvent(dialog, wx.wxEVT_BUTTON);
    assert.equal(dialog.ShowModal(), 42);
    dialog.Destroy();
});
