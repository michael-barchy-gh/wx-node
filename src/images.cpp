#include "common.h"

#include <wx/fontutil.h>
#include <wx/generic/statbmpg.h>
#include <wx/mstream.h>

namespace {

ValueArray<wxBitmapBundle>& wxBitmaps = *new ValueArray<wxBitmapBundle>;
ValueArray<wxFont>& wxFonts = *new ValueArray<wxFont>;

const wxFont& FontArg(Args a, size_t i) {
    const auto* font = Has(a, i) ? wxFonts.Get(a[i]) : nullptr;
    if (!font) ThrowBadObject(a, i, "wxFont");
    return *font;
}

wxImage LoadImage(Args a) {
    const wxLogNull noLog;
    wxImage image;
    if (Has(a, 0) && a[0].IsTypedArray()) {
        const auto bytes = a[0].As<Napi::Uint8Array>();
        wxMemoryInputStream stream(bytes.Data(), bytes.ByteLength());
        image.LoadFile(stream);
    } else {
        image.LoadFile(StrArg(a, 0));
    }
    if (!image.IsOk()) throw Napi::Error::New(a.Env(), "Could not load the image");
    return image;
}

void InitBitmaps(Napi::Object exports) {
    // (path or Uint8Array)
    Def(exports, "wxBitmap_new", [](Args a) { return wxBitmaps.Add(wxBitmapBundle::FromImage(LoadImage(a))); });
    // (svg, size)
    Def(exports, "wxBitmap_FromSVG", [](Args a) {
        const auto size = SizeArg(a, 1);
        if (0 >= size.x || 0 >= size.y) throw Napi::TypeError::New(a.Env(), "An SVG image needs a size");
        const auto bundle = wxBitmapBundle::FromSVG(StrArg(a, 0).utf8_str().data(), size);
        if (!bundle.IsOk()) throw Napi::Error::New(a.Env(), "Could not load the SVG image");
        return wxBitmaps.Add(bundle);
    });
    Def(exports, "wxBitmap_GetSize", [](Args a) { return BitmapFromJs(a.Env(), a[0]).GetDefaultSize(); });
    Def(exports, "wxBitmap_delete", [](Args a) { wxBitmaps.Remove(a[0]); }, false);

    // (parent, id, bitmap, pos, size, style)
    Def(exports, "wxStaticBitmap_new", [](Args a) {
        return wxWindows.Add(new wxGenericStaticBitmap(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), Has(a, 2) ? BitmapFromJs(a.Env(), a[2]) : wxBitmapBundle(),
            PointArg(a, 3), SizeArg(a, 4), IntArg(a, 5, 0)
        ));
    });
    Def(exports, "wxStaticBitmap_SetBitmap", [](Args a) {
        Win<wxGenericStaticBitmap>(a)->SetBitmap(Has(a, 1) ? BitmapFromJs(a.Env(), a[1]) : wxBitmapBundle());
    });
    // (mode): wxStaticBitmap.Scale_None, Scale_Fill, Scale_AspectFit or Scale_AspectFill
    Def(exports, "wxStaticBitmap_SetScaleMode", [](Args a) {
        const int mode = IntArg(a, 1);
        if (wxStaticBitmapBase::Scale_None > mode || wxStaticBitmapBase::Scale_AspectFill < mode)
            throw Napi::RangeError::New(a.Env(), "Unknown scale mode");
        Win<wxGenericStaticBitmap>(a)->SetScaleMode(static_cast<wxStaticBitmapBase::ScaleMode>(mode));
    });
    Def(exports, "wxStaticBitmap_GetScaleMode",
        [](Args a) { return static_cast<int>(Win<wxGenericStaticBitmap>(a)->GetScaleMode()); });
    // (bitmap, direction)
    Def(exports, "wxButton_SetBitmap", [](Args a) {
        const auto direction = static_cast<wxDirection>(IntArg(a, 2, wxLEFT));
        Win<wxButton>(a)->SetBitmap(Has(a, 1) ? BitmapFromJs(a.Env(), a[1]) : wxBitmapBundle(), direction);
    });
}

void InitFonts(Napi::Object exports) {
    // (pointSize, family, style, weight, underline, faceName)
    Def(exports, "wxFont_new", [](Args a) {
        const double size = DoubleArg(a, 0);
        const int weight = IntArg(a, 3, wxFONTWEIGHT_NORMAL);
        if (0 >= size) throw Napi::RangeError::New(a.Env(), "The font size must be positive");
        if (1 > weight || 1000 < weight)
            throw Napi::RangeError::New(a.Env(), "The font weight must be between 1 and 1000");
        const wxFont font(wxFontInfo(size)
                              .Family(static_cast<wxFontFamily>(IntArg(a, 1, wxFONTFAMILY_DEFAULT)))
                              .Style(static_cast<wxFontStyle>(IntArg(a, 2, wxFONTSTYLE_NORMAL)))
                              .Weight(weight)
                              .Underlined(BoolArg(a, 4, false))
                              .FaceName(StrArg(a, 5, "")));
        if (!font.IsOk()) throw Napi::Error::New(a.Env(), "Could not create the font");
        return wxFonts.Add(font);
    });
    Def(exports, "wxFont_delete", [](Args a) { wxFonts.Remove(a[0]); }, false);
    Def(exports, "wxFont_GetPointSize", [](Args a) { return FontArg(a, 0).GetFractionalPointSize(); });
    Def(exports, "wxFont_GetFamily", [](Args a) { return static_cast<int>(FontArg(a, 0).GetFamily()); });
    Def(exports, "wxFont_GetStyle", [](Args a) { return static_cast<int>(FontArg(a, 0).GetStyle()); });
    Def(exports, "wxFont_GetWeight", [](Args a) { return FontArg(a, 0).GetNumericWeight(); });
    Def(exports, "wxFont_GetUnderlined", [](Args a) { return FontArg(a, 0).GetUnderlined(); });
    Def(exports, "wxFont_GetFaceName", [](Args a) { return FontArg(a, 0).GetFaceName(); });
#if wxUSE_PRIVATE_FONTS
    // (path): makes the fonts of a file available to the application
    Def(exports, "wxFont_AddPrivateFont", [](Args a) {
        const wxLogNull noLog;
        return wxFont::AddPrivateFont(StrArg(a, 0));
    });
#endif
    Def(exports, "wxWindow_SetFont", [](Args a) { return Win<wxWindow>(a)->SetFont(FontArg(a, 1)); });
    Def(exports, "wxWindow_GetFont", [](Args a) { return wxFonts.Add(Win<wxWindow>(a)->GetFont()); });
}

} // namespace

const wxBitmapBundle& BitmapFromJs(Napi::Env env, Napi::Value value) {
    const auto* bitmap = wxBitmaps.Get(value);
    if (!bitmap) throw Napi::TypeError::New(env, "Expected a wxBitmap");
    return *bitmap;
}

void InitImages(Napi::Object exports) {
    InitBitmaps(exports);
    InitFonts(exports);
}
