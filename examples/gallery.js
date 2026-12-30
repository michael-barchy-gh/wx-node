'use strict';
const wx = require('..');

const icon = (colour) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${colour}"/></svg>`;

class Gallery extends wx.wxFrame {
    constructor() {
        super(null, wx.wxID_ANY, 'wx-node gallery');
        const bar = this.CreateToolBar(wx.wxTB_DEFAULT_STYLE | wx.wxTB_HORZ_TEXT);
        bar.AddTool(wx.wxID_ANY, 'Red', wx.wxBitmap.FromSVG(icon('crimson'), [16, 16]));
        bar.AddTool(wx.wxID_ANY, 'Blue', wx.wxBitmap.FromSVG(icon('royalblue'), [16, 16]));
        bar.Realize();

        const splitter = new wx.wxSplitterWindow(this, wx.wxID_ANY, null, null, wx.wxSP_LIVE_UPDATE);
        splitter.SetMinimumPaneSize(this.FromDIP(120));
        splitter.SplitVertically(this.createList(splitter), this.createBook(splitter), this.FromDIP(180));
        this.SetClientSize([this.FromDIP(640), this.FromDIP(400)]);
    }

    createList(parent) {
        const list = new wx.wxScrolledWindow(parent);
        list.SetScrollRate(0, this.FromDIP(10));
        const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
        const bold = new wx.wxFont(11, wx.wxFONTFAMILY_DEFAULT, wx.wxFONTSTYLE_NORMAL, wx.wxFONTWEIGHT_BOLD);
        for (let i = 1; 30 >= i; i++) {
            const row = new wx.wxStaticText(list, wx.wxID_ANY, `Row ${i}`);
            if (1 === i % 5) row.SetFont(bold);
            sizer.Add(row, 0, wx.wxEXPAND | wx.wxALL, this.FromDIP(6));
        }
        list.SetSizer(sizer);
        list.FitInside();
        return list;
    }

    createBook(parent) {
        const book = new wx.wxNotebook(parent);
        book.AddPage(this.createForm(book), 'Form');
        const html = new wx.wxHtmlWindow(book);
        html.SetPage('<h2>wxHtmlWindow</h2><p>Simple <b>HTML</b>, without a web engine.</p>');
        book.AddPage(html, 'HTML');
        return book;
    }

    createForm(parent) {
        const form = new wx.wxPanel(parent);
        const grid = new wx.wxGridBagSizer(this.FromDIP(8), this.FromDIP(8));
        const image = new wx.wxStaticBitmap(form, wx.wxID_ANY, wx.wxBitmap.FromSVG(icon('seagreen'), [64, 64]));
        const activity = new wx.wxActivityIndicator(form);
        activity.Start();
        const rows = [
            ['Search', new wx.wxSearchCtrl(form)],
            ['Date', new wx.wxDatePickerCtrl(form)],
            ['Time', new wx.wxTimePickerCtrl(form)],
            ['Activity', activity],
        ];
        rows.forEach(([label, control], row) => {
            grid.Add(new wx.wxStaticText(form, wx.wxID_ANY, label), [row, 0], null, wx.wxALIGN_CENTER_VERTICAL);
            grid.Add(control, [row, 1], null, wx.wxEXPAND);
        });
        grid.Add(image, [0, 2], [rows.length, 1], wx.wxALIGN_CENTER);
        grid.AddGrowableCol(1);
        const margin = new wx.wxBoxSizer(wx.wxVERTICAL);
        margin.Add(grid, 0, wx.wxEXPAND | wx.wxALL, this.FromDIP(12));
        form.SetSizer(margin);
        return form;
    }
}

class GalleryApp extends wx.wxApp {
    OnInit() {
        const gallery = new Gallery();
        gallery.Show();
        gallery.Centre();
        return true;
    }
}

new GalleryApp().MainLoop();
