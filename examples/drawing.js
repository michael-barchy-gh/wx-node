'use strict';
const wx = require('..');

class RoundedButton extends wx.wxPanel {
    #label;
    #hovered = false;

    constructor(parent, label, size) {
        super(parent, wx.wxID_ANY, null, size);
        this.#label = label;
        this.SetMinSize(size);
        this.SetBackgroundStyle(wx.wxBG_STYLE_PAINT);
        this.SetCursor(wx.wxCURSOR_HAND);
        this.Bind(wx.wxEVT_PAINT, () => this.paint());
        this.Bind(wx.wxEVT_ENTER_WINDOW, () => this.hover(true));
        this.Bind(wx.wxEVT_LEAVE_WINDOW, () => this.hover(false));
        this.Bind(wx.wxEVT_LEFT_UP, () => wx.wxPostEvent(this, wx.wxEVT_BUTTON));
    }

    hover(hovered) {
        this.#hovered = hovered;
        this.Refresh();
    }

    paint() {
        const dc = new wx.wxAutoBufferedPaintDC(this);
        dc.SetBackground(new wx.wxBrush('white'));
        dc.Clear();
        const gc = wx.wxGraphicsContext.Create(dc);
        const { width, height } = this.GetClientSize();
        const colours = this.#hovered ? ['#8b5cf6', '#ec4899'] : ['#6366f1', '#a855f7'];
        gc.SetPen(null);
        gc.SetBrush(
            gc.CreateLinearGradientBrush(0, 0, width, 0, [
                [colours[0], 0],
                [colours[1], 1],
            ]),
        );
        gc.DrawRoundedRectangle(0, 0, width - 1, height - 1, height / 2);
        gc.SetFont(new wx.wxFont(11, wx.wxFONTFAMILY_DEFAULT, wx.wxFONTSTYLE_NORMAL, 600), 'white');
        const text = gc.GetTextExtent(this.#label);
        gc.DrawText(this.#label, (width - text.width) / 2, (height - text.height) / 2);
    }
}

class Card extends wx.wxPanel {
    constructor(parent) {
        super(parent);
        this.SetBackgroundStyle(wx.wxBG_STYLE_PAINT);
        this.Bind(wx.wxEVT_PAINT, () => this.paint());
        this.Bind(wx.wxEVT_SIZE, (event) => {
            this.Refresh();
            event.Skip();
        });
        const button = new RoundedButton(this, 'Rounded button', [this.FromDIP(180), this.FromDIP(40)]);
        button.Bind(wx.wxEVT_BUTTON, () => wx.wxMessageBox('Clicked', 'Drawing', wx.wxOK, this));
        const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
        sizer.AddStretchSpacer();
        sizer.Add(button, 0, wx.wxALIGN_CENTER | wx.wxBOTTOM, this.FromDIP(50));
        this.SetSizer(sizer);
    }

    paint() {
        const dc = new wx.wxAutoBufferedPaintDC(this);
        dc.SetBackground(new wx.wxBrush('#eef2ff'));
        dc.Clear();
        const gc = wx.wxGraphicsContext.Create(dc);
        const { width, height } = this.GetClientSize();
        const margin = this.FromDIP(28);
        const radius = this.FromDIP(18);
        const box = [margin, margin, width - 2 * margin, height - 2 * margin];

        gc.SetPen(null);
        gc.SetBrush(new wx.wxBrush('rgba(30, 27, 75, 0.03)'));
        for (let spread = this.FromDIP(10); 0 < spread; spread--) {
            const size = 2 * spread;
            const [x, y, w, h] = box;
            gc.DrawRoundedRectangle(x - spread, y - spread + 4, w + size, h + size, radius + spread);
        }
        gc.SetPen(new wx.wxPen('#c7d2fe', 2));
        gc.SetBrush(new wx.wxBrush('white'));
        gc.DrawRoundedRectangle(...box, radius);
        gc.SetFont(new wx.wxFont(16, wx.wxFONTFAMILY_DEFAULT, wx.wxFONTSTYLE_NORMAL, 700), '#1e1b4b');
        gc.DrawText('Border, radius and shadow', margin + radius, margin + radius);
    }
}

class DrawingApp extends wx.wxApp {
    OnInit() {
        const frame = new wx.wxFrame(null, wx.wxID_ANY, 'wx-node drawing');
        new Card(frame);
        frame.SetClientSize([frame.FromDIP(460), frame.FromDIP(260)]);
        frame.Show();
        frame.Centre();
        return true;
    }
}

new DrawingApp().MainLoop();
