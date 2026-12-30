#include "common.h"

#include <algorithm>
#include <cmath>

#include <wx/dcbuffer.h>
#include <wx/graphics.h>

#ifdef __WXGTK__
#include <gtk/gtk.h>
#include <wx/fontutil.h>
#endif

namespace {

struct Context {
    Context() = default;
    Context(const Context&) = delete;
    Context& operator=(const Context&) = delete;
    ~Context() {
        for (; 0 < layers; layers--) gc->EndLayer();
        for (; 0 < states; states--) gc->PopState();
    }

    std::unique_ptr<wxGraphicsContext> gc;
    int states = 0;
    int layers = 0;
    bool hasFont = false;
    wxFont font;
    wxColour colour;
};

ValueArray<wxPen>& wxPens = *new ValueArray<wxPen>;
ValueArray<wxBrush>& wxBrushes = *new ValueArray<wxBrush>;
ValueArray<wxGraphicsBrush>& wxGraphicsBrushes = *new ValueArray<wxGraphicsBrush>;
ValueArray<wxGraphicsPath>& wxGraphicsPaths = *new ValueArray<wxGraphicsPath>;

PaintScope* g_paintScope = nullptr;
uint32_t g_lastPaintId = 0;

template <class T>
const T& ValueArg(Args a, size_t i, const ValueArray<T>& values, const char* name) {
    const auto* value = Has(a, i) ? values.Get(a[i]) : nullptr;
    if (!value) ThrowBadObject(a, i, name);
    return *value;
}

} // namespace

void ReleaseDrawing() {
    wxGraphicsBrushes.Clear();
    wxGraphicsPaths.Clear();
}

struct PaintScope::Objects {
    std::unique_ptr<wxDC> dc;
    uint32_t dcId = 0;
    std::unordered_map<uint32_t, Context> contexts;
};

PaintScope::PaintScope(wxEvent& event) : m_event(event), m_outer(g_paintScope), m_objects(new Objects) {
    m_window = wxEVT_PAINT == event.GetEventType() ? wxDynamicCast(event.GetEventObject(), wxWindow) : nullptr;
    if (m_window) g_paintScope = this;
}

PaintScope::~PaintScope() {
    if (!m_window) return;
    g_paintScope = m_outer;
    if (!m_objects->dc && !m_event.GetSkipped()) m_objects->dc = std::make_unique<wxPaintDC>(m_window);
    m_objects->contexts.clear();
    m_objects->dc.reset();
}

namespace {

template <class T>
uint32_t NewPaintDC(Args a) {
    auto* win = Win<wxWindow>(a);
    if (!g_paintScope || win != g_paintScope->GetWindow())
        throw Napi::Error::New(a.Env(), "Only a wxEVT_PAINT handler can paint, and only its own window");
    auto& objects = g_paintScope->GetObjects();
    if (objects.dc) throw Napi::Error::New(a.Env(), "This handler already has a paint DC");
    objects.dc = std::make_unique<T>(win);
    objects.dcId = ++g_lastPaintId;
    return objects.dcId;
}

wxDC& DCArg(Args a, size_t i = 0) {
    if (g_paintScope && Has(a, i) && a[i].IsNumber()) {
        auto& objects = g_paintScope->GetObjects();
        if (objects.dc && objects.dcId == a[i].As<Napi::Number>().Uint32Value()) return *objects.dc;
    }
    throw Napi::TypeError::New(a.Env(), "This wxDC is not usable any more: it ends with its wxEVT_PAINT handler");
}

Context& ContextArg(Args a) {
    if (g_paintScope && Has(a, 0) && a[0].IsNumber()) {
        auto& contexts = g_paintScope->GetObjects().contexts;
        const auto it = contexts.find(a[0].As<Napi::Number>().Uint32Value());
        if (contexts.end() != it) return it->second;
    }
    throw Napi::TypeError::New(
        a.Env(), "This wxGraphicsContext is not usable any more: it ends with its wxEVT_PAINT handler"
    );
}

// On Windows, the default renderer (GDI+) ignores the opacity of layers: Direct2D does not
std::unique_ptr<wxGraphicsContext> CreateContext(const wxDC& dc) {
    wxGraphicsContext* gc = nullptr;
#if defined(__WXMSW__) && wxUSE_GRAPHICS_DIRECT2D
    if (auto* renderer = wxGraphicsRenderer::GetDirect2DRenderer()) gc = renderer->CreateContextFromUnknownDC(dc);
#endif
    return std::unique_ptr<wxGraphicsContext>(gc ? gc : wxGraphicsContext::CreateFromUnknownDC(dc));
}

wxGraphicsContext& GC(Args a) { return *ContextArg(a).gc; }

#ifdef __WXGTK__
// Whether the current transformation changes the proportions
bool IsStretched(cairo_t* cairo) {
    cairo_matrix_t m;
    cairo_get_matrix(cairo, &m);
    const double x = std::hypot(m.xx, m.yx), y = std::hypot(m.xy, m.yy);
    const double tolerance = 1e-6 * std::max(x, y);
    return tolerance < std::abs(x - y) || tolerance * std::max(x, y) < std::abs(m.xx * m.xy + m.yx * m.yy);
}

// Same as DrawText() in wxWidgets, except that Pango measures the letters before the transformation: it gives them
// wrong widths in a stretched context
void DrawStretchedText(cairo_t* cairo, const Context& context, const wxString& text, double x, double y) {
    cairo_save(cairo);
    cairo_identity_matrix(cairo);
    PangoLayout* layout = pango_cairo_create_layout(cairo);
    cairo_restore(cairo);
    GdkScreen* screen = gdk_screen_get_default();
    const float scale = screen ? static_cast<float>(gdk_screen_get_resolution(screen) / 96) : 1;
    const wxFont font = 1 == scale ? context.font : context.font.Scaled(scale);
    pango_layout_set_font_description(layout, font.GetNativeFontInfo()->description);
    const auto utf8 = text.utf8_str();
    pango_layout_set_text(layout, utf8, static_cast<int>(utf8.length()));
    context.font.GTKSetPangoAttrs(layout);
    const auto& colour = context.colour;
    cairo_save(cairo);
    cairo_set_source_rgba(
        cairo, colour.Red() / 255.0, colour.Green() / 255.0, colour.Blue() / 255.0, colour.Alpha() / 255.0
    );
    cairo_move_to(cairo, x, y);
    pango_cairo_show_layout(cairo, layout);
    cairo_restore(cairo);
    g_object_unref(layout);
}
#endif

void DrawTextAt(const Context& context, const wxString& text, double x, double y) {
#ifdef __WXGTK__
    auto* cairo = static_cast<cairo_t*>(context.gc->GetNativeContext());
    if (IsStretched(cairo)) {
        DrawStretchedText(cairo, context, text, x, y);
        return;
    }
#endif
    context.gc->DrawText(text, x, y);
}

wxGraphicsPath& PathArg(Args a, size_t i = 0) {
    return const_cast<wxGraphicsPath&>(ValueArg(a, i, wxGraphicsPaths, "wxGraphicsPath"));
}

// Colours and offsets: [['red', 0], ['blue', 1]]
wxGraphicsGradientStops StopsArg(Args a, size_t i) {
    const auto fail = [&] {
        return Napi::TypeError::New(a.Env(), "Gradient stops must be [colour, offset] pairs, at least two");
    };
    if (!Has(a, i) || !a[i].IsArray()) throw fail();
    const auto list = a[i].As<Napi::Array>();
    if (2 > list.Length()) throw fail();
    std::vector<wxGraphicsGradientStop> stops;
    for (uint32_t n = 0; list.Length() > n; n++) {
        const Napi::Value item = list[n];
        if (!item.IsArray()) throw fail();
        const Napi::Value name = item.As<Napi::Array>()[0u];
        const Napi::Value offset = item.As<Napi::Array>()[1u];
        if (!name.IsString() || !offset.IsNumber()) throw fail();
        const wxColour colour(wxString::FromUTF8(name.As<Napi::String>().Utf8Value()));
        const float position = offset.As<Napi::Number>().FloatValue();
        if (!colour.IsOk() || !(0 <= position && 1 >= position)) throw fail();
        stops.emplace_back(colour, position);
    }
    wxGraphicsGradientStops result(stops.front().GetColour(), stops.back().GetColour());
    for (size_t n = 0; stops.size() > n; n++) {
        const bool isEdge =
            (0 == n && 0 == stops[n].GetPosition()) || (stops.size() - 1 == n && 1 == stops[n].GetPosition());
        if (!isEdge) result.Add(stops[n]);
    }
    return result;
}

void InitTools(Napi::Object exports) {
    // (colour, width, style)
    Def(exports, "wxPen_new", [](Args a) {
        const int width = IntArg(a, 1, 1);
        if (0 > width) throw Napi::RangeError::New(a.Env(), "The width must not be negative");
        return wxPens.Add(wxPen(ColourArg(a, 0), width, static_cast<wxPenStyle>(IntArg(a, 2, wxPENSTYLE_SOLID))));
    });
    Def(exports, "wxPen_delete", [](Args a) { wxPens.Remove(a[0]); }, false);
    // (colour)
    Def(exports, "wxBrush_new", [](Args a) { return wxBrushes.Add(wxBrush(ColourArg(a, 0))); });
    Def(exports, "wxBrush_delete", [](Args a) { wxBrushes.Remove(a[0]); }, false);
    Def(exports, "wxGraphicsBrush_delete", [](Args a) { wxGraphicsBrushes.Remove(a[0]); }, false);
    Def(exports, "wxGraphicsPath_delete", [](Args a) { wxGraphicsPaths.Remove(a[0]); }, false);
}

void InitDC(Napi::Object exports) {
    // (window)
    Def(exports, "wxPaintDC_new", NewPaintDC<wxPaintDC>);
    // (window): needs SetBackgroundStyle(wxBG_STYLE_PAINT)
    Def(exports, "wxAutoBufferedPaintDC_new", [](Args a) {
        if (wxBG_STYLE_PAINT != Win<wxWindow>(a)->GetBackgroundStyle())
            throw Napi::Error::New(a.Env(), "Call SetBackgroundStyle(wxBG_STYLE_PAINT) on the window first");
        return NewPaintDC<wxAutoBufferedPaintDC>(a);
    });
    Def(exports, "wxDC_SetBackground", [](Args a) { DCArg(a).SetBackground(ValueArg(a, 1, wxBrushes, "wxBrush")); });
    Def(exports, "wxDC_Clear", [](Args a) { DCArg(a).Clear(); });
    Def(exports, "wxDC_GetSize", [](Args a) { return DCArg(a).GetSize(); });
    // (point): the colour, as a CSS string
    Def(exports, "wxDC_GetPixel", [](Args a) {
        wxColour colour;
        DCArg(a).GetPixel(PointArg(a, 1), &colour);
        return colour.GetAsString(wxC2S_CSS_SYNTAX);
    });
    // (style): wxBG_STYLE_PAINT when a wxEVT_PAINT handler paints the whole window
    Def(exports, "wxWindow_SetBackgroundStyle", [](Args a) {
        const int style = IntArg(a, 1);
        if (wxBG_STYLE_ERASE != style && wxBG_STYLE_SYSTEM != style && wxBG_STYLE_PAINT != style)
            throw Napi::RangeError::New(a.Env(), "Unknown background style");
        return Win<wxWindow>(a)->SetBackgroundStyle(static_cast<wxBackgroundStyle>(style));
    });
}

void InitContext(Napi::Object exports) {
    // (dc)
    Def(exports, "wxGraphicsContext_Create", [](Args a) {
        auto gc = CreateContext(DCArg(a));
        if (!gc) throw Napi::Error::New(a.Env(), "Could not create the wxGraphicsContext");
        g_paintScope->GetObjects().contexts[++g_lastPaintId].gc = std::move(gc);
        return g_lastPaintId;
    });
    // Ends the drawing now, instead of with the handler: the wxDC then has the result
    Def(exports, "wxGraphicsContext_Destroy", [](Args a) {
        ContextArg(a);
        g_paintScope->GetObjects().contexts.erase(a[0].As<Napi::Number>().Uint32Value());
    });
    // (pen): null for none
    Def(exports, "wxGraphicsContext_SetPen",
        [](Args a) { GC(a).SetPen(Has(a, 1) ? ValueArg(a, 1, wxPens, "wxPen") : *wxTRANSPARENT_PEN); });
    Def(exports, "wxGraphicsContext_SetPlainBrush",
        [](Args a) { GC(a).SetBrush(Has(a, 1) ? ValueArg(a, 1, wxBrushes, "wxBrush") : *wxTRANSPARENT_BRUSH); });
    Def(exports, "wxGraphicsContext_SetGraphicsBrush",
        [](Args a) { GC(a).SetBrush(ValueArg(a, 1, wxGraphicsBrushes, "wxGraphicsBrush")); });
    // (x1, y1, x2, y2, stops)
    Def(exports, "wxGraphicsContext_CreateLinearGradientBrush", [](Args a) {
        return wxGraphicsBrushes.Add(GC(a).CreateLinearGradientBrush(
            DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4), StopsArg(a, 5)
        ));
    });
    // (startX, startY, endX, endY, radius, stops)
    Def(exports, "wxGraphicsContext_CreateRadialGradientBrush", [](Args a) {
        return wxGraphicsBrushes.Add(GC(a).CreateRadialGradientBrush(
            DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4), DoubleArg(a, 5), StopsArg(a, 6)
        ));
    });

    // (x1, y1, x2, y2)
    Def(exports, "wxGraphicsContext_StrokeLine",
        [](Args a) { GC(a).StrokeLine(DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4)); });
    // (x, y, width, height)
    Def(exports, "wxGraphicsContext_DrawRectangle",
        [](Args a) { GC(a).DrawRectangle(DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4)); });
    // (x, y, width, height, radius)
    Def(exports, "wxGraphicsContext_DrawRoundedRectangle", [](Args a) {
        GC(a).DrawRoundedRectangle(DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4), DoubleArg(a, 5));
    });
    // (x, y, width, height)
    Def(exports, "wxGraphicsContext_DrawEllipse",
        [](Args a) { GC(a).DrawEllipse(DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4)); });
    // (bitmap, x, y, width, height)
    Def(exports, "wxGraphicsContext_DrawBitmap", [](Args a) {
        auto& gc = GC(a);
        if (!Has(a, 1)) ThrowBadObject(a, 1, "wxBitmap");
        const double width = DoubleArg(a, 4), height = DoubleArg(a, 5);
        if (1 > width || 1 > height) throw Napi::RangeError::New(a.Env(), "The size must be at least 1");
        const wxSize pixels(static_cast<int>(width), static_cast<int>(height));
        gc.DrawBitmap(BitmapFromJs(a.Env(), a[1]).GetBitmap(pixels), DoubleArg(a, 2), DoubleArg(a, 3), width, height);
    });

    // (font, colour)
    Def(exports, "wxGraphicsContext_SetFont", [](Args a) {
        auto& context = ContextArg(a);
        context.font = FontArg(a, 1);
        context.colour = ColourArg(a, 2);
        context.gc->SetFont(context.font, context.colour);
        context.hasFont = true;
    });
    // (text, x, y, angle): the angle is in radians
    Def(exports, "wxGraphicsContext_DrawText", [](Args a) {
        auto& context = ContextArg(a);
        if (!context.hasFont) throw Napi::Error::New(a.Env(), "Call SetFont() first");
        const double x = DoubleArg(a, 2), y = DoubleArg(a, 3);
        const auto text = StrArg(a, 1);
        if (!Has(a, 4)) {
            DrawTextAt(context, text, x, y);
            return;
        }
        const double angle = DoubleArg(a, 4);
        const auto transform = context.gc->GetTransform();
        context.gc->Translate(x, y);
        context.gc->Rotate(-angle);
        DrawTextAt(context, text, 0, 0);
        context.gc->SetTransform(transform);
    });
    Def(exports, "wxGraphicsContext_GetTextExtent", [](Args a) -> Napi::Value {
        auto& context = ContextArg(a);
        if (!context.hasFont) throw Napi::Error::New(a.Env(), "Call SetFont() first");
        double width = 0, height = 0;
        const auto text = StrArg(a, 1);
#ifdef __WXGTK__
        auto* cairo = static_cast<cairo_t*>(context.gc->GetNativeContext());
        cairo_save(cairo);
        if (IsStretched(cairo)) cairo_identity_matrix(cairo);
        context.gc->GetTextExtent(text, &width, &height);
        cairo_restore(cairo);
#else
        context.gc->GetTextExtent(text, &width, &height);
#endif
        auto size = Napi::Object::New(a.Env());
        size.Set("width", width);
        size.Set("height", height);
        return size;
    });

    Def(exports, "wxGraphicsContext_PushState", [](Args a) {
        auto& context = ContextArg(a);
        context.gc->PushState();
        context.states++;
    });
    Def(exports, "wxGraphicsContext_PopState", [](Args a) {
        auto& context = ContextArg(a);
        if (0 == context.states) throw Napi::Error::New(a.Env(), "PopState() without PushState()");
        context.gc->PopState();
        context.states--;
    });
    // (opacity): what follows is drawn with this opacity, from 0 to 1, until EndLayer()
    Def(exports, "wxGraphicsContext_BeginLayer", [](Args a) {
        auto& context = ContextArg(a);
        const double opacity = DoubleArg(a, 1);
        if (!(0 <= opacity && 1 >= opacity))
            throw Napi::RangeError::New(a.Env(), "The opacity must be between 0 and 1");
        context.gc->BeginLayer(opacity);
        context.layers++;
    });
    Def(exports, "wxGraphicsContext_EndLayer", [](Args a) {
        auto& context = ContextArg(a);
        if (0 == context.layers) throw Napi::Error::New(a.Env(), "EndLayer() without BeginLayer()");
        context.gc->EndLayer();
        context.layers--;
    });
    // (x, y, width, height)
    Def(exports, "wxGraphicsContext_Clip",
        [](Args a) { GC(a).Clip(DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4)); });
    Def(exports, "wxGraphicsContext_ResetClip", [](Args a) { GC(a).ResetClip(); });
    Def(exports, "wxGraphicsContext_Translate", [](Args a) { GC(a).Translate(DoubleArg(a, 1), DoubleArg(a, 2)); });
    Def(exports, "wxGraphicsContext_Scale", [](Args a) { GC(a).Scale(DoubleArg(a, 1), DoubleArg(a, 2)); });
    // (angle): in radians
    Def(exports, "wxGraphicsContext_Rotate", [](Args a) { GC(a).Rotate(DoubleArg(a, 1)); });
    Def(exports, "wxGraphicsContext_Flush", [](Args a) { GC(a).Flush(); });

    Def(exports, "wxGraphicsContext_CreatePath", [](Args a) { return wxGraphicsPaths.Add(GC(a).CreatePath()); });
    Def(exports, "wxGraphicsContext_StrokePath", [](Args a) { GC(a).StrokePath(PathArg(a, 1)); });
    Def(exports, "wxGraphicsContext_FillPath", [](Args a) { GC(a).FillPath(PathArg(a, 1)); });
    Def(exports, "wxGraphicsContext_DrawPath", [](Args a) { GC(a).DrawPath(PathArg(a, 1)); });
}

void InitPath(Napi::Object exports) {
    Def(exports, "wxGraphicsPath_MoveToPoint",
        [](Args a) { PathArg(a).MoveToPoint(DoubleArg(a, 1), DoubleArg(a, 2)); });
    Def(exports, "wxGraphicsPath_AddLineToPoint",
        [](Args a) { PathArg(a).AddLineToPoint(DoubleArg(a, 1), DoubleArg(a, 2)); });
    // (controlX1, controlY1, controlX2, controlY2, x, y)
    Def(exports, "wxGraphicsPath_AddCurveToPoint", [](Args a) {
        PathArg(a).AddCurveToPoint(
            DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4), DoubleArg(a, 5), DoubleArg(a, 6)
        );
    });
    // (x, y, radius, startAngle, endAngle, clockwise): the angles are in radians
    Def(exports, "wxGraphicsPath_AddArc", [](Args a) {
        PathArg(a).AddArc(
            DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4), DoubleArg(a, 5), BoolArg(a, 6, true)
        );
    });
    // (x, y, width, height)
    Def(exports, "wxGraphicsPath_AddRectangle",
        [](Args a) { PathArg(a).AddRectangle(DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4)); });
    // (x, y, width, height, radius)
    Def(exports, "wxGraphicsPath_AddRoundedRectangle", [](Args a) {
        PathArg(a).AddRoundedRectangle(
            DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3), DoubleArg(a, 4), DoubleArg(a, 5)
        );
    });
    // (x, y, radius)
    Def(exports, "wxGraphicsPath_AddCircle",
        [](Args a) { PathArg(a).AddCircle(DoubleArg(a, 1), DoubleArg(a, 2), DoubleArg(a, 3)); });
    Def(exports, "wxGraphicsPath_CloseSubpath", [](Args a) { PathArg(a).CloseSubpath(); });
}

} // namespace

void InitDrawing(Napi::Object exports) {
    InitTools(exports);
    InitDC(exports);
    InitContext(exports);
    InitPath(exports);
}
