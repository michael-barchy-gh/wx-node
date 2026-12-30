'use strict';
const wx = require('../../..');
const { circle } = require('../page');

/** The content of a BMP file: a gradient of this size. */
function createGradient(size) {
    const header = Buffer.alloc(54);
    header.write('BM');
    header.writeUInt32LE(54 + size * size * 4, 2);
    header.writeUInt32LE(54, 10);
    header.writeUInt32LE(40, 14);
    header.writeInt32LE(size, 18);
    header.writeInt32LE(size, 22);
    header.writeUInt16LE(1, 26);
    header.writeUInt16LE(32, 28);
    const pixels = Buffer.alloc(size * size * 4, 255);
    for (let i = 0; size * size > i; i++) {
        pixels[4 * i + 1] = (255 * (i % size)) / size;
        pixels[4 * i + 2] = 255 - (255 * Math.floor(i / size)) / size;
    }
    return Buffer.concat([header, pixels]);
}

function buildFonts(page) {
    const section = page.AddSection('wxFont');
    const { box } = section;
    const label = (text, ...font) => {
        const window = new wx.wxStaticText(box, wx.wxID_ANY, text);
        window.SetFont(new wx.wxFont(...font));
        return window;
    };
    const { wxFONTFAMILY_DEFAULT: family, wxFONTSTYLE_NORMAL: style } = wx;
    section.AddRow(
        label('Thin', 14, family, style, wx.wxFONTWEIGHT_THIN),
        label('Normal', 14, family, style, wx.wxFONTWEIGHT_NORMAL),
        label('Semi-bold', 14, family, style, wx.wxFONTWEIGHT_SEMIBOLD),
        label('Bold', 14, family, style, wx.wxFONTWEIGHT_BOLD),
        label('Italic', 14, family, wx.wxFONTSTYLE_ITALIC),
        label('Underlined', 14, family, style, null, true),
    );
    section.AddRow(
        label('Roman', 14, wx.wxFONTFAMILY_ROMAN),
        label('Swiss', 14, wx.wxFONTFAMILY_SWISS),
        label('Teletype', 14, wx.wxFONTFAMILY_TELETYPE),
        label('Script', 14, wx.wxFONTFAMILY_SCRIPT),
        label('By name: Georgia', 14, family, style, null, false, 'Georgia'),
    );
    section.AddButtons({
        'Font of this window': () => {
            const font = page.GetFont();
            page.Log(
                `${font.GetFaceName()}, ${font.GetPointSize()} points, weight ${font.GetWeight()}, ` +
                    `family ${font.GetFamily()}, style ${font.GetStyle()}, underlined ${font.GetUnderlined()}`,
            );
        },
    });
    section.AddInteractiveButtons({
        'AddPrivateFont...': () => {
            const dialog = new wx.wxFileDialog(page.frame, 'Font', null, null, 'Fonts|*.ttf;*.otf', wx.wxFD_OPEN);
            if (wx.wxID_OK === dialog.ShowModal()) page.Log(`Added: ${wx.wxFont.AddPrivateFont(dialog.GetPath())}`);
            dialog.Destroy();
        },
    });
}

function buildImages(page) {
    const section = page.AddSection('wxBitmap, wxStaticBitmap');
    const { box } = section;
    const { width, height } = circle('seagreen', page.FromDIP(64)).GetSize();
    page.Log(`Image of ${width} x ${height}`);
    const gradient = new wx.wxBitmap(createGradient(64));
    const modes = ['Scale_None', 'Scale_Fill', 'Scale_AspectFit', 'Scale_AspectFill'];
    const images = modes.map((name) => {
        const image = new wx.wxStaticBitmap(box, wx.wxID_ANY, gradient, null, [page.FromDIP(120), page.FromDIP(80)]);
        image.SetScaleMode(wx.wxStaticBitmap[name]);
        image.SetToolTip(`${name}: ${image.GetScaleMode()}`);
        return image;
    });
    section.AddRow(new wx.wxStaticBitmap(box, wx.wxID_ANY, circle('seagreen', page.FromDIP(64))), ...images);
    const setAll = (bitmap) => images.forEach((image) => image.SetBitmap(bitmap));
    section.AddButtons({
        'From a buffer': () => setAll(gradient),
        'From an SVG': () => setAll(circle('orange', page.FromDIP(48))),
    });
    section.AddInteractiveButtons({
        'From a file...': () => {
            const filter = 'Images|*.png;*.jpg;*.jpeg;*.gif;*.bmp;*.webp';
            const dialog = new wx.wxFileDialog(page.frame, 'Image', null, null, filter, wx.wxFD_OPEN);
            if (wx.wxID_OK === dialog.ShowModal()) setAll(new wx.wxBitmap(dialog.GetPath()));
            dialog.Destroy();
        },
    });
}

function build(page) {
    buildFonts(page);
    buildImages(page);
}

module.exports = { title: 'Fonts and images', build };
