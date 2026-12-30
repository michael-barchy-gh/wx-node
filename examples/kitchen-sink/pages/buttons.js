'use strict';
const wx = require('../../..');
const { circle } = require('../page');

function buildButtons(page) {
    const section = page.AddSection('wxButton, wxToggleButton');
    const { box } = section;
    const normal = new wx.wxButton(box, wx.wxID_ANY, 'Default button');
    normal.SetDefault();
    const image = new wx.wxButton(box, wx.wxID_ANY, 'With an image');
    image.SetBitmap(circle('crimson', page.FromDIP(16)), wx.wxLEFT);
    const markup = new wx.wxButton(box);
    markup.SetLabelMarkup('<b>Bold</b> and <span foreground="red">red</span>');
    const small = new wx.wxButton(box, wx.wxID_ANY, 'Small', null, null, wx.wxBU_EXACTFIT);
    small.SetToolTip('This button uses wxBU_EXACTFIT, and has a tool tip');
    small.SetCursor(wx.wxCURSOR_HAND);
    const toggle = new wx.wxToggleButton(box, wx.wxID_ANY, 'Toggle');
    toggle.SetValue(true);
    for (const button of [normal, image, markup, small]) page.LogEvents(button, 'wxEVT_BUTTON');
    toggle.Bind(wx.wxEVT_TOGGLEBUTTON, () => page.Log(`Toggle button: ${toggle.GetValue()}`));
    section.AddRow(normal, image, markup, small, toggle);
    section.AddButtons({
        'Enable or disable': () => (normal.IsEnabled() ? normal.Disable() : normal.Enable()),
        'Change the label': () => normal.SetLabel(`${normal.GetLabel()}!`),
    });
}

function buildChecks(page) {
    const section = page.AddSection('wxCheckBox, wxRadioButton, wxRadioBox');
    const { box } = section;
    const check = new wx.wxCheckBox(box, wx.wxID_ANY, 'Check box');
    check.SetValue(true);
    check.Bind(wx.wxEVT_CHECKBOX, () => page.Log(`Check box: ${check.GetValue()}`));
    const radios = ['One', 'Two', 'Three'].map((label, index) => {
        const radio = new wx.wxRadioButton(box, wx.wxID_ANY, label, null, null, 0 === index ? wx.wxRB_GROUP : 0);
        radio.Bind(wx.wxEVT_RADIOBUTTON, () => page.Log(`Radio button ${label}: ${radio.GetValue()}`));
        return radio;
    });
    radios[1].SetValue(true);
    section.AddRow(check, ...radios);
    const colours = ['Red', 'Green', 'Blue', 'Yellow'];
    const group = new wx.wxRadioBox(box, wx.wxID_ANY, 'Radio box', null, null, colours, 2, wx.wxRA_SPECIFY_COLS);
    group.SetSelection(2);
    group.Bind(wx.wxEVT_RADIOBOX, () => page.Log(`Radio box: ${group.GetSelection()}, ${group.GetStringSelection()}`));
    section.AddRow(group);
}

function buildLabels(page) {
    const section = page.AddSection('wxStaticText, wxStaticLine');
    const { box } = section;
    const long = 'A long text which does not fit on a single line, unless the window is very large. '.repeat(3);
    const markup = new wx.wxStaticText(box);
    markup.SetLabelMarkup(
        '<b>Bold</b>, <i>italic</i>, <u>underlined</u>, <span foreground="blue" size="large">large</span>',
    );
    const coloured = new wx.wxStaticText(box, wx.wxID_ANY, ' Colours ');
    coloured.SetForegroundColour('white');
    coloured.SetBackgroundColour('rgb(99, 102, 241)');
    page.Log(`Colours: ${coloured.GetForegroundColour()} on ${coloured.GetBackgroundColour()}`);
    const wrapped = new wx.wxStaticText(box, wx.wxID_ANY, `Wrap(300): ${long}`);
    wrapped.Wrap(page.FromDIP(300));
    section.AddRow(markup, coloured, new wx.wxStaticLine(box, wx.wxID_ANY, null, [2, 24], wx.wxLI_VERTICAL), wrapped);
    section.AddWide(new wx.wxStaticLine(box));
    section.AddWide(new wx.wxStaticText(box, wx.wxID_ANY, `wxST_WRAP: ${long}`, null, null, wx.wxST_WRAP));
    section.AddWide(
        new wx.wxStaticText(
            box,
            wx.wxID_ANY,
            `wxST_ELLIPSIZE_END: ${long}`,
            null,
            [100, -1],
            wx.wxST_ELLIPSIZE_END | wx.wxST_NO_AUTORESIZE,
        ),
    );
}

function build(page) {
    buildButtons(page);
    buildChecks(page);
    buildLabels(page);
}

module.exports = { title: 'Buttons and labels', build };
