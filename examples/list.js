'use strict';
const wx = require('..');

const COUNT = 100_000;
const isHeader = (index) => 0 === index % 20;

class ListApp extends wx.wxApp {
    OnInit() {
        const frame = new wx.wxFrame(null, wx.wxID_ANY, `wx-node list: ${COUNT} rows`);
        frame.CreateStatusBar();
        const bold = new wx.wxFont(11, wx.wxFONTFAMILY_DEFAULT, wx.wxFONTSTYLE_NORMAL, wx.wxFONTWEIGHT_BOLD);
        const list = new wx.wxRecycledList(frame, wx.wxID_ANY, null, null, {
            count: COUNT,
            rowHeight: (index) => frame.FromDIP(isHeader(index) ? 44 : 34),
            rowType: isHeader,
            createRow: (parent, header) => {
                const row = new wx.wxPanel(parent);
                const sizer = new wx.wxBoxSizer(wx.wxHORIZONTAL);
                row.text = new wx.wxStaticText(row);
                sizer.Add(row.text, 1, wx.wxALIGN_CENTER_VERTICAL | wx.wxLEFT, frame.FromDIP(12));
                if (header) {
                    row.text.SetFont(bold);
                    row.SetBackgroundColour('#e0e7ff');
                } else {
                    const button = new wx.wxButton(row, wx.wxID_ANY, 'Select');
                    button.Bind(wx.wxEVT_BUTTON, () => frame.SetStatusText(`Selected ${list.GetRowIndex(row)}`));
                    sizer.Add(button, 0, wx.wxALIGN_CENTER_VERTICAL | wx.wxRIGHT, frame.FromDIP(12));
                }
                row.SetSizer(sizer);
                return row;
            },
            bindRow: (row, index) => row.text.SetLabel(isHeader(index) ? `Section ${index / 20}` : `Row ${index}`),
            onVisibleRows: (first, last) => frame.SetStatusText(`Rows ${first} to ${last}`),
        });
        frame.SetClientSize([frame.FromDIP(420), frame.FromDIP(420)]);
        frame.Show();
        frame.Centre();
        return true;
    }
}

new ListApp().MainLoop();
