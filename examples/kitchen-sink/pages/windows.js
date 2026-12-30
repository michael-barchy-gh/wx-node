'use strict';
const wx = require('../../..');

function createChild(page) {
    const style = wx.wxDEFAULT_FRAME_STYLE | wx.wxFRAME_FLOAT_ON_PARENT;
    const child = new wx.wxFrame(page.frame, wx.wxID_ANY, 'A second window', null, null, style);
    const panel = new wx.wxPanel(child);
    new wx.wxStaticText(panel, wx.wxID_ANY, 'Move, resize or close this window', [page.gap, page.gap]);
    child.SetClientSize([page.FromDIP(320), page.FromDIP(160)]);
    child.SetMinSize([page.FromDIP(200), page.FromDIP(120)]);
    child.SetMaxSize([page.FromDIP(900), page.FromDIP(700)]);
    page.LogEvents(
        child,
        'wxEVT_SHOW',
        'wxEVT_ACTIVATE',
        'wxEVT_SIZE',
        'wxEVT_MOVE',
        'wxEVT_ICONIZE',
        'wxEVT_MAXIMIZE',
        'wxEVT_CLOSE_WINDOW',
        'wxEVT_DESTROY',
    );
    return child;
}

function buildFrames(page) {
    const section = page.AddSection('wxFrame');
    let child = null;
    let refuse = false;
    const withChild = (action) => () => (child?.IsAlive() ? action(child) : page.Log('Open the window first'));
    section.AddButtons({
        Open: () => {
            if (child?.IsAlive()) {
                child.Raise();
                return;
            }
            child = createChild(page);
            refuse = false;
            child.Bind(wx.wxEVT_CLOSE_WINDOW, (event) => {
                if (refuse) event.Veto();
                else event.Skip();
            });
            child.Centre(wx.wxBOTH);
            child.Show();
        },
        SetTitle: withChild((frame) => frame.SetTitle(`${frame.GetTitle()}!`)),
        Centre: withChild((frame) => frame.Centre()),
        Fade: withChild((frame) => {
            frame.HideWithEffect(wx.wxSHOW_EFFECT_BLEND, 300);
            frame.ShowWithEffect(wx.wxSHOW_EFFECT_BLEND, 300);
        }),
        Transparency: withChild((frame) => page.Log(`Transparent: ${frame.SetTransparent(200)}`)),
        'Style flag': withChild((frame) => {
            page.Log(`Style flag: ${frame.GetWindowStyleFlag()}`);
            frame.SetWindowStyleFlag(frame.GetWindowStyleFlag());
        }),
        State: withChild((frame) => {
            page.Log(
                `Active ${frame.IsActive()}, maximized ${frame.IsMaximized()}, iconized ${frame.IsIconized()}, ` +
                    `size ${JSON.stringify(frame.GetSize())}, inside ${JSON.stringify(frame.GetClientSize())}`,
            );
        }),
        'Refuse to close': withChild((frame) => {
            refuse = true;
            page.Log(`Closed: ${frame.Close()}`);
            refuse = false;
        }),
        Close: withChild((frame) => page.Log(`Closed: ${frame.Close()}`)),
    });
    section.AddInteractiveButtons({
        Maximize: withChild((frame) => frame.Maximize(!frame.IsMaximized())),
        Iconize: withChild((frame) => frame.Iconize(!frame.IsIconized())),
        ShowFullScreen: withChild((frame) => {
            frame.ShowFullScreen(true);
            setTimeout(() => frame.IsAlive() && frame.ShowFullScreen(false), 2000);
        }),
    });
}

function buildEffects(page) {
    const section = page.AddSection('Effects and animation');
    const area = new wx.wxPanel(section.box);
    area.SetBackgroundColour('#f5f3ff');
    const block = new wx.wxPanel(area, wx.wxID_ANY, [0, page.FromDIP(15)], [page.FromDIP(60), page.FromDIP(40)]);
    block.SetBackgroundColour('#8b5cf6');
    section.AddWide(area, 70);
    const blink = (hidden, shown) => () => {
        block.HideWithEffect(hidden, 200);
        block.ShowWithEffect(shown, 200);
    };
    let timer = null;
    const stop = () => {
        clearInterval(timer);
        timer = null;
    };
    area.Bind(wx.wxEVT_DESTROY, (event) => {
        stop();
        event.Skip();
    });
    section.AddButtons({
        'Hide or show': () => (block.IsShown() ? block.Hide() : block.Show()),
        Slide: blink(wx.wxSHOW_EFFECT_SLIDE_TO_LEFT, wx.wxSHOW_EFFECT_SLIDE_TO_RIGHT),
        Expand: blink(wx.wxSHOW_EFFECT_EXPAND, wx.wxSHOW_EFFECT_EXPAND),
        'Move with a timer': () => {
            if (timer) return;
            const start = Date.now();
            const y = block.GetPosition().y;
            timer = setInterval(() => {
                const progress = Math.min(1, (Date.now() - start) / 800);
                const room = area.GetClientSize().width - block.GetSize().width;
                block.SetPosition([Math.round((room * (1 - Math.cos(2 * Math.PI * progress))) / 2), y]);
                if (1 === progress) stop();
            }, 15);
        },
        'Add 100 windows, frozen': () => {
            const parent = new wx.wxPanel(area, wx.wxID_ANY, null, [0, 0]);
            const start = performance.now();
            area.Freeze();
            for (let i = 0; 100 > i; i++) new wx.wxPanel(parent);
            area.Thaw();
            page.Log(`${parent.GetChildren().length} windows in ${(performance.now() - start).toFixed(0)} ms`);
            page.Log(`Destroyed: ${parent.Destroy()}, alive until the end of the handler: ${parent.IsAlive()}`);
            setTimeout(() => page.IsAlive() && page.Log(`Alive afterwards: ${parent.IsAlive()}`), 50);
        },
    });
}

function buildTree(page) {
    const section = page.AddSection('wxWindow, wxApp');
    const label = new wx.wxStaticText(section.box, wx.wxID_ANY, 'A label');
    label.SetName('label');
    section.AddRow(label);
    section.AddButtons({
        'Window tree': () => {
            const names = [];
            for (let window = label; window; window = window.GetParent()) names.push(window.GetClassName());
            page.Log(names.join(' in '));
            const found = page.FindWindow(label.GetId());
            page.Log(`FindWindow: ${found.GetName()}, ${JSON.stringify(found.GetTextExtent(found.GetLabel()))}`);
        },
        'Application name': () =>
            page.Log(`${page.frame.app.GetAppName()}: ${page.frame.app.GetTopWindow().GetTitle()}`),
    });
    section.AddInteractiveButtons({ ExitMainLoop: () => page.frame.app.ExitMainLoop() });
}

function build(page) {
    buildFrames(page);
    buildEffects(page);
    buildTree(page);
}

module.exports = { title: 'Windows', build };
