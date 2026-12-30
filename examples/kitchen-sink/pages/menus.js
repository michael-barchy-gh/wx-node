'use strict';
const wx = require('../../..');
const { circle } = require('../page');

function createMenu(page) {
    const menu = new wx.wxMenu();
    const ids = {
        copy: menu.Append(wx.wxID_COPY),
        item: menu.Append(wx.wxID_ANY, 'An item', 'Its help is in the status bar'),
        check: menu.AppendCheckItem(wx.wxID_ANY, 'A check item'),
    };
    menu.AppendSeparator();
    ids.left = menu.AppendRadioItem(wx.wxID_ANY, 'Left');
    ids.right = menu.AppendRadioItem(wx.wxID_ANY, 'Right');
    const more = new wx.wxMenu();
    ids.sub = more.Append(wx.wxID_ANY, 'In a submenu');
    menu.AppendSubMenu(more, 'More');
    for (const [name, id] of Object.entries(ids)) {
        page.Bind(wx.wxEVT_MENU, () => page.Log(`Menu item: ${name}`), id);
    }
    return { menu, ids };
}

function buildMenu(page) {
    const section = page.AddSection('wxMenu: right click on this page, or use the buttons');
    const { menu, ids } = createMenu(page);
    page.Bind(wx.wxEVT_CONTEXT_MENU, () => page.PopupMenu(menu));
    let hasItem = true;
    section.AddInteractiveButtons({ PopupMenu: () => page.PopupMenu(menu, [page.FromDIP(40), page.FromDIP(60)]) });
    section.AddButtons({
        'Check an item': () => {
            menu.Check(ids.check, !menu.IsChecked(ids.check));
            page.Log(`${menu.GetLabel(ids.check)}: ${menu.IsChecked(ids.check)}`);
        },
        'Disable an item': () => {
            menu.Enable(ids.right, !menu.IsEnabled(ids.right));
            page.Log(`${menu.GetLabel(ids.right)} enabled: ${menu.IsEnabled(ids.right)}`);
        },
        'Rename an item': () => hasItem && menu.SetLabel(ids.item, `${menu.GetLabel(ids.item)}!`),
        'Delete an item': () => {
            if (hasItem) menu.Delete(ids.item);
            hasItem = false;
        },
        'Menu bar': () => page.Log(`The menu bar has ${page.frame.GetMenuBar().GetMenuCount()} menus`),
    });
}

function buildToolBar(page) {
    const section = page.AddSection('wxToolBar');
    const bar = new wx.wxToolBar(section.box, wx.wxID_ANY, null, null, wx.wxTB_HORIZONTAL | wx.wxTB_TEXT);
    const size = page.FromDIP(16);
    const add = (label, colour, kind) => bar.AddTool(wx.wxID_ANY, label, circle(colour, size), `${label} tool`, kind);
    const normal = add('Normal', 'crimson', wx.wxITEM_NORMAL);
    const check = add('Check', 'seagreen', wx.wxITEM_CHECK);
    bar.AddSeparator();
    const choice = new wx.wxChoice(bar, wx.wxID_ANY, null, null, ['A control', 'in the tool bar']);
    choice.SetSelection(0);
    bar.AddControl(choice, 'Control');
    bar.AddStretchableSpace();
    const last = add('Last', 'orange', wx.wxITEM_NORMAL);
    bar.Realize();
    page.LogEvents(bar, 'wxEVT_TOOL');
    section.AddWide(bar);
    let hasLast = true;
    section.AddButtons({
        ToggleTool: () => {
            bar.ToggleTool(check, !bar.GetToolState(check));
            page.Log(`Check tool: ${bar.GetToolState(check)}`);
        },
        EnableTool: () => bar.EnableTool(normal, !bar.GetToolEnabled(normal)),
        DeleteTool: () => {
            if (hasLast) bar.DeleteTool(last);
            hasLast = false;
        },
        'Bar of the window': () => page.Log(`The window has a ${page.frame.GetToolBar().GetClassName()}`),
    });
}

function buildStatusBar(page) {
    const section = page.AddSection('wxStatusBar');
    section.AddButtons({
        SetStatusText: () => page.frame.GetStatusBar().SetStatusText(`Written at ${new Date().toLocaleTimeString()}`),
        GetStatusText: () => page.Log(`Status bar: ${page.frame.GetStatusBar().GetStatusText(1)}`),
    });
}

function build(page) {
    buildMenu(page);
    buildToolBar(page);
    buildStatusBar(page);
}

module.exports = { title: 'Menus and bars', build };
