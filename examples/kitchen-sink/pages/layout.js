'use strict';
const wx = require('../../..');

const COLOURS = ['#c7d2fe', '#fbcfe8', '#bbf7d0', '#fde68a', '#bae6fd', '#ddd6fe'];

/** Coloured blocks with a number. */
function createBlocks(page, parent, count, width = 60) {
    return Array.from({ length: count }, (_, index) => {
        const block = new wx.wxStaticText(
            parent,
            wx.wxID_ANY,
            String(index + 1),
            null,
            [page.FromDIP(width), page.FromDIP(28)],
            wx.wxALIGN_CENTER_HORIZONTAL | wx.wxST_NO_AUTORESIZE,
        );
        block.SetBackgroundColour(COLOURS[index % COLOURS.length]);
        return block;
    });
}

function buildBox(page) {
    const section = page.AddSection('wxBoxSizer: proportions, spacers, hidden and detached items');
    const [first, second, third, fourth] = createBlocks(page, section.box, 4);
    const sizer = new wx.wxBoxSizer(wx.wxHORIZONTAL);
    sizer.Add(first, 1, wx.wxEXPAND);
    sizer.AddSpacer(page.FromDIP(20));
    sizer.Add(second, 2, wx.wxEXPAND);
    sizer.AddStretchSpacer(1);
    sizer.Add(third, 0, wx.wxALIGN_CENTER_VERTICAL);
    sizer.Add(fourth, 0, wx.wxLEFT, page.gap);
    sizer.SetMinSize([page.FromDIP(300), page.FromDIP(50)]);
    section.AddWide(sizer);
    let shown = true;
    let attached = true;
    section.AddButtons({
        ShowItems: () => {
            shown = !shown;
            sizer.ShowItems(shown);
            page.Layout();
        },
        'Detach or add 4': () => {
            if (attached) sizer.Detach(fourth);
            else sizer.Add(fourth, 0, wx.wxLEFT, page.gap);
            attached = !attached;
            fourth.Show(attached && shown);
            sizer.Layout();
        },
        GetMinSize: () => page.Log(`Minimum size: ${JSON.stringify(sizer.GetMinSize())}`),
    });
}

function buildGrids(page) {
    const section = page.AddSection('wxGridSizer, wxFlexGridSizer, wxGridBagSizer');
    const { box } = section;
    const gap = page.gap;
    const grid = new wx.wxGridSizer(2, 3, gap, gap);
    createBlocks(page, box, 6).forEach((block) => grid.Add(block, 0, wx.wxEXPAND));

    const flex = new wx.wxFlexGridSizer(2, 3, gap, gap);
    createBlocks(page, box, 6, 40).forEach((block) => flex.Add(block, 0, wx.wxEXPAND));
    flex.AddGrowableCol(1, 1);
    flex.AddGrowableRow(1, 1);
    flex.SetMinSize([page.FromDIP(240), page.FromDIP(90)]);

    const bag = new wx.wxGridBagSizer(gap, gap);
    const cells = [
        [
            [0, 0],
            [1, 2],
        ],
        [
            [0, 2],
            [2, 1],
        ],
        [[1, 0]],
        [[1, 1]],
    ];
    const blocks = createBlocks(page, box, cells.length);
    cells.forEach(([position, span], index) => bag.Add(blocks[index], position, span, wx.wxEXPAND));
    bag.AddGrowableCol(2);
    bag.AddGrowableRow(1);
    section.AddRow('Grid', grid, 'Bag, with spans', bag);
    section.AddRow('Flex, column 2 and row 2 grow', flex);
}

function buildWrap(page) {
    const section = page.AddSection('wxWrapSizer: resize the window');
    const sizer = new wx.wxWrapSizer(wx.wxHORIZONTAL, wx.wxREMOVE_LEADING_SPACES);
    createBlocks(page, section.box, 18).forEach((block) => sizer.Add(block, 0, wx.wxALL, page.FromDIP(3)));
    section.AddWide(sizer);
}

function buildAbsolute(page) {
    const section = page.AddSection('No sizer: SetPosition, SetSize');
    const panel = new wx.wxPanel(section.box, wx.wxID_ANY, null, null, wx.wxBORDER_SIMPLE);
    const blocks = createBlocks(page, panel, 3);
    blocks.forEach((block, index) => block.SetPosition([page.FromDIP(20 + 90 * index), page.FromDIP(10 + 15 * index)]));
    new wx.wxStaticBox(
        panel,
        wx.wxID_ANY,
        'wxStaticBox',
        [page.FromDIP(330), 4],
        [page.FromDIP(140), page.FromDIP(70)],
    );
    section.AddWide(panel, 90);
    section.AddButtons({
        Move: () => {
            const { x, y } = blocks[0].GetPosition();
            blocks[0].SetPosition([x + page.FromDIP(10), y]);
        },
        Resize: () => {
            const { width, height } = blocks[2].GetSize();
            blocks[2].SetSize({ width: width + page.FromDIP(10), height });
        },
    });
}

function buildFit(page) {
    const section = page.AddSection('Fit, Clear and size limits, in a dialog');
    section.AddButtons({
        'Compute sizes': () => {
            const dialog = new wx.wxDialog(page.frame, wx.wxID_ANY, 'Sizes');
            const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
            createBlocks(page, dialog, 3).forEach((block) => sizer.Add(block, 0, wx.wxALL, page.gap));
            dialog.SetSizerAndFit(sizer);
            page.Log(`SetSizerAndFit: ${JSON.stringify(dialog.GetSize())}`);
            dialog.SetMaxSize([page.FromDIP(500), page.FromDIP(500)]);
            sizer.Clear(true);
            page.Log(`Children after Clear: ${dialog.GetChildren().length}`);
            createBlocks(page, dialog, 6).forEach((block) => sizer.Add(block, 0, wx.wxALL, page.gap));
            page.Log(`Sizer Fit: ${JSON.stringify(sizer.Fit(dialog))}`);
            dialog.Fit();
            page.Log(`Best size: ${JSON.stringify(dialog.GetBestSize())}`);
            page.Log(`Effective minimum size: ${JSON.stringify(dialog.GetEffectiveMinSize())}`);
            dialog.Destroy();
        },
    });
}

function build(page) {
    buildBox(page);
    buildGrids(page);
    buildWrap(page);
    buildAbsolute(page);
    buildFit(page);
}

module.exports = { title: 'Layout', build };
