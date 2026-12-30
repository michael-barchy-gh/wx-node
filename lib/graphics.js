'use strict';
const native = require('./native');
const { wxObject, unwrap, create, releaseWith, wrapValue } = require('./core');

class wxFont extends wxObject {
    constructor(...args) {
        super(native.wxFont_new(...args));
        releaseWith(this, native.wxFont_delete);
    }

    /** Makes the fonts of a file available to the application. */
    static AddPrivateFont(path) {
        if (!native.wxFont_AddPrivateFont) throw new Error('Private fonts are not supported on this platform');
        return native.wxFont_AddPrivateFont(path);
    }
}

class wxBitmap extends wxObject {
    /** Loads an image from a file path, or from the content of a file. */
    constructor(source) {
        super(native.wxBitmap_new(source));
        releaseWith(this, native.wxBitmap_delete);
    }

    static FromSVG(svg, size) {
        return wrapValue(wxBitmap, native.wxBitmap_FromSVG(svg, size), native.wxBitmap_delete);
    }
}

class wxPen extends wxObject {
    constructor(...args) {
        super(native.wxPen_new(...args));
        releaseWith(this, native.wxPen_delete);
    }
}

class wxBrush extends wxObject {
    constructor(colour) {
        super(native.wxBrush_new(colour));
        releaseWith(this, native.wxBrush_delete);
    }
}

class wxGraphicsBrush extends wxObject {}
class wxGraphicsPath extends wxObject {}

class wxDC extends wxObject {
    constructor(...args) {
        super(create(new.target, args));
    }
}

/** Paints a window. Only in its wxEVT_PAINT handler, and usable until the handler returns. */
class wxPaintDC extends wxDC {}

/** Like wxPaintDC, without flicker. Needs SetBackgroundStyle(wxBG_STYLE_PAINT). */
class wxAutoBufferedPaintDC extends wxPaintDC {}

class wxGraphicsContext extends wxObject {
    /** Usable as long as the wxDC. */
    static Create(dc) {
        return new wxGraphicsContext(native.wxGraphicsContext_Create(unwrap(dc)));
    }

    /** Takes a wxBrush, a gradient brush, or null for none. */
    SetBrush(brush) {
        if (brush instanceof wxGraphicsBrush) native.wxGraphicsContext_SetGraphicsBrush(this.id, brush.id);
        else native.wxGraphicsContext_SetPlainBrush(this.id, unwrap(brush));
    }
}

module.exports = {
    wxFont,
    wxBitmap,
    wxPen,
    wxBrush,
    wxGraphicsBrush,
    wxGraphicsPath,
    wxDC,
    wxPaintDC,
    wxAutoBufferedPaintDC,
    wxGraphicsContext,
};
