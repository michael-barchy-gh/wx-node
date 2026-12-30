import * as wx from '../..';

class Row extends wx.wxPanel {
    readonly text = new wx.wxStaticText(this);
}

class MyFrame extends wx.wxFrame {
    readonly answer = 42;

    constructor() {
        super(null, wx.wxID_ANY, 'Title', null, [300, 200]);
        this.Bind(wx.wxEVT_KEY_DOWN, (event) => {
            const code: number = event.keyCode;
            if (wx.WXK_ESCAPE === code && !event.shiftDown) this.Close();
            // @ts-expect-error a key event has no size
            event.size;
        });
        this.Bind(wx.wxEVT_SIZE, function (event) {
            const width: number = event.GetSize().width + this.answer;
            event.Skip();
            return width;
        });
        this.Bind(wx.wxEVT_MENU, (event) => this.SetStatusText(event.GetString()), wx.wxID_EXIT);
    }
}

export class MyApp extends wx.wxApp {
    override OnInit() {
        const frame = new MyFrame();
        const panel = new wx.wxPanel(frame);
        const button = new wx.wxButton(panel, wx.wxID_ANY, 'Go');
        const box = new wx.wxBoxSizer(wx.wxVERTICAL);
        const bag = new wx.wxGridBagSizer(4, 4);
        bag.Add(button, [0, 0], [1, 2], wx.wxEXPAND);
        box.Add(bag, 1, wx.wxEXPAND);
        panel.SetSizer(box);
        panel.SetSizer(new wx.wxGridBagSizer());
        // @ts-expect-error a grid bag sizer needs a cell
        bag.Add(button, 1);
        // @ts-expect-error a control needs a parent
        new wx.wxButton(null);
        // @ts-expect-error not a font
        button.SetFont('Arial');
        // @ts-expect-error this class cannot be created
        new wx.wxControl(panel);
        // @ts-expect-error an event type is not any number
        button.Bind(12, () => {});
        // @ts-expect-error a size event cannot be posted
        wx.wxPostEvent(button, wx.wxEVT_SIZE);
        wx.wxPostEvent(button, wx.wxNewEventType(), { int: 1 });

        const list = new wx.wxRecycledList(frame, wx.wxID_ANY, null, null, {
            count: 10,
            rowHeight: 30,
            createRow: (parent) => new Row(parent),
            bindRow: (row, index) => row.text.SetLabel(`${index}`),
        });
        const row: Row | null = list.GetRow(0);
        const date: Date | null = new wx.wxDatePickerCtrl(panel).GetValue();
        void [row, date];
        return true;
    }
}

export function paint(panel: wx.wxPanel) {
    const gc = wx.wxGraphicsContext.Create(new wx.wxPaintDC(panel));
    gc.SetPen(new wx.wxPen('navy', 2));
    gc.SetBrush(
        gc.CreateLinearGradientBrush(0, 0, 10, 0, [
            ['red', 0],
            ['blue', 1],
        ]),
    );
    // @ts-expect-error a brush is not a pen
    gc.SetPen(new wx.wxBrush('red'));
}

export async function ask(frame: wx.wxFrame) {
    const code: number = await new wx.wxDialog(frame, wx.wxID_ANY, 'Question').ShowModalAsync();
    return wx.wxID_OK === code;
}
