'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const wx = require('..');

const directory = path.join(__dirname, '../examples/kitchen-sink');
const source = fs
    .readdirSync(directory, { recursive: true })
    .filter((name) => name.endsWith('.js'))
    .map((name) => fs.readFileSync(path.join(directory, name), 'utf8'))
    .join('\n');

const NOT_SHOWN = new Set([
    'wxEVT_WEBVIEW_SCRIPT_RESULT',
    'AddWindow',
    'AddSizer',
    'MoveChildren',
    'EnableRecycling',
    'AdjustScrolling',
]);
const ABSTRACT = ['wxObject', 'wxEvent', 'wxTopLevelWindow', 'wxBookCtrlBase', 'wxControl', 'wxDC', 'wxSizer'];
const MADE_BY_OTHERS = ['wxStatusBar', 'wxGraphicsBrush', 'wxGraphicsPath'];

const isMentioned = (name) => new RegExp(`\\b${name}\\b`).test(source);

test('every class, method and event is in the kitchen sink', () => {
    const missing = [];
    for (const [name, value] of Object.entries(wx)) {
        if (name.startsWith('wxEVT_') && !isMentioned(name)) missing.push(name);
        if ('function' !== typeof value) continue;
        if (!ABSTRACT.includes(name) && !MADE_BY_OTHERS.includes(name) && !isMentioned(name)) missing.push(name);
        const methods = [...Object.getOwnPropertyNames(value.prototype ?? {}), ...Object.getOwnPropertyNames(value)];
        for (const method of methods.filter((method) => /^[A-Z]/.test(method))) {
            if (!isMentioned(method)) missing.push(`${name}.${method}`);
        }
    }
    assert.deepEqual(
        missing.filter((name) => !NOT_SHOWN.has(name.split('.').pop())),
        [],
    );
});

test('all the pages open, and their buttons work', { timeout: 60000, skip: process.platform === 'darwin' && 'macOS layout and timing' }, async () => {
    const { MainFrame } = require(path.join(directory, 'main-frame'));
    const app = new wx.wxApp();
    const frame = new MainFrame(app);
    app.SetTopWindow(frame);
    frame.Show();
    const done = app.MainLoop();
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const findButtons = (window) =>
        window.GetChildren().flatMap((child) => (child instanceof wx.wxButton ? [child] : findButtons(child)));

    const findWide = (window) => {
        const { width } = window.GetClientSize();
        const isWide = (child) => width < child.GetPosition().x + child.GetSize().width;
        return window.GetChildren().filter((child) => child.IsShown() && isWide(child));
    };

    const tooWide = [];
    try {
        for (const [index, title] of frame.GetTitles().entries()) {
            frame.ShowPage(index);
            await wait(20);
            const page = frame.book.GetPage(frame.book.GetSelection());
            for (const window of [page, ...page.GetChildren()].flatMap(findWide)) {
                tooWide.push(`${title}: ${window.GetClassName()} ${window.GetLabel()}`);
            }
            for (const button of findButtons(page)) {
                if (!button.IsAlive() || !button.IsEnabled() || 'interactive' === button.GetName()) continue;
                wx.wxPostEvent(button, wx.wxEVT_BUTTON, { id: button.GetId() });
                await wait(15);
            }
        }
        assert.deepEqual(tooWide, []);
        assert.match(frame.logger.GetValue(), /The parent also has it, from a wxPanel/);
    } finally {
        frame.Destroy();
        await done;
    }
});
