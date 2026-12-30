#include "common.h"

#include <wx/notebook.h>
#include <wx/datectrl.h>
#include <wx/html/htmlwin.h>
#include <wx/spinctrl.h>
#include <wx/splitter.h>
#include <wx/timectrl.h>
#include <wx/wrapsizer.h>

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

static void InitConstants(Napi::Object exports) {
#define C(name) exports.Set(#name, static_cast<double>(name))
    C(wxID_ANY);
    C(wxID_OK);
    C(wxID_CANCEL);
    C(wxID_YES);
    C(wxID_NO);
    C(wxID_APPLY);
    C(wxID_CLOSE);
    C(wxID_HELP);
    C(wxID_EXIT);
    C(wxID_ABOUT);
    C(wxID_NEW);
    C(wxID_OPEN);
    C(wxID_SAVE);
    C(wxID_SAVEAS);
    C(wxID_UNDO);
    C(wxID_REDO);
    C(wxID_CUT);
    C(wxID_COPY);
    C(wxID_PASTE);
    C(wxID_DELETE);
    C(wxID_SELECTALL);
    C(wxID_FIND);
    C(wxID_PREFERENCES);
    C(wxID_HIGHEST);
    C(wxNOT_FOUND);

    C(wxHORIZONTAL);
    C(wxVERTICAL);
    C(wxBOTH);
    C(wxLEFT);
    C(wxRIGHT);
    C(wxTOP);
    C(wxBOTTOM);
    C(wxALL);
    C(wxEXPAND);
    C(wxSHAPED);
    C(wxALIGN_LEFT);
    C(wxALIGN_RIGHT);
    C(wxALIGN_TOP);
    C(wxALIGN_BOTTOM);
    C(wxALIGN_CENTER);
    C(wxALIGN_CENTRE);
    C(wxALIGN_CENTER_VERTICAL);
    C(wxALIGN_CENTER_HORIZONTAL);
    C(wxRESERVE_SPACE_EVEN_IF_HIDDEN);

    C(wxDEFAULT_FRAME_STYLE);
    C(wxDEFAULT_DIALOG_STYLE);
    C(wxCAPTION);
    C(wxCLOSE_BOX);
    C(wxMINIMIZE_BOX);
    C(wxMAXIMIZE_BOX);
    C(wxSYSTEM_MENU);
    C(wxRESIZE_BORDER);
    C(wxSTAY_ON_TOP);
    C(wxFRAME_NO_TASKBAR);
    C(wxFRAME_TOOL_WINDOW);
    C(wxFRAME_FLOAT_ON_PARENT);
    C(wxTAB_TRAVERSAL);
    C(wxWANTS_CHARS);
    C(wxVSCROLL);
    C(wxHSCROLL);
    C(wxBORDER_NONE);
    C(wxBORDER_SIMPLE);
    C(wxBORDER_SUNKEN);
    C(wxBORDER_THEME);

    C(wxTE_MULTILINE);
    C(wxTE_READONLY);
    C(wxTE_PASSWORD);
    C(wxTE_PROCESS_ENTER);
    C(wxTE_PROCESS_TAB);
    C(wxTE_RIGHT);
    C(wxTE_CENTRE);
    C(wxTE_DONTWRAP);
    C(wxTE_RICH2);
    C(wxBU_LEFT);
    C(wxBU_EXACTFIT);
    C(wxCHK_3STATE);
    C(wxCHK_ALLOW_3RD_STATE_FOR_USER);
    C(wxRB_GROUP);
    C(wxRB_SINGLE);
    C(wxRA_SPECIFY_COLS);
    C(wxRA_SPECIFY_ROWS);
    C(wxCB_READONLY);
    C(wxCB_DROPDOWN);
    C(wxCB_SORT);
    C(wxCB_SIMPLE);
    C(wxLB_SINGLE);
    C(wxLB_MULTIPLE);
    C(wxLB_EXTENDED);
    C(wxLB_SORT);
    C(wxSL_HORIZONTAL);
    C(wxSL_VERTICAL);
    C(wxSL_LABELS);
    C(wxSL_AUTOTICKS);
    C(wxSL_VALUE_LABEL);
    C(wxSL_MIN_MAX_LABELS);
    C(wxGA_HORIZONTAL);
    C(wxGA_VERTICAL);
    C(wxGA_SMOOTH);
    C(wxSP_ARROW_KEYS);
    C(wxSP_WRAP);
    C(wxLI_HORIZONTAL);
    C(wxLI_VERTICAL);
    C(wxST_NO_AUTORESIZE);
    C(wxST_ELLIPSIZE_END);
    C(wxNB_TOP);
    C(wxNB_BOTTOM);
    C(wxNB_LEFT);
    C(wxNB_RIGHT);

    C(wxITEM_NORMAL);
    C(wxITEM_CHECK);
    C(wxITEM_RADIO);
    C(wxITEM_SEPARATOR);

    C(wxOK);
    C(wxCANCEL);
    C(wxYES_NO);
    C(wxYES);
    C(wxNO);
    C(wxNO_DEFAULT);
    C(wxCANCEL_DEFAULT);
    C(wxICON_ERROR);
    C(wxICON_WARNING);
    C(wxICON_INFORMATION);
    C(wxICON_QUESTION);
    C(wxICON_NONE);
    C(wxCENTRE);
    C(wxFD_OPEN);
    C(wxFD_SAVE);
    C(wxFD_OVERWRITE_PROMPT);
    C(wxFD_FILE_MUST_EXIST);
    C(wxFD_MULTIPLE);
    C(wxFD_CHANGE_DIR);
    C(wxDD_DEFAULT_STYLE);
    C(wxDD_DIR_MUST_EXIST);

    C(WXK_BACK);
    C(WXK_TAB);
    C(WXK_RETURN);
    C(WXK_ESCAPE);
    C(WXK_SPACE);
    C(WXK_DELETE);
    C(WXK_SHIFT);
    C(WXK_ALT);
    C(WXK_CONTROL);
    C(WXK_END);
    C(WXK_HOME);
    C(WXK_LEFT);
    C(WXK_UP);
    C(WXK_RIGHT);
    C(WXK_DOWN);
    C(WXK_INSERT);
    C(WXK_PAGEUP);
    C(WXK_PAGEDOWN);
    C(WXK_F1);
    C(WXK_F2);
    C(WXK_F3);
    C(WXK_F4);
    C(WXK_F5);
    C(WXK_F6);
    C(WXK_F7);
    C(WXK_F8);
    C(WXK_F9);
    C(WXK_F10);
    C(WXK_F11);
    C(WXK_F12);
    C(WXK_NUMPAD_ENTER);
    C(wxFONTFAMILY_DEFAULT);
    C(wxFONTFAMILY_ROMAN);
    C(wxFONTFAMILY_SWISS);
    C(wxFONTFAMILY_MODERN);
    C(wxFONTFAMILY_TELETYPE);
    C(wxFONTFAMILY_SCRIPT);
    C(wxFONTFAMILY_DECORATIVE);
    C(wxFONTSTYLE_NORMAL);
    C(wxFONTSTYLE_ITALIC);
    C(wxFONTSTYLE_SLANT);
    C(wxFONTWEIGHT_THIN);
    C(wxFONTWEIGHT_EXTRALIGHT);
    C(wxFONTWEIGHT_LIGHT);
    C(wxFONTWEIGHT_NORMAL);
    C(wxFONTWEIGHT_MEDIUM);
    C(wxFONTWEIGHT_SEMIBOLD);
    C(wxFONTWEIGHT_BOLD);
    C(wxFONTWEIGHT_EXTRABOLD);
    C(wxFONTWEIGHT_HEAVY);
    C(wxCURSOR_ARROW);
    C(wxCURSOR_HAND);
    C(wxCURSOR_IBEAM);
    C(wxCURSOR_WAIT);
    C(wxCURSOR_CROSS);
    C(wxCURSOR_SIZING);
    C(wxCURSOR_SIZENS);
    C(wxCURSOR_SIZEWE);
    C(wxCURSOR_NO_ENTRY);
    C(wxSHOW_EFFECT_NONE);
    C(wxSHOW_EFFECT_ROLL_TO_LEFT);
    C(wxSHOW_EFFECT_ROLL_TO_RIGHT);
    C(wxSHOW_EFFECT_ROLL_TO_TOP);
    C(wxSHOW_EFFECT_ROLL_TO_BOTTOM);
    C(wxSHOW_EFFECT_SLIDE_TO_LEFT);
    C(wxSHOW_EFFECT_SLIDE_TO_RIGHT);
    C(wxSHOW_EFFECT_SLIDE_TO_TOP);
    C(wxSHOW_EFFECT_SLIDE_TO_BOTTOM);
    C(wxSHOW_EFFECT_BLEND);
    C(wxSHOW_EFFECT_EXPAND);
    C(wxTOUCH_PRESS_GESTURES);
    C(wxTOUCH_ZOOM_GESTURE);
    C(wxTOUCH_ROTATE_GESTURE);
    C(wxTOUCH_PAN_GESTURES);
    C(wxTOUCH_ALL_GESTURES);
    C(wxSHOW_SB_NEVER);
    C(wxSHOW_SB_DEFAULT);
    C(wxSHOW_SB_ALWAYS);
    C(wxDP_DEFAULT);
    C(wxDP_DROPDOWN);
    C(wxDP_SPIN);
    C(wxDP_SHOWCENTURY);
    C(wxDP_ALLOWNONE);
    C(wxTP_DEFAULT);
    C(wxTB_HORIZONTAL);
    C(wxTB_VERTICAL);
    C(wxTB_FLAT);
    C(wxTB_TEXT);
    C(wxTB_NOICONS);
    C(wxTB_BOTTOM);
    C(wxTB_HORZ_TEXT);
    C(wxTB_DEFAULT_STYLE);
    C(wxSP_3D);
    C(wxSP_LIVE_UPDATE);
    C(wxSP_BORDER);
    C(wxSP_NOBORDER);
    C(wxSP_THIN_SASH);
    C(wxHW_SCROLLBAR_AUTO);
    C(wxHW_SCROLLBAR_NEVER);
    C(wxHW_NO_SELECTION);
    C(wxEXTEND_LAST_ON_EACH_LINE);
    C(wxREMOVE_LEADING_SPACES);
    C(wxWRAPSIZER_DEFAULT_FLAGS);
    C(wxBG_STYLE_ERASE);
    C(wxBG_STYLE_SYSTEM);
    C(wxBG_STYLE_PAINT);
    C(wxPENSTYLE_SOLID);
    C(wxPENSTYLE_DOT);
    C(wxPENSTYLE_LONG_DASH);
    C(wxPENSTYLE_SHORT_DASH);
    C(wxPENSTYLE_DOT_DASH);
#undef C
}

static Napi::Object Init(Napi::Env env, Napi::Object exports) {
    exports.Set("wxVERSION_STRING", ToJs(env, wxString(wxVERSION_STRING)));
    InitConstants(exports);
    InitApp(exports);
    InitEvents(exports);
    InitWindows(exports);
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
