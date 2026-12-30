'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test(
    'works in an executable which is not named node',
    { skip: 'win32' !== process.platform && 'only for Windows' },
    () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-node-'));
        try {
            const executable = path.join(directory, 'my-app.exe');
            fs.copyFileSync(process.execPath, executable);
            const script = `
        const wx = require(${JSON.stringify(path.join(__dirname, '..'))});
        const app = new wx.wxApp();
        const frame = new wx.wxFrame(null);
        app.MainLoop();
        frame.Bind(wx.wxEVT_BUTTON, () => { console.log('event'); frame.Close(); });
        wx.wxPostEvent(frame, wx.wxEVT_BUTTON);`;
            const { status, stdout, stderr } = spawnSync(executable, ['-e', script], {
                encoding: 'utf8',
                timeout: 20000,
            });
            assert.deepEqual({ status, stdout, stderr }, { status: 0, stdout: 'event\n', stderr: '' });
        } finally {
            fs.rmSync(directory, { recursive: true, force: true, maxRetries: 5 });
        }
    },
);
