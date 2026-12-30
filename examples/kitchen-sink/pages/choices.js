'use strict';
const wx = require('../../..');

const FRUITS = ['Apple', 'Banana', 'Cherry', 'Grape', 'Lemon'];

function build(page) {
    const drop = page.AddSection('wxChoice, wxComboBox');
    const choice = new wx.wxChoice(drop.box, wx.wxID_ANY, null, null, FRUITS);
    choice.SetSelection(1);
    page.LogEvents(choice, 'wxEVT_CHOICE');
    const combo = new wx.wxComboBox(drop.box, wx.wxID_ANY, '', null, [page.FromDIP(160), -1], FRUITS);
    combo.SetHint('Pick or type');
    page.LogEvents(combo, 'wxEVT_COMBOBOX', 'wxEVT_TEXT');
    const readOnly = new wx.wxComboBox(drop.box, wx.wxID_ANY, 'Cherry', null, null, FRUITS, wx.wxCB_READONLY);
    drop.AddRow('Choice', choice, 'Combo box', combo, 'Read only', readOnly);
    drop.AddButtons({
        'SetValue (event)': () => combo.SetValue('Mango'),
        'ChangeValue (no event)': () => combo.ChangeValue('Papaya'),
        GetValue: () => page.Log(`Choice: ${choice.GetStringSelection()}, combo box: ${combo.GetValue()}`),
    });

    const lists = page.AddSection('wxListBox');
    const size = [page.FromDIP(180), page.FromDIP(130)];
    const single = new wx.wxListBox(lists.box, wx.wxID_ANY, null, size, FRUITS, wx.wxLB_SINGLE);
    const multiple = new wx.wxListBox(lists.box, wx.wxID_ANY, null, size, FRUITS, wx.wxLB_EXTENDED);
    page.LogEvents(single, 'wxEVT_LISTBOX', 'wxEVT_LISTBOX_DCLICK');
    multiple.Bind(wx.wxEVT_LISTBOX, () => page.Log(`Selected: ${multiple.GetSelections().join(', ')}`));
    lists.AddRow('Single', single, 'Several, with Ctrl or Shift', multiple);
    lists.AddButtons({
        Append: () => page.Log(`Last item: ${single.Append(['Orange', 'Peach'])}`),
        FindString: () => {
            const index = single.FindString('Cherry');
            single.SetSelection(index);
            page.Log(wx.wxNOT_FOUND === index ? 'No cherry' : `${single.GetString(index)} is at ${index}`);
        },
        Delete: () => {
            const index = single.GetSelection();
            if (wx.wxNOT_FOUND !== index) single.Delete(index);
        },
        GetStrings: () => page.Log(`${single.GetCount()} items: ${single.GetStrings().join(', ')}`),
        Clear: () => single.Clear(),
        Set: () => single.Set(FRUITS),
    });
}

module.exports = { title: 'Choices and lists', build };
