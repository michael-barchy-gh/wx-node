'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const wx = require('..');

const app = new wx.wxApp();

test('HTML window', () => {
    const frame = new wx.wxFrame(null);
    const html = new wx.wxHtmlWindow(frame);
    html.SetPage('<h1>Title</h1><p>Text</p>');
    assert.match(html.ToText(), /Title\s+Text/);
    frame.Destroy();
});

test('web view', { skip: !wx.native.wxWebView_new && 'built without wxWebView', timeout: 25000 }, async () => {
    const frame = new wx.wxFrame(null, wx.wxID_ANY, 'Web', null, [400, 300]);
    const view = new wx.wxWebView(frame);
    frame.Show();
    const done = app.MainLoop();
    const loaded = new Promise((resolve, reject) => {
        view.Bind(wx.wxEVT_WEBVIEW_TITLE_CHANGED, (event) => 'Ready' === event.GetString() && resolve());
        view.Bind(wx.wxEVT_WEBVIEW_ERROR, (event) => reject(new Error(event.GetString())));
    });
    view.SetPage('<title>Ready</title><p id="p">Hello</p>');
    await loaded;
    assert.equal(await view.RunScriptAsync('document.getElementById("p").textContent + (1 + 2)'), 'Hello3');
    await assert.rejects(view.RunScriptAsync('missing.value'));
    frame.Destroy();
    await done;
});
