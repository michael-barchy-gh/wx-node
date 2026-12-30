'use strict';
const wx = require('../../..');
const { circle } = require('../page');

const font = (size, weight = wx.wxFONTWEIGHT_NORMAL) =>
    new wx.wxFont(size, wx.wxFONTFAMILY_DEFAULT, wx.wxFONTSTYLE_NORMAL, weight);

function drawShapes(gc) {
    gc.SetPen(new wx.wxPen('navy', 2));
    gc.SetBrush(new wx.wxBrush('#bfdbfe'));
    gc.DrawRectangle(10, 10, 80, 50);
    gc.DrawRoundedRectangle(100, 10, 80, 50, 12);
    gc.DrawEllipse(190, 10, 80, 50);
    const styles = ['SOLID', 'DOT', 'LONG_DASH', 'SHORT_DASH', 'DOT_DASH'];
    styles.forEach((style, index) => {
        gc.SetPen(new wx.wxPen('crimson', 2, wx[`wxPENSTYLE_${style}`]));
        gc.StrokeLine(280, 14 + 11 * index, 380, 14 + 11 * index);
    });
    gc.DrawBitmap(circle('orange', 50), 390, 10, 50, 50);
}

function drawPaths(gc) {
    const star = gc.CreatePath();
    for (let i = 0; 5 > i; i++) {
        const angle = (4 * Math.PI * i) / 5 - Math.PI / 2;
        const point = [45 + 35 * Math.cos(angle), 110 + 35 * Math.sin(angle)];
        if (0 === i) star.MoveToPoint(...point);
        else star.AddLineToPoint(...point);
    }
    star.CloseSubpath();
    gc.SetPen(new wx.wxPen('darkgoldenrod', 2));
    gc.SetBrush(new wx.wxBrush('gold'));
    gc.DrawPath(star);

    const wave = gc.CreatePath();
    wave.MoveToPoint(100, 110);
    wave.AddCurveToPoint(130, 50, 150, 170, 180, 110);
    gc.StrokePath(wave);

    const pie = gc.CreatePath();
    pie.MoveToPoint(230, 110);
    pie.AddArc(230, 110, 34, 0, 1.5 * Math.PI, true);
    pie.CloseSubpath();
    gc.FillPath(pie);

    const mixed = gc.CreatePath();
    mixed.AddRectangle(280, 80, 40, 25);
    mixed.AddRoundedRectangle(280, 112, 40, 25, 8);
    mixed.AddCircle(350, 110, 26);
    gc.DrawPath(mixed);
}

function drawGradients(gc) {
    gc.SetPen(null);
    gc.SetBrush(
        gc.CreateLinearGradientBrush(10, 0, 210, 0, [
            ['#6366f1', 0],
            ['#ec4899', 0.5],
            ['#f59e0b', 1],
        ]),
    );
    gc.DrawRoundedRectangle(10, 160, 200, 50, 25);
    gc.SetBrush(
        gc.CreateRadialGradientBrush(240, 175, 250, 185, 30, [
            ['white', 0],
            ['seagreen', 1],
        ]),
    );
    gc.DrawEllipse(220, 155, 60, 60);
    gc.BeginLayer(0.5);
    gc.SetBrush(new wx.wxBrush('red'));
    gc.DrawRectangle(300, 160, 50, 35);
    gc.SetBrush(new wx.wxBrush('blue'));
    gc.DrawRectangle(325, 175, 50, 35);
    gc.EndLayer();
}

function drawTransforms(gc) {
    gc.SetFont(font(14, wx.wxFONTWEIGHT_BOLD), '#312e81');
    const { width, height } = gc.GetTextExtent('Framed text');
    gc.SetPen(new wx.wxPen('#a5b4fc'));
    gc.SetBrush(null);
    gc.DrawRectangle(460, 15, width + 12, height + 8);
    gc.DrawText('Framed text', 466, 19);
    gc.DrawText('Angle', 470, 120, Math.PI / 6);

    gc.PushState();
    gc.Translate(570, 110);
    gc.SetPen(new wx.wxPen('rgba(79, 70, 229, 0.6)', 2));
    for (let i = 0; 8 > i; i++) {
        gc.Rotate(Math.PI / 8);
        gc.DrawRectangle(-30, -10, 60, 20);
    }
    gc.PopState();

    gc.PushState();
    gc.Translate(400, 160);
    gc.Scale(2, 1);
    gc.DrawText('Scaled', 0, 20);
    gc.PopState();

    gc.Clip(560, 165, 60, 40);
    gc.SetBrush(new wx.wxBrush('teal'));
    gc.DrawEllipse(540, 155, 80, 80);
    gc.ResetClip();
}

function buildCanvas(page) {
    const section = page.AddSection('wxGraphicsContext, in a wxEVT_PAINT handler');
    const canvas = new wx.wxPanel(section.box);
    canvas.SetBackgroundStyle(wx.wxBG_STYLE_PAINT);
    canvas.Bind(wx.wxEVT_PAINT, () => {
        const dc = new wx.wxAutoBufferedPaintDC(canvas);
        dc.SetBackground(new wx.wxBrush('white'));
        dc.Clear();
        const gc = wx.wxGraphicsContext.Create(dc);
        const ratio = canvas.FromDIP(100) / 100;
        gc.Scale(ratio, ratio);
        drawShapes(gc);
        drawPaths(gc);
        drawGradients(gc);
        drawTransforms(gc);
        gc.Flush();
    });
    section.AddWide(canvas, 225);
}

function buildAnimation(page) {
    const section = page.AddSection('wxPaintDC and pixels: click to read a colour');
    const canvas = new wx.wxPanel(section.box);
    let angle = 0;
    let picked = null;
    canvas.SetCursor(wx.wxCURSOR_CROSS);
    canvas.SetBackgroundStyle(wx.wxBG_STYLE_PAINT);
    canvas.Bind(wx.wxEVT_LEFT_DOWN, (event) => {
        picked = event.GetPosition();
        canvas.Refresh();
    });
    canvas.Bind(wx.wxEVT_PAINT, () => {
        const dc = new wx.wxPaintDC(canvas);
        dc.SetBackground(new wx.wxBrush('#1e1b4b'));
        dc.Clear();
        const { width, height } = dc.GetSize();
        const gc = wx.wxGraphicsContext.Create(dc);
        gc.SetPen(null);
        for (let i = 0; 12 > i; i++) {
            gc.SetBrush(new wx.wxBrush(0 === i % 2 ? '#f472b6' : '#60a5fa'));
            const x = (width * (i + 0.5)) / 12;
            gc.DrawEllipse(x - 8, height / 2 + (height / 3) * Math.sin(angle + i / 2) - 8, 16, 16);
        }
        gc.Destroy();
        if (picked) page.Log(`Colour at ${picked.x}, ${picked.y}: ${dc.GetPixel(picked)}`);
        picked = null;
    });
    section.AddWide(canvas, 80);
    let timer = null;
    const stop = () => {
        clearInterval(timer);
        timer = null;
    };
    canvas.Bind(wx.wxEVT_DESTROY, (event) => {
        stop();
        event.Skip();
    });
    section.AddButtons({
        'Animate or stop': () => {
            if (timer) {
                stop();
                return;
            }
            timer = setInterval(() => {
                angle += 0.15;
                canvas.Refresh();
            }, 30);
        },
        'Next image, at once': () => {
            angle += 0.5;
            canvas.Refresh();
            canvas.Update();
        },
    });
}

function build(page) {
    buildCanvas(page);
    buildAnimation(page);
}

module.exports = { title: 'Drawing', build };
