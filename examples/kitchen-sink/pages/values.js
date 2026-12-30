'use strict';
const wx = require('../../..');

function buildNumbers(page) {
    const section = page.AddSection('wxSlider, wxSpinCtrl, wxGauge');
    const { box } = section;
    const size = [page.FromDIP(260), -1];
    const slider = new wx.wxSlider(box, wx.wxID_ANY, 40, 0, 100, null, size, wx.wxSL_HORIZONTAL | wx.wxSL_LABELS);
    const spin = new wx.wxSpinCtrl(box, wx.wxID_ANY, '', null, null, wx.wxSP_ARROW_KEYS, 0, 100, 40);
    const gauge = new wx.wxGauge(box, wx.wxID_ANY, 100, null, size);
    gauge.SetValue(40);
    const update = (value) => {
        slider.SetValue(value);
        spin.SetValue(value);
        gauge.SetValue(Math.min(value, gauge.GetRange()));
    };
    slider.Bind(wx.wxEVT_SLIDER, () => update(slider.GetValue()));
    spin.Bind(wx.wxEVT_SPINCTRL, () => update(spin.GetValue()));
    section.AddRow(slider, spin, gauge);
    section.AddButtons({
        'Up to 200': () => {
            slider.SetRange(0, 200);
            spin.SetRange(0, 200);
            gauge.SetRange(200);
        },
        GetValue: () => page.Log(`Slider ${slider.GetValue()}, spin ${spin.GetValue()}, gauge ${gauge.GetValue()}`),
        Pulse: () => gauge.Pulse(),
    });
}

function buildActivity(page) {
    const section = page.AddSection('wxActivityIndicator');
    const activity = new wx.wxActivityIndicator(section.box, wx.wxID_ANY, null, [page.FromDIP(32), page.FromDIP(32)]);
    activity.Start();
    section.AddRow(activity);
    section.AddButtons({ 'Start or stop': () => (activity.IsRunning() ? activity.Stop() : activity.Start()) });
}

function buildDates(page) {
    const section = page.AddSection('wxDatePickerCtrl, wxTimePickerCtrl');
    const { box } = section;
    const style = wx.wxDP_DROPDOWN | wx.wxDP_SHOWCENTURY;
    const date = new wx.wxDatePickerCtrl(box, wx.wxID_ANY, new Date(), null, null, style);
    const optional = new wx.wxDatePickerCtrl(box, wx.wxID_ANY, null, null, null, style | wx.wxDP_ALLOWNONE);
    const time = new wx.wxTimePickerCtrl(box, wx.wxID_ANY, new Date());
    page.LogEvents(date, 'wxEVT_DATE_CHANGED');
    page.LogEvents(time, 'wxEVT_TIME_CHANGED');
    section.AddRow('Date', date, 'Optional', optional, 'Time', time);
    section.AddButtons({
        'Only this year': () => {
            const year = new Date().getFullYear();
            date.SetRange(new Date(year, 0, 1), new Date(year, 11, 31));
        },
        '1 January': () => date.SetValue(new Date(new Date().getFullYear(), 0, 1)),
        'No date': () => optional.SetValue(null),
        Noon: () => time.SetTime(12, 0, 0),
        Now: () => time.SetValue(new Date()),
        GetValue: () => {
            page.Log(`Dates: ${date.GetValue()?.toDateString()}, ${optional.GetValue()?.toDateString() ?? 'none'}`);
            page.Log(`Time: ${time.GetTime().join(':')}, ${time.GetValue().toLocaleTimeString()}`);
        },
    });
}

function build(page) {
    buildNumbers(page);
    buildActivity(page);
    buildDates(page);
}

module.exports = { title: 'Values and dates', build };
