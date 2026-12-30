'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

function run(body) {
    const script = `
    const wx = require(${JSON.stringify(path.join(__dirname, '..'))});
    const app = new wx.wxApp();
    const frame = new wx.wxFrame(null);
    ${body}`;
    return new Promise((resolve) => {
        const child = spawn(process.execPath, ['-e', script], { timeout: 20000 });
        let stderr = '';
        child.stderr.on('data', (data) => {
            stderr += data;
        });
        child.on('close', (code) => resolve({ code, stderr }));
    });
}

const cases = {
    'ends when the last window closes': ['app.MainLoop(); frame.Close();', 0],
    'ends without a main loop': ['', 0],
    'process.exit() with a window open': ['app.MainLoop(); setTimeout(() => process.exit(3), 50);', 3],
    'process.exit() in an event handler': [
        'app.MainLoop(); frame.Bind(wx.wxEVT_BUTTON, () => process.exit(4)); wx.wxPostEvent(frame, wx.wxEVT_BUTTON);',
        4,
    ],
    'ends while JS keeps a path and a gradient': [
        `const panel = new wx.wxPanel(frame); panel.SetBackgroundStyle(wx.wxBG_STYLE_PAINT); globalThis.kept = [];
     panel.Bind(wx.wxEVT_PAINT, () => {
         const gc = wx.wxGraphicsContext.Create(new wx.wxPaintDC(panel));
         const path = gc.CreatePath(); path.AddRectangle(0, 0, 9, 9);
         const brush = gc.CreateLinearGradientBrush(0, 0, 9, 9, [['red', 0], ['blue', 1]]);
         gc.SetBrush(brush); gc.FillPath(path); kept.push(path, brush); frame.Close();
     });
     frame.Show(); app.MainLoop().then(() => { if (0 === kept.length) process.exitCode = 5; });`,
        0,
    ],
    'an error in an event handler is an uncaught exception': [
        'app.MainLoop(); frame.Bind(wx.wxEVT_BUTTON, () => { throw new Error("oops"); }); wx.wxPostEvent(frame, wx.wxEVT_BUTTON);',
        (code) => 0 !== code && null !== code,
        /oops/,
    ],
    'uncaughtException handlers keep the app running': [
        `process.on('uncaughtException', () => frame.Close()); app.MainLoop();
     frame.Bind(wx.wxEVT_BUTTON, () => { throw new Error("oops"); }); wx.wxPostEvent(frame, wx.wxEVT_BUTTON);`,
        0,
    ],
};

for (const [name, [body, code, stderr]] of Object.entries(cases)) {
    test(name, { concurrency: true }, async () => {
        const result = await run(body);
        if ('function' === typeof code) assert.ok(code(result.code), `exit code ${result.code}`);
        else assert.equal(result.code, code, result.stderr);
        if (stderr) assert.match(result.stderr, stderr);
        else assert.equal(result.stderr, '');
    });
}
