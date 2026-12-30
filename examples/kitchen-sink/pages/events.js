'use strict';
const wx = require('../../..');
const { describe } = require('../page');

const wxEVT_KITCHEN_SINK = wx.wxNewEventType();

function buildMouse(page) {
    const section = page.AddSection('Mouse and touch: use this area');
    const area = new wx.wxPanel(section.box, wx.wxID_ANY, null, null, wx.wxBORDER_SIMPLE);
    area.SetBackgroundColour('#f0f9ff');
    page.LogEvents(
        area,
        'wxEVT_LEFT_DOWN',
        'wxEVT_LEFT_UP',
        'wxEVT_LEFT_DCLICK',
        'wxEVT_RIGHT_DOWN',
        'wxEVT_RIGHT_UP',
        'wxEVT_MIDDLE_DOWN',
        'wxEVT_MIDDLE_UP',
        'wxEVT_CONTEXT_MENU',
        'wxEVT_ENTER_WINDOW',
        'wxEVT_LEAVE_WINDOW',
        'wxEVT_GESTURE_PAN',
        'wxEVT_GESTURE_ZOOM',
        'wxEVT_GESTURE_ROTATE',
        'wxEVT_LONG_PRESS',
    );
    area.Bind(wx.wxEVT_MOUSEWHEEL, (event) => page.Log(`Wheel, not scrolling the page: ${describe(event)}`));
    area.Bind(wx.wxEVT_MOTION, (event) => {
        const screen = area.ClientToScreen(event.GetPosition());
        const { x, y } = area.ScreenToClient(screen);
        page.frame.SetStatusText(`Mouse at ${x}, ${y}, on the screen at ${screen.x}, ${screen.y}`);
        event.Skip();
    });
    section.AddWide(area, 100);
    section.AddButtons({
        EnableTouchEvents: () => page.Log(`Touch events: ${area.EnableTouchEvents(wx.wxTOUCH_ALL_GESTURES)}`),
    });
}

function buildCapture(page) {
    const section = page.AddSection('Mouse capture: drag the square, even out of the window');
    const area = new wx.wxPanel(section.box, wx.wxID_ANY, null, null, wx.wxBORDER_SIMPLE);
    area.SetBackgroundColour('#f0fdf4');
    const square = new wx.wxWindow(area, wx.wxID_ANY, [10, 10], [area.FromDIP(40), area.FromDIP(40)]);
    square.SetBackgroundColour('#16a34a');
    let grip = null;
    square.Bind(wx.wxEVT_LEFT_DOWN, (event) => {
        grip = event.GetPosition();
        if (!square.HasCapture()) square.CaptureMouse();
    });
    square.Bind(wx.wxEVT_MOTION, (event) => {
        if (!square.HasCapture()) return;
        const { x, y } = area.ScreenToClient(square.ClientToScreen(event.GetPosition()));
        square.SetPosition([x - grip.x, y - grip.y]);
        page.frame.SetStatusText(`Dragged to ${x - grip.x}, ${y - grip.y}`);
    });
    square.Bind(wx.wxEVT_LEFT_UP, () => {
        if (!square.HasCapture()) return;
        square.ReleaseMouse();
        page.Log('The square is released');
    });
    square.Bind(wx.wxEVT_MOUSE_CAPTURE_LOST, () => page.Log('The system took the mouse back'));
    section.AddWide(area, 100);
    section.AddButtons({ 'Put it back': () => square.SetPosition([10, 10]) });
}

function buildKeyboard(page) {
    const section = page.AddSection('Keyboard and focus: click here, then type');
    const area = new wx.wxWindow(section.box, wx.wxID_ANY, null, null, wx.wxWANTS_CHARS | wx.wxBORDER_SIMPLE);
    area.SetBackgroundColour('#fefce8');
    area.Bind(wx.wxEVT_LEFT_DOWN, () => area.SetFocus());
    page.LogEvents(area, 'wxEVT_KEY_UP', 'wxEVT_SET_FOCUS', 'wxEVT_KILL_FOCUS');
    area.Bind(wx.wxEVT_KEY_DOWN, (event) => {
        const modifiers = ['controlDown', 'shiftDown', 'altDown'].filter((name) => event[name]);
        page.Log(`Key ${event.GetKeyCode()} ${modifiers.join(' ')}${wx.WXK_F1 === event.keyCode ? ' (F1)' : ''}`);
        event.Skip();
    });
    area.Bind(wx.wxEVT_CHAR, (event) => page.Log(`Character: ${String.fromCodePoint(event.unicodeKey)}`));
    page.Bind(wx.wxEVT_CHAR_HOOK, (event) => {
        if (wx.WXK_ESCAPE === event.GetKeyCode()) page.Log('Escape, seen by the page before the control');
        else event.Skip();
    });
    section.AddWide(area, 60);
}

function buildOwn(page) {
    const section = page.AddSection('Your own events');
    const { box } = section;
    const target = new wx.wxPanel(box);
    const onEvent = (event) => {
        page.Log(`Event ${event.GetId()}: ${event.GetString()} ${event.GetInt()}, type ${event.GetEventType()}`);
        event.Skip();
    };
    target.Bind(wxEVT_KITCHEN_SINK, onEvent);
    box.Bind(wxEVT_KITCHEN_SINK, (event) => {
        page.Log(`The parent also has it, from a ${event.GetEventObject().GetClassName()}`);
    });
    const first = new wx.wxButton(box, wx.wxID_ANY, 'Range 1');
    const second = new wx.wxButton(box, first.GetId() - 1, 'Range 2');
    box.Bind(
        wx.wxEVT_BUTTON,
        (event) => page.Log(`One handler for several ids: ${event.GetEventObject().GetLabel()}`),
        second.GetId(),
        first.GetId(),
    );
    let bound = true;
    section.AddRow(first, second, target);
    section.AddButtons({
        wxPostEvent: () => wx.wxPostEvent(target, wxEVT_KITCHEN_SINK, { id: 7, string: 'hello', int: 42 }),
        'Unbind or bind': () => {
            if (bound) page.Log(`Unbound: ${target.Unbind(wxEVT_KITCHEN_SINK, onEvent)}`);
            else target.Bind(wxEVT_KITCHEN_SINK, onEvent);
            bound = !bound;
        },
        'Count idle events': () => {
            let count = 0;
            const onIdle = (event) => {
                count++;
                event.Skip();
            };
            page.Bind(wx.wxEVT_IDLE, onIdle);
            setTimeout(() => {
                if (!page.IsAlive()) return;
                page.Unbind(wx.wxEVT_IDLE, onIdle);
                page.Log(`${count} idle events in half a second`);
            }, 500);
        },
    });
}

function build(page) {
    buildMouse(page);
    buildCapture(page);
    buildKeyboard(page);
    buildOwn(page);
}

module.exports = { title: 'Events', build };
