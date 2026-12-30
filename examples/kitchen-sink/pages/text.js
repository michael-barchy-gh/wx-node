'use strict';
const wx = require('../../..');

function buildFields(page) {
    const section = page.AddSection('wxTextCtrl');
    const { box } = section;
    const field = (value, style, width = 180) =>
        new wx.wxTextCtrl(box, wx.wxID_ANY, value, null, [page.FromDIP(width), -1], style);
    const input = field('', wx.wxTE_PROCESS_ENTER);
    input.SetHint('Type, then press Enter');
    input.SetMaxLength(30);
    page.LogEvents(input, 'wxEVT_TEXT', 'wxEVT_TEXT_ENTER');
    const password = field('secret', wx.wxTE_PASSWORD, 100);
    const right = field('42', wx.wxTE_RIGHT, 60);
    const readOnly = field('Read only', wx.wxTE_READONLY, 100);
    section.AddRow(input, 'Password', password, 'Right', right, readOnly);
    section.AddButtons({
        'SetValue (event)': () => input.SetValue('Changed, with an event'),
        'ChangeValue (no event)': () => input.ChangeValue('Changed, without'),
        GetValue: () => page.Log(`Value: ${input.GetValue()}`),
        'Allow editing': () => readOnly.SetEditable(true),
        Focus: () => {
            input.SetFocus();
            page.Log(`Has the focus: ${input.HasFocus()}`);
        },
    });
}

function buildMultiline(page) {
    const section = page.AddSection('wxTextCtrl with wxTE_MULTILINE');
    const text = new wx.wxTextCtrl(
        section.box,
        wx.wxID_ANY,
        'Several\nlines of text',
        null,
        null,
        wx.wxTE_MULTILINE | wx.wxTE_RICH2,
    );
    section.AddWide(text, 90);
    section.AddButtons({
        AppendText: () => text.AppendText('\nOne more line'),
        SelectAll: () => {
            text.SetFocus();
            text.SelectAll();
        },
        GetStringSelection: () => page.Log(`Selected: ${JSON.stringify(text.GetStringSelection())}`),
        Clear: () => text.Clear(),
    });
}

function buildSearch(page) {
    const section = page.AddSection('wxSearchCtrl');
    const search = new wx.wxSearchCtrl(section.box, wx.wxID_ANY, '', null, [page.FromDIP(240), -1]);
    search.SetHint('Search');
    search.ShowSearchButton(true);
    search.ShowCancelButton(true);
    page.LogEvents(search, 'wxEVT_SEARCH', 'wxEVT_SEARCH_CANCEL');
    section.AddRow(search);
    section.AddButtons({
        SetValue: () => search.SetValue('wxWidgets'),
        ChangeValue: () => search.ChangeValue('Node'),
        GetValue: () => page.Log(`Searching for: ${search.GetValue()}`),
    });
}

function build(page) {
    buildFields(page);
    buildMultiline(page);
    buildSearch(page);
}

module.exports = { title: 'Text', build };
