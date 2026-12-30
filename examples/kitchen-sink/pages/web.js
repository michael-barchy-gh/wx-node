'use strict';
const wx = require('../../..');

const HTML = `<title>Local page</title>
<body style="font-family: sans-serif">
<h3>A page made in Node</h3>
<button onclick="window.node.postMessage('Hello from the page')">Send a message to Node</button>
<p id="answer"></p>`;

function buildHtml(page) {
    const section = page.AddSection('wxHtmlWindow: simple HTML, without a web engine');
    const html = new wx.wxHtmlWindow(section.box, wx.wxID_ANY, null, null, wx.wxHW_SCROLLBAR_AUTO);
    html.SetPage(
        '<h3>Title</h3><p>Some <b>bold</b> and <font color="red">red</font> text, <a href="link">a link</a>.</p>',
    );
    html.Bind(wx.wxEVT_HTML_LINK_CLICKED, (event) => page.Log(`Link: ${event.url}`));
    section.AddWide(html, 110);
    section.AddButtons({
        AppendToPage: () => html.AppendToPage('<p>One more paragraph</p>'),
        ToText: () => page.Log(html.ToText()),
    });
}

function buildWebView(page) {
    const section = page.AddSection('wxWebView');
    if (!wx.native.wxWebView_new) {
        section.AddRow('wx-node was built without wxWebView, as by default on Linux: see WX_NODE_WEBVIEW');
        return;
    }
    const { box } = section;
    const view = new wx.wxWebView(box);
    page.LogEvents(
        view,
        'wxEVT_WEBVIEW_NAVIGATING',
        'wxEVT_WEBVIEW_NAVIGATED',
        'wxEVT_WEBVIEW_LOADED',
        'wxEVT_WEBVIEW_ERROR',
        'wxEVT_WEBVIEW_TITLE_CHANGED',
    );
    view.Bind(wx.wxEVT_WEBVIEW_NEWWINDOW, (event) => view.LoadURL(event.url));
    view.Bind(wx.wxEVT_WEBVIEW_SCRIPT_MESSAGE_RECEIVED, (event) => {
        page.Log(`Message for ${event.messageHandler}: ${event.GetString()}`);
    });
    page.Log(`Script message handler: ${view.AddScriptMessageHandler('node')}`);
    view.SetPage(HTML);
    const address = new wx.wxTextCtrl(
        box,
        wx.wxID_ANY,
        'https://docs.wxwidgets.org/stable/',
        null,
        [page.FromDIP(320), -1],
        wx.wxTE_PROCESS_ENTER,
    );
    address.Bind(wx.wxEVT_TEXT_ENTER, () => view.LoadURL(address.GetValue()));
    section.AddRow('Address, then Enter', address);
    section.AddWide(view, 260);
    section.AddButtons({
        Back: () => view.CanGoBack() && view.GoBack(),
        Forward: () => view.CanGoForward() && view.GoForward(),
        Reload: () => view.Reload(),
        Stop: () => view.IsBusy() && view.Stop(),
        'Local page': () => view.SetPage(HTML),
        'Where am I?': () => page.Log(`${view.GetCurrentTitle()}: ${view.GetCurrentURL()}`),
    });
    section.AddInteractiveButtons({
        RunScriptAsync: async () => {
            try {
                page.Log(`The title in the page: ${await view.RunScriptAsync('document.title')}`);
            } catch (error) {
                page.Log(`The script failed: ${error.message}`);
            }
        },
    });
}

function build(page) {
    buildHtml(page);
    buildWebView(page);
}

module.exports = { title: 'Web', build };
