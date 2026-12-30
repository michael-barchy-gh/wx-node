'use strict';
const wx = require('..');

class MyFrame extends wx.wxFrame {
    constructor() {
        super(null, wx.wxID_ANY, 'wx-node');

        const file = new wx.wxMenu();
        file.Append(wx.wxID_ABOUT, '&About...', 'About this example');
        file.AppendSeparator();
        file.Append(wx.wxID_EXIT, 'E&xit\tAlt-X', 'Quit');
        const bar = new wx.wxMenuBar();
        bar.Append(file, '&File');
        this.SetMenuBar(bar);
        this.CreateStatusBar();
        this.SetStatusText(`${wx.wxVERSION_STRING}, Node ${process.version}`);

        const panel = new wx.wxPanel(this);
        const name = new wx.wxTextCtrl(panel, wx.wxID_ANY, 'world');
        const greet = new wx.wxButton(panel, wx.wxID_ANY, 'Greet');
        const greeting = new wx.wxStaticText(panel, wx.wxID_ANY, 'Type your name');
        const clock = new wx.wxStaticText(panel);

        const row = new wx.wxBoxSizer(wx.wxHORIZONTAL);
        row.Add(name, 1, wx.wxALIGN_CENTER_VERTICAL | wx.wxRIGHT, 8);
        row.Add(greet);
        const column = new wx.wxBoxSizer(wx.wxVERTICAL);
        column.Add(row, 0, wx.wxEXPAND | wx.wxALL, 12);
        column.Add(greeting, 0, wx.wxEXPAND | wx.wxLEFT | wx.wxRIGHT, 12);
        column.AddStretchSpacer();
        column.Add(clock, 0, wx.wxEXPAND | wx.wxALL, 12);
        panel.SetSizer(column);
        this.SetClientSize([this.FromDIP(420), this.FromDIP(200)]);

        greet.Bind(wx.wxEVT_BUTTON, () => greeting.SetLabel(`Hello, ${name.GetValue()}!`));
        this.Bind(wx.wxEVT_MENU, () => this.Close(), wx.wxID_EXIT);
        this.Bind(
            wx.wxEVT_MENU,
            () => {
                wx.wxMessageBox('Node bindings for wxWidgets', 'About', wx.wxOK | wx.wxICON_INFORMATION, this);
            },
            wx.wxID_ABOUT,
        );

        const tick = () => clock.SetLabel(new Date().toLocaleTimeString());
        tick();
        const timer = setInterval(tick, 1000);
        this.Bind(wx.wxEVT_CLOSE_WINDOW, (event) => {
            clearInterval(timer);
            event.Skip();
        });
    }
}

class MyApp extends wx.wxApp {
    OnInit() {
        const f = new MyFrame();
        f.Show();
        f.Centre();
        return true;
    }
}

new MyApp().MainLoop();
