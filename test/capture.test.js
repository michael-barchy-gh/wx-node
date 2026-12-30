'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');
const wx = require('..');

const app = new wx.wxApp();

/** Runs check(frame, first, second) with two panels shown in a frame, and the main loop running. */
async function withPanels(check) {
    const frame = new wx.wxFrame(null, wx.wxID_ANY, 'Capture', null, [300, 200]);
    const first = new wx.wxPanel(frame, wx.wxID_ANY, [0, 0], [100, 100]);
    const second = new wx.wxPanel(frame, wx.wxID_ANY, [100, 0], [100, 100]);
    assert.throws(() => first.CaptureMouse(), /shown on the screen/);
    const done = app.MainLoop();
    frame.Show();
    await wait(200);
    try {
        await check(frame, first, second);
    } finally {
        if (frame.IsAlive()) frame.Destroy();
        await done;
    }
}

test('captures and releases the mouse', { timeout: 10000 }, () =>
    withPanels((frame, first, second) => {
        assert.equal(first.HasCapture(), false);
        assert.throws(() => first.ReleaseMouse(), /has not captured/);
        first.CaptureMouse();
        assert.equal(first.HasCapture(), true);
        assert.throws(() => first.CaptureMouse(), /already captured/);
        assert.throws(() => second.ReleaseMouse(), /has not captured/);

        second.CaptureMouse();
        assert.equal(first.HasCapture(), false);
        assert.throws(() => first.CaptureMouse(), /already captured/);
        assert.throws(() => first.ReleaseMouse(), /has not captured/);
        second.ReleaseMouse();
        assert.equal(first.HasCapture(), true);
        first.ReleaseMouse();
        assert.equal(first.HasCapture(), false);
    }),
);

test('a window can be destroyed while it has the mouse', { timeout: 10000 }, () =>
    withPanels(async (frame, first, second) => {
        first.CaptureMouse();
        second.CaptureMouse();
        second.Destroy();
        assert.equal(first.HasCapture(), true);
        const third = new wx.wxPanel(frame, wx.wxID_ANY, [100, 0], [100, 100]);
        await wait(50);
        third.CaptureMouse();
        first.Destroy();
        assert.equal(third.HasCapture(), true);
        third.ReleaseMouse();
        third.CaptureMouse();
        frame.Destroy();
        await wait(50);
        assert.equal(third.IsAlive(), false);
    }),
);

test('the system can take the mouse back', { timeout: 10000 }, () =>
    withPanels(async (frame, first, second) => {
        /** Disabling the window ends its capture on Windows, hiding it on Linux. */
        const lose = async (window) => {
            window.Enable(false);
            frame.Hide();
            frame.Show();
            window.Enable(true);
            await wait(100);
        };
        first.CaptureMouse();
        await lose(first);
        assert.equal(first.HasCapture(), false);

        const lost = [];
        first.Bind(wx.wxEVT_MOUSE_CAPTURE_LOST, (event) => {
            lost.push('first');
            assert.throws(() => first.ReleaseMouse(), /has not captured/);
            event.Skip();
            first.Destroy();
        });
        second.Bind(wx.wxEVT_MOUSE_CAPTURE_LOST, () => {
            lost.push('second');
            second.CaptureMouse();
        });
        first.CaptureMouse();
        second.CaptureMouse();
        await lose(second);
        assert.deepEqual(lost.sort(), ['first', 'second']);
        assert.equal(first.IsAlive(), false);
        assert.equal(second.HasCapture(), true);
        second.ReleaseMouse();
    }),
);
