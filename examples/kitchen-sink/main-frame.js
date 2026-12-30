'use strict';
const wx = require('../..');
const { Page, circle } = require('./page');

const PAGES = [
    './pages/buttons',
    './pages/text',
    './pages/choices',
    './pages/values',
    './pages/images',
    './pages/layout',
    './pages/containers',
    './pages/lists',
    './pages/menus',
    './pages/dialogs',
    './pages/drawing',
    './pages/events',
    './pages/windows',
    './pages/web',
].map((path) => require(path));

class MainFrame extends wx.wxFrame {
    #indexes = new Map();

    constructor(app) {
        super(null, wx.wxID_ANY, 'wx-node kitchen sink');
        this.app = app;
        this.CreateStatusBar(2);
        this.SetStatusText(`${wx.wxVERSION_STRING}, Node ${process.version}`, 1);
        this.#createMenus();
        this.#createToolBar();

        const outer = new wx.wxSplitterWindow(this, wx.wxID_ANY, null, null, wx.wxSP_LIVE_UPDATE);
        const inner = new wx.wxSplitterWindow(outer, wx.wxID_ANY, null, null, wx.wxSP_LIVE_UPDATE);
        this.list = new wx.wxListBox(outer, wx.wxID_ANY, null, null, this.GetTitles());
        this.book = new wx.wxSimplebook(inner);
        this.logger = new wx.wxTextCtrl(
            inner,
            wx.wxID_ANY,
            '',
            null,
            null,
            wx.wxTE_MULTILINE | wx.wxTE_READONLY | wx.wxTE_DONTWRAP,
        );
        this.SetClientSize([this.FromDIP(1000), this.FromDIP(720)]);
        this.SetMinSize([this.FromDIP(600), this.FromDIP(400)]);
        inner.SetSashGravity(1);
        inner.SetMinimumPaneSize(this.FromDIP(60));
        outer.SetMinimumPaneSize(this.FromDIP(120));
        outer.SplitVertically(this.list, inner, this.FromDIP(160));
        inner.SplitHorizontally(this.book, this.logger, this.FromDIP(-130));

        this.list.Bind(wx.wxEVT_LISTBOX, (event) => this.ShowPage(event.GetSelection()));
        this.ShowPage(0);
        this.Centre();
    }

    GetTitles() {
        return PAGES.map(({ title }) => title);
    }

    /** Pages are created when they are first shown. */
    ShowPage(index) {
        this.list.SetSelection(index);
        if (this.#indexes.has(index)) {
            this.book.SetSelection(this.#indexes.get(index));
            return;
        }
        const { title, build } = PAGES[index];
        this.book.Freeze();
        try {
            const page = new Page(this.book, this);
            page.Hide();
            build(page);
            page.FitInside();
            this.#indexes.set(index, this.book.GetPageCount());
            this.book.AddPage(page, title, true);
        } finally {
            this.book.Thaw();
        }
    }

    Log(text) {
        if (this.logger.IsAlive()) this.logger.AppendText(`${text}\n`);
    }

    #createMenus() {
        const file = new wx.wxMenu();
        file.Append(wx.wxID_NEW, '&Clear the log\tCtrl+L', 'Empties the log at the bottom');
        file.AppendSeparator();
        file.Append(wx.wxID_EXIT, '&Quit\tCtrl+Q', 'Closes the window');
        const view = new wx.wxMenu();
        const full = view.AppendCheckItem(wx.wxID_ANY, '&Full screen\tF11', 'Also hides the bars');
        const next = view.Append(wx.wxID_ANY, '&Next page\tCtrl+N');
        const help = new wx.wxMenu();
        help.Append(wx.wxID_ABOUT, '&About');
        const bar = new wx.wxMenuBar();
        bar.Append(file, '&File');
        bar.Append(view, '&View');
        bar.Append(help, '&Help');
        this.SetMenuBar(bar);

        const onMenu = (id, handler) => this.Bind(wx.wxEVT_MENU, handler, id);
        onMenu(wx.wxID_NEW, () => this.logger.Clear());
        onMenu(wx.wxID_EXIT, () => this.Close());
        onMenu(full, (event) => this.ShowFullScreen(event.IsChecked()));
        onMenu(next, () => this.ShowPage((this.list.GetSelection() + 1) % PAGES.length));
        onMenu(wx.wxID_ABOUT, () => {
            wx.wxMessageBox('Every component and feature of wx-node', 'About', wx.wxOK | wx.wxICON_INFORMATION, this);
        });
    }

    #createToolBar() {
        const bar = this.CreateToolBar(wx.wxTB_DEFAULT_STYLE | wx.wxTB_HORZ_TEXT);
        const size = this.FromDIP(16);
        const previous = bar.AddTool(wx.wxID_ANY, 'Previous', circle('royalblue', size), 'Previous page');
        const next = bar.AddTool(wx.wxID_ANY, 'Next', circle('seagreen', size), 'Next page');
        bar.Realize();
        const move = (step) => this.ShowPage((this.list.GetSelection() + step + PAGES.length) % PAGES.length);
        this.Bind(wx.wxEVT_TOOL, () => move(-1), previous);
        this.Bind(wx.wxEVT_TOOL, () => move(1), next);
    }
}

module.exports = { MainFrame };
