#include "common.h"

ObjectArray<wxWindow>& wxWindows = *new ObjectArray<wxWindow>;
ObjectArray<wxMenu>& wxMenus = *new ObjectArray<wxMenu>;

[[noreturn]] static void ThrowType(Args a, size_t i, const char* expected) {
    throw Napi::TypeError::New(a.Env(), "Argument " + std::to_string(i + 1) + " must be " + expected);
}

void ThrowBadObject(Args a, size_t i, const wxString& expected) {
    throw Napi::TypeError::New(
        a.Env(), "Argument " + std::to_string(i + 1) + " is not a live " + expected.utf8_string() +
                     " (wrong class, or already destroyed)"
    );
}

int IntArg(Args a, size_t i) {
    if (i >= a.Length() || !a[i].IsNumber()) ThrowType(a, i, "a number");
    return a[i].As<Napi::Number>().Int32Value();
}

int IntArg(Args a, size_t i, int def) { return Has(a, i) ? IntArg(a, i) : def; }

double DoubleArg(Args a, size_t i) {
    if (a.Length() <= i || !a[i].IsNumber()) ThrowType(a, i, "a number");
    return a[i].As<Napi::Number>().DoubleValue();
}

bool BoolArg(Args a, size_t i, bool def) { return Has(a, i) ? a[i].ToBoolean().Value() : def; }

wxString StrArg(Args a, size_t i) {
    if (i >= a.Length() || !a[i].IsString()) ThrowType(a, i, "a string");
    return wxString::FromUTF8(a[i].As<Napi::String>().Utf8Value());
}

wxString StrArg(Args a, size_t i, const wxString& def) { return Has(a, i) ? StrArg(a, i) : def; }

wxArrayString StrArrayArg(Args a, size_t i) {
    wxArrayString result;
    if (!Has(a, i)) return result;
    if (!a[i].IsArray()) ThrowType(a, i, "an array of strings");
    const auto arr = a[i].As<Napi::Array>();
    for (uint32_t n = 0; n < arr.Length(); n++) {
        const Napi::Value item = arr[n];
        if (!item.IsString()) ThrowType(a, i, "an array of strings");
        result.push_back(wxString::FromUTF8(item.As<Napi::String>().Utf8Value()));
    }
    return result;
}

wxColour ColourArg(Args a, size_t i) {
    const wxColour colour(StrArg(a, i));
    if (!colour.IsOk()) ThrowType(a, i, "a colour, such as \"red\" or \"#ff0000\"");
    return colour;
}

static bool PairArg(Args a, size_t i, const char* first, const char* second, int& x, int& y) {
    if (!Has(a, i)) return false;
    Napi::Value vx, vy;
    if (a[i].IsArray()) {
        const auto arr = a[i].As<Napi::Array>();
        vx = arr[0u];
        vy = arr[1u];
    } else if (a[i].IsObject()) {
        const auto obj = a[i].As<Napi::Object>();
        vx = obj.Get(first);
        vy = obj.Get(second);
    }
    if (vx.IsEmpty() || !vx.IsNumber() || !vy.IsNumber())
        ThrowType(a, i, (std::string("[a, b] or {") + first + ", " + second + "}").c_str());
    x = vx.As<Napi::Number>().Int32Value();
    y = vy.As<Napi::Number>().Int32Value();
    return true;
}

wxPoint PointArg(Args a, size_t i) {
    int x, y;
    return PairArg(a, i, "x", "y", x, y) ? wxPoint(x, y) : wxDefaultPosition;
}

wxSize SizeArg(Args a, size_t i) {
    int w, h;
    return PairArg(a, i, "width", "height", w, h) ? wxSize(w, h) : wxDefaultSize;
}

static Napi::Object Init(Napi::Env env, Napi::Object exports) {
    exports.Set("wxVERSION_STRING", ToJs(env, wxString(wxVERSION_STRING)));
    InitConstants(exports);
    InitApp(exports);
    InitEvents(exports);
    InitWindows(exports);
    InitCapture(exports);
    InitControls(exports);
    InitMenus(exports);
    InitSizers(exports);
    InitDialogs(exports);
    InitContainers(exports);
    InitImages(exports);
    InitDrawing(exports);
    InitWebView(exports);
    return exports;
}

NODE_API_MODULE(wx_node, Init)
