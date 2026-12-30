'use strict';
const wx = require('../../..');

const COUNT = 10_000;
const isHeader = (index) => 0 === index % 20;

function buildFixed(page) {
    const section = page.AddSection(`wxRecycledList: ${COUNT} rows of two types`);
    const bold = new wx.wxFont(11, wx.wxFONTFAMILY_DEFAULT, wx.wxFONTSTYLE_NORMAL, wx.wxFONTWEIGHT_BOLD);
    const selected = new Set();
    const list = new wx.wxRecycledList(section.box, wx.wxID_ANY, null, null, {
        count: COUNT,
        rowHeight: (index) => page.FromDIP(isHeader(index) ? 40 : 32),
        rowType: isHeader,
        scrollStep: page.FromDIP(16),
        createRow: (parent, header) => {
            const row = new wx.wxPanel(parent);
            const sizer = new wx.wxBoxSizer(wx.wxHORIZONTAL);
            row.text = new wx.wxStaticText(row);
            sizer.Add(row.text, 1, wx.wxALIGN_CENTER_VERTICAL | wx.wxLEFT, page.gap);
            if (header) {
                row.text.SetFont(bold);
                row.SetBackgroundColour('#e0e7ff');
            } else {
                row.check = new wx.wxCheckBox(row, wx.wxID_ANY, 'Select');
                row.check.Bind(wx.wxEVT_CHECKBOX, () => {
                    const index = list.GetRowIndex(row.check);
                    if (row.check.GetValue()) selected.add(index);
                    else selected.delete(index);
                    page.Log(`${selected.size} rows selected`);
                });
                sizer.Add(row.check, 0, wx.wxALIGN_CENTER_VERTICAL | wx.wxRIGHT, page.gap);
            }
            row.SetSizer(sizer);
            return row;
        },
        bindRow: (row, index) => {
            row.text.SetLabel(isHeader(index) ? `Section ${index / 20}` : `Row ${index}`);
            row.check?.SetValue(selected.has(index));
        },
        onVisibleRows: (first, last) => page.frame.SetStatusText(`Rows ${first} to ${last}`),
    });
    section.AddWide(list, 190);
    section.AddButtons({
        'ScrollToRow(5000)': () => list.ScrollToRow(Math.min(5000, list.GetRowCount() - 1)),
        'Add 10 rows': () => list.SetRowCount(list.GetRowCount() + 10),
        'Unselect all': () => {
            selected.clear();
            list.RefreshRows();
        },
        'Visible rows': () => {
            const [first, last] = list.GetVisibleRows() ?? [];
            page.Log(`Rows ${first} to ${last}, the first shows: ${list.GetRow(first)?.text.GetLabel()}`);
        },
    });
}

function buildMeasured(page) {
    const section = page.AddSection('wxRecycledList: rows of automatic height');
    const list = new wx.wxRecycledList(section.box, wx.wxID_ANY, null, null, {
        count: COUNT,
        estimatedRowHeight: page.FromDIP(50),
        createRow: (parent) => {
            const row = new wx.wxPanel(parent);
            const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
            row.text = new wx.wxStaticText(row, wx.wxID_ANY, '', null, null, wx.wxST_WRAP);
            sizer.Add(row.text, 0, wx.wxEXPAND | wx.wxALL, page.gap);
            row.SetSizer(sizer);
            return row;
        },
        bindRow: (row, index) => {
            row.SetBackgroundColour(0 === index % 2 ? '#ffffff' : '#eef2ff');
            row.text.SetLabel(`${index}. ${'This row is as high as its text needs. '.repeat(1 + ((index * 7) % 12))}`);
        },
    });
    section.AddWide(list, 190);
}

function build(page) {
    buildFixed(page);
    buildMeasured(page);
}

module.exports = { title: 'Long lists', build };
