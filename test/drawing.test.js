'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const wx = require('..');

const app = new wx.wxApp();

/** Shows a window, and returns what paint(window) returns in its wxEVT_PAINT handler. */
async function paintOnce(paint) {
    const frame = new wx.wxFrame(null, wx.wxID_ANY, 'Drawing', null, [300, 300]);
    const panel = new wx.wxPanel(frame);
    panel.SetBackgroundStyle(wx.wxBG_STYLE_PAINT);
    const done = app.MainLoop();
    try {
        return await new Promise((resolve, reject) => {
            panel.Bind(wx.wxEVT_PAINT, () => {
                try {
                    resolve(paint(panel));
                } catch (error) {
                    reject(error);
                }
            });
            frame.Show();
        });
    } finally {
        frame.Destroy();
        await done;
    }
}

const rgb = (text) => text.match(/\d+/g)?.slice(0, 3).map(Number);
const readsPixels = process.platform !== 'darwin';

test('shapes, gradients and layers', { timeout: 10000 }, async () => {
    const pixels = await paintOnce((panel) => {
        const dc = new wx.wxAutoBufferedPaintDC(panel);
        dc.SetBackground(new wx.wxBrush('white'));
        dc.Clear();
        const gc = wx.wxGraphicsContext.Create(dc);
        gc.SetPen(null);
        gc.SetBrush(new wx.wxBrush('#ff0000'));
        gc.DrawRoundedRectangle(0, 0, 60, 60, 20);
        const stops = [
            ['#000000', 0],
            ['#00ff00', 0.5],
            ['#0000ff', 1],
        ];
        gc.SetBrush(gc.CreateLinearGradientBrush(100, 0, 200, 0, stops));
        gc.DrawRectangle(100, 0, 100, 40);
        gc.SetBrush(gc.CreateRadialGradientBrush(50, 150, 50, 150, 30, stops));
        gc.DrawEllipse(20, 120, 60, 60);
        gc.SetBrush(new wx.wxBrush('#0000ff'));
        gc.BeginLayer(0.5);
        gc.DrawRectangle(100, 100, 40, 40);
        gc.EndLayer();
        const path = gc.CreatePath();
        path.MoveToPoint(200, 100);
        path.AddLineToPoint(240, 100);
        path.AddLineToPoint(200, 140);
        path.CloseSubpath();
        gc.FillPath(path);
        gc.PushState();
        gc.Translate(150, 150);
        gc.Clip(0, 0, 10, 10);
        gc.DrawRectangle(0, 0, 40, 40);
        gc.PopState();
        gc.Destroy();
        const at = (x, y) => rgb(dc.GetPixel([x, y]));
        return {
            corner: at(1, 1),
            inside: at(30, 30),
            middle: at(150, 20),
            layer: at(120, 120),
            path: at(205, 105),
            outsidePath: at(238, 138),
            clipped: at(155, 155),
            unclipped: at(170, 170),
        };
    });
    if (readsPixels) {
        assert.deepEqual(pixels.corner, [255, 255, 255]);
        assert.deepEqual(pixels.inside, [255, 0, 0]);
        assert.ok(240 < pixels.middle[1] && 20 > pixels.middle[0], `${pixels.middle}`);
        assert.ok(5 > Math.abs(128 - pixels.layer[0]) && 255 === pixels.layer[2], `${pixels.layer}`);
        assert.deepEqual(pixels.path, [0, 0, 255]);
        assert.deepEqual(pixels.outsidePath, [255, 255, 255]);
        assert.deepEqual(pixels.clipped, [0, 0, 255]);
        assert.deepEqual(pixels.unclipped, [255, 255, 255]);
    }
});

test('text and bitmaps', { timeout: 10000 }, async () => {
    const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="lime"/></svg>';
    const { extent, pixel } = await paintOnce((panel) => {
        const dc = new wx.wxPaintDC(panel);
        const gc = wx.wxGraphicsContext.Create(dc);
        assert.throws(() => gc.DrawText('No font', 0, 0), /SetFont/);
        gc.SetFont(new wx.wxFont(12), 'black');
        gc.DrawText('Text', 10, 100);
        gc.DrawText('Rotated', 10, 200, Math.PI / 4);
        gc.DrawBitmap(wx.wxBitmap.FromSVG(svg, [8, 8]), 0, 0, 40, 40);
        const extent = gc.GetTextExtent('Text');
        gc.Destroy();
        assert.throws(() => gc.Flush(), /not usable any more/);
        return { extent, pixel: rgb(dc.GetPixel([20, 20])) };
    });
    assert.ok(0 < extent.width && 0 < extent.height);
    if (readsPixels) assert.deepEqual(pixel, [0, 255, 0]);
});

test('stretched text keeps its proportions', { timeout: 10000 }, async () => {
    const { plain, wide, tall, extents } = await paintOnce((panel) => {
        const dc = new wx.wxAutoBufferedPaintDC(panel);
        dc.SetBackground(new wx.wxBrush('white'));
        dc.Clear();
        const gc = wx.wxGraphicsContext.Create(dc);
        gc.SetFont(new wx.wxFont(12), 'black');
        const extents = [gc.GetTextExtent('Scaled')];
        gc.DrawText('Scaled', 10, 0);
        const scales = [
            [2, 1, 50],
            [1, 2, 100],
        ];
        for (const [x, y, top] of scales) {
            gc.PushState();
            gc.Translate(10, top);
            gc.Scale(x, y);
            extents.push(gc.GetTextExtent('Scaled'));
            gc.DrawText('Scaled', 0, 0);
            gc.PopState();
        }
        gc.Destroy();
        let plain = 0;
        let wide = 0;
        let tall = 0;
        if (readsPixels) {
            const inkWidth = (top) => {
                const columns = [];
                for (let x = 0; 250 > x; x++)
                    for (let y = top; top + 48 > y; y++) if (128 > rgb(dc.GetPixel([x, y]))[1]) columns.push(x);
                return Math.max(...columns) - Math.min(...columns) + 1;
            };
            plain = inkWidth(0);
            wide = inkWidth(50);
            tall = inkWidth(100);
        }
        return { plain, wide, tall, extents };
    });
    if (readsPixels) {
        assert.ok(6 >= Math.abs(2 * plain - wide), `${wide} pixels wide, instead of ${2 * plain}`);
        assert.ok(4 >= Math.abs(plain - tall), `${tall} pixels wide, instead of ${plain}`);
    }
    for (const extent of extents) assert.ok(2 >= Math.abs(extents[0].width - extent.width), JSON.stringify(extents));
});

test('mistakes throw, and nothing outlives the handler', { timeout: 10000 }, async () => {
    const other = new wx.wxFrame(null);
    assert.throws(() => new wx.wxPaintDC(other), /Only a wxEVT_PAINT handler/);
    assert.throws(() => new wx.wxPen('red', -1), RangeError);
    const kept = await paintOnce((panel) => {
        assert.throws(() => new wx.wxPaintDC(other), /Only a wxEVT_PAINT handler/);
        const dc = new wx.wxPaintDC(panel);
        assert.throws(() => new wx.wxPaintDC(panel), /already has/);
        const gc = wx.wxGraphicsContext.Create(dc);
        assert.throws(() => gc.PopState(), /without PushState/);
        assert.throws(() => gc.EndLayer(), /without BeginLayer/);
        assert.throws(() => gc.SetPen('red'), TypeError);
        assert.throws(() => gc.CreateLinearGradientBrush(0, 0, 1, 1, [['red', 0]]), /at least two/);
        gc.PushState();
        gc.BeginLayer(0.5);
        other.Destroy();
        return { dc, gc };
    });
    assert.throws(() => kept.dc.Clear(), /not usable any more/);
    assert.throws(() => kept.gc.Flush(), /not usable any more/);
});
