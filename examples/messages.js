'use strict';
const wx = require('..');

const COUNT = 10_000;
const WORDS = 'rows are measured once shown so that each one is as high as its text needs'.split(' ');
const textOf = (index) =>
    `${index}. ${Array.from({ length: 3 + ((index * 7) % 40) }, (_, i) => WORDS[(index + i) % WORDS.length]).join(' ')}`;

class MessagesApp extends wx.wxApp {
    OnInit() {
        const frame = new wx.wxFrame(null, wx.wxID_ANY, `wx-node messages: ${COUNT} rows`);
        frame.CreateStatusBar();
        new wx.wxRecycledList(frame, wx.wxID_ANY, null, null, {
            count: COUNT,
            createRow: (parent) => {
                const row = new wx.wxPanel(parent);
                const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
                row.text = new wx.wxStaticText(row, wx.wxID_ANY, '', null, null, wx.wxST_WRAP);
                sizer.Add(row.text, 0, wx.wxEXPAND | wx.wxALL, frame.FromDIP(10));
                row.SetSizer(sizer);
                return row;
            },
            bindRow: (row, index) => {
                row.SetBackgroundColour(0 === index % 2 ? '#ffffff' : '#eef2ff');
                row.text.SetLabel(textOf(index));
            },
            onVisibleRows: (first, last) => frame.SetStatusText(`Rows ${first} to ${last}`),
        });
        frame.SetClientSize([frame.FromDIP(420), frame.FromDIP(420)]);
        frame.Show();
        frame.Centre();
        return true;
    }
}

new MessagesApp().MainLoop();
