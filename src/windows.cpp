#include "common.h"

#if defined(__APPLE__)
namespace wxMouseCapture {
extern wxVector<wxWindow*> stack;
}
static void ReleaseCaptured(wxWindow* changed) {
    auto& stack = wxMouseCapture::stack;
    while (!stack.empty()) {
        wxWindow* top = stack.back();
        if (top != changed) {
            bool descendant = false;
            for (wxWindow* parent = top; nullptr != parent; parent = parent->GetParent())
                if (parent == changed) { descendant = true; break; }
            if (!descendant) break;
        }
        wxWindow* win = top;
        win->CallAfter([win] {
            wxMouseCaptureLostEvent lost(win->GetId());
            lost.SetEventObject(win);
            win->ProcessWindowEvent(lost);
        });
        win->ReleaseMouse();
    }
}
#endif

void InitWindows(Napi::Object exports) {
    Def(exports, "wxWindow_new", [](Args a) {
        return wxWindows.Add(
            new wxWindow(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, 0))
        );
    });
    Def(exports, "wxWindow_IsAlive",
        [](Args a) { return nullptr != wxWindows.Get(static_cast<uint32_t>(IntArg(a, 0))); });
    Def(exports, "wxWindow_GetClassName",
        [](Args a) { return wxString(Win<wxWindow>(a)->GetClassInfo()->GetClassName()); });
    Def(exports, "wxWindow_GetId", [](Args a) { return static_cast<int>(Win<wxWindow>(a)->GetId()); });
    Def(exports, "wxWindow_GetParent", [](Args a) { return Win<wxWindow>(a)->GetParent(); });
    Def(exports, "wxWindow_GetChildren", [](Args a) {
        const auto& children = Win<wxWindow>(a)->GetChildren();
        return std::vector<wxWindow*>(children.begin(), children.end());
    });
    Def(exports, "wxWindow_FindWindow",
        [](Args a) { return Win<wxWindow>(a)->FindWindow(static_cast<long>(IntArg(a, 1))); });

    Def(exports, "wxWindow_Show", [](Args a) {
        auto* win = Win<wxWindow>(a);
        const bool show = BoolArg(a, 1, true);
#if defined(__APPLE__)
        if (!show) ReleaseCaptured(win);
#endif
        return win->Show(show);
    });
    Def(exports, "wxWindow_Hide", [](Args a) {
        auto* win = Win<wxWindow>(a);
#if defined(__APPLE__)
        ReleaseCaptured(win);
#endif
        return win->Hide();
    });
    Def(exports, "wxWindow_IsShown", [](Args a) { return Win<wxWindow>(a)->IsShown(); });
    Def(exports, "wxWindow_Enable", [](Args a) {
        auto* win = Win<wxWindow>(a);
        const bool enable = BoolArg(a, 1, true);
#if defined(__APPLE__)
        if (!enable) ReleaseCaptured(win);
#endif
        return win->Enable(enable);
    });
    Def(exports, "wxWindow_Disable", [](Args a) {
        auto* win = Win<wxWindow>(a);
#if defined(__APPLE__)
        ReleaseCaptured(win);
#endif
        return win->Disable();
    });
    Def(exports, "wxWindow_IsEnabled", [](Args a) { return Win<wxWindow>(a)->IsEnabled(); });
    Def(exports, "wxWindow_Close", [](Args a) { return Win<wxWindow>(a)->Close(BoolArg(a, 1, false)); });
    Def(exports, "wxWindow_Destroy", [](Args a) { return DestroySafely(Win<wxWindow>(a)); });

    Def(exports, "wxWindow_SetLabel", [](Args a) { Win<wxWindow>(a)->SetLabel(StrArg(a, 1)); });
    Def(exports, "wxWindow_GetLabel", [](Args a) { return Win<wxWindow>(a)->GetLabel(); });
    Def(exports, "wxWindow_SetName", [](Args a) { Win<wxWindow>(a)->SetName(StrArg(a, 1)); });
    Def(exports, "wxWindow_GetName", [](Args a) { return Win<wxWindow>(a)->GetName(); });
    Def(exports, "wxWindow_SetToolTip", [](Args a) { Win<wxWindow>(a)->SetToolTip(StrArg(a, 1)); });

    Def(exports, "wxWindow_SetSize", [](Args a) { Win<wxWindow>(a)->SetSize(SizeArg(a, 1)); });
    Def(exports, "wxWindow_GetSize", [](Args a) { return Win<wxWindow>(a)->GetSize(); });
    Def(exports, "wxWindow_SetClientSize", [](Args a) { Win<wxWindow>(a)->SetClientSize(SizeArg(a, 1)); });
    Def(exports, "wxWindow_GetClientSize", [](Args a) { return Win<wxWindow>(a)->GetClientSize(); });
    Def(exports, "wxWindow_GetBestSize", [](Args a) { return Win<wxWindow>(a)->GetBestSize(); });
    Def(exports, "wxWindow_GetEffectiveMinSize", [](Args a) { return Win<wxWindow>(a)->GetEffectiveMinSize(); });
    Def(exports, "wxWindow_SetMinSize", [](Args a) { Win<wxWindow>(a)->SetMinSize(SizeArg(a, 1)); });
    Def(exports, "wxWindow_SetMaxSize", [](Args a) { Win<wxWindow>(a)->SetMaxSize(SizeArg(a, 1)); });
    Def(exports, "wxWindow_SetPosition", [](Args a) { Win<wxWindow>(a)->Move(PointArg(a, 1)); });
    // (rows): a flat array of id, x, y, width, height. Moves all these children at once
    Def(exports, "wxWindow_MoveChildren", [](Args a) {
        auto* parent = Win<wxWindow>(a);
        if (2 > a.Length() || !a[1].IsArray()) throw Napi::TypeError::New(a.Env(), "Argument 2 must be an array");
        const auto list = a[1].As<Napi::Array>();
        std::vector<int> values;
        for (uint32_t i = 0; list.Length() > i; i++) values.push_back(list.Get(i).ToNumber().Int32Value());
        for (size_t i = 0; values.size() > i + 4; i += 5) {
            const auto* child = wxWindows.Get(static_cast<uint32_t>(values[i]));
            if (!child || parent != child->GetParent())
                throw Napi::Error::New(a.Env(), "Only the children of the window can be moved");
        }
        const wxWindow::ChildrenRepositioningGuard guard(parent);
        for (size_t i = 0; values.size() > i + 4; i += 5) {
            auto* child = wxWindows.Get(static_cast<uint32_t>(values[i]));
            child->SetSize(values[i + 1], values[i + 2], values[i + 3], values[i + 4]);
        }
    });
    Def(exports, "wxWindow_Freeze", [](Args a) { Win<wxWindow>(a)->Freeze(); });
    Def(exports, "wxWindow_Thaw", [](Args a) {
        if (!Win<wxWindow>(a)->IsFrozen()) throw Napi::Error::New(a.Env(), "Thaw() without Freeze()");
        Win<wxWindow>(a)->Thaw();
    });
    Def(exports, "wxWindow_GetPosition", [](Args a) { return Win<wxWindow>(a)->GetPosition(); });
    // Device independent pixels, for high DPI screens
    Def(exports, "wxWindow_FromDIP", [](Args a) { return Win<wxWindow>(a)->FromDIP(IntArg(a, 1)); });

    Def(exports, "wxWindow_Fit", [](Args a) { Win<wxWindow>(a)->Fit(); });
    Def(exports, "wxWindow_Layout", [](Args a) { return Win<wxWindow>(a)->Layout(); });
    Def(exports, "wxWindow_Centre", [](Args a) { Win<wxWindow>(a)->Centre(IntArg(a, 1, wxBOTH)); });
    Def(exports, "wxWindow_Raise", [](Args a) { Win<wxWindow>(a)->Raise(); });
    Def(exports, "wxWindow_Refresh", [](Args a) { Win<wxWindow>(a)->Refresh(); });
    Def(exports, "wxWindow_Update", [](Args a) { Win<wxWindow>(a)->Update(); });
    Def(exports, "wxWindow_SetFocus", [](Args a) { Win<wxWindow>(a)->SetFocus(); });
    Def(exports, "wxWindow_HasFocus", [](Args a) { return Win<wxWindow>(a)->HasFocus(); });
    Def(exports, "wxWindow_SetBackgroundColour",
        [](Args a) { return Win<wxWindow>(a)->SetBackgroundColour(ColourArg(a, 1)); });
    Def(exports, "wxWindow_SetForegroundColour",
        [](Args a) { return Win<wxWindow>(a)->SetForegroundColour(ColourArg(a, 1)); });

    Def(exports, "wxWindow_GetBackgroundColour",
        [](Args a) { return Win<wxWindow>(a)->GetBackgroundColour().GetAsString(wxC2S_CSS_SYNTAX); });
    Def(exports, "wxWindow_GetForegroundColour",
        [](Args a) { return Win<wxWindow>(a)->GetForegroundColour().GetAsString(wxC2S_CSS_SYNTAX); });
    // (alpha): from 0 to 255. Returns false where the platform cannot do it
    Def(exports, "wxWindow_SetTransparent", [](Args a) {
        const int alpha = IntArg(a, 1);
        if (0 > alpha || 255 < alpha) throw Napi::RangeError::New(a.Env(), "The alpha must be between 0 and 255");
        return Win<wxWindow>(a)->SetTransparent(static_cast<wxByte>(alpha));
    });
    Def(exports, "wxWindow_GetWindowStyleFlag", [](Args a) {
        return static_cast<int>(Win<wxWindow>(a)->GetWindowStyleFlag());
    });
    Def(exports, "wxWindow_SetWindowStyleFlag", [](Args a) {
        Win<wxWindow>(a)->SetWindowStyleFlag(static_cast<long>(IntArg(a, 1)));
    });
    // (stockCursor): a wxCURSOR_* constant
    Def(exports, "wxWindow_SetCursor", [](Args a) {
        const int cursor = IntArg(a, 1);
        if (wxCURSOR_NONE >= cursor || wxCURSOR_MAX <= cursor) throw Napi::RangeError::New(a.Env(), "Unknown cursor");
        return Win<wxWindow>(a)->SetCursor(wxCursor(static_cast<wxStockCursor>(cursor)));
    });
    Def(exports, "wxWindow_GetTextExtent", [](Args a) { return Win<wxWindow>(a)->GetTextExtent(StrArg(a, 1)); });
    Def(exports, "wxWindow_ClientToScreen", [](Args a) { return Win<wxWindow>(a)->ClientToScreen(PointArg(a, 1)); });
    Def(exports, "wxWindow_ScreenToClient", [](Args a) { return Win<wxWindow>(a)->ScreenToClient(PointArg(a, 1)); });
    // (effect, timeout): a wxSHOW_EFFECT_* constant
    Def(exports, "wxWindow_ShowWithEffect", [](Args a) {
        auto* window = Win<wxWindow>(a);
        return AnimateShow(window, true, EffectArg(a, 1, window->IsTopLevel()), IntArg(a, 2, 0));
    });
    Def(exports, "wxWindow_HideWithEffect", [](Args a) {
        auto* window = Win<wxWindow>(a);
        return AnimateShow(window, false, EffectArg(a, 1, window->IsTopLevel()), IntArg(a, 2, 0));
    });
    // (mask): the wxTOUCH_* gestures to receive
    Def(exports, "wxWindow_EnableTouchEvents",
        [](Args a) { return Win<wxWindow>(a)->EnableTouchEvents(IntArg(a, 1)); });

    Def(exports, "wxTopLevelWindow_SetTitle", [](Args a) { Win<wxTopLevelWindow>(a)->SetTitle(StrArg(a, 1)); });
    Def(exports, "wxTopLevelWindow_GetTitle", [](Args a) { return Win<wxTopLevelWindow>(a)->GetTitle(); });
    Def(exports, "wxTopLevelWindow_Maximize", [](Args a) { Win<wxTopLevelWindow>(a)->Maximize(BoolArg(a, 1, true)); });
    Def(exports, "wxTopLevelWindow_IsMaximized", [](Args a) { return Win<wxTopLevelWindow>(a)->IsMaximized(); });
    Def(exports, "wxTopLevelWindow_Iconize", [](Args a) { Win<wxTopLevelWindow>(a)->Iconize(BoolArg(a, 1, true)); });
    Def(exports, "wxTopLevelWindow_IsIconized", [](Args a) { return Win<wxTopLevelWindow>(a)->IsIconized(); });
    Def(exports, "wxTopLevelWindow_ShowFullScreen",
        [](Args a) { return Win<wxTopLevelWindow>(a)->ShowFullScreen(BoolArg(a, 1, true)); });
    Def(exports, "wxTopLevelWindow_IsActive", [](Args a) { return Win<wxTopLevelWindow>(a)->IsActive(); });

    // (parent, id, title, pos, size, style)
    Def(exports, "wxFrame_new", [](Args a) {
        return wxWindows.Add(new wxFrame(
            WinOrNull(a, 0), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""), PointArg(a, 3), SizeArg(a, 4),
            IntArg(a, 5, wxDEFAULT_FRAME_STYLE)
        ));
    });
    Def(exports, "wxFrame_SetMenuBar", [](Args a) {
        auto* bar = Win<wxMenuBar>(a, 1);
        if (bar->IsAttached()) throw Napi::Error::New(a.Env(), "This wxMenuBar already has a frame");
        Win<wxFrame>(a)->SetMenuBar(bar);
    });
    Def(exports, "wxFrame_GetMenuBar", [](Args a) -> wxWindow* { return Win<wxFrame>(a)->GetMenuBar(); });
    Def(exports, "wxFrame_CreateStatusBar", [](Args a) -> wxWindow* {
        auto* frame = Win<wxFrame>(a);
        if (frame->GetStatusBar()) throw Napi::Error::New(a.Env(), "This wxFrame already has a status bar");
        return frame->CreateStatusBar(IntArg(a, 1, 1));
    });
    Def(exports, "wxFrame_GetStatusBar", [](Args a) -> wxWindow* { return Win<wxFrame>(a)->GetStatusBar(); });
    Def(exports, "wxFrame_SetStatusText", [](Args a) {
        auto* frame = Win<wxFrame>(a);
        if (!frame->GetStatusBar()) throw Napi::Error::New(a.Env(), "Call CreateStatusBar() first");
        frame->SetStatusText(StrArg(a, 1), IntArg(a, 2, 0));
    });
    Def(exports, "wxStatusBar_SetStatusText",
        [](Args a) { Win<wxStatusBar>(a)->SetStatusText(StrArg(a, 1), IntArg(a, 2, 0)); });
    Def(exports, "wxStatusBar_GetStatusText",
        [](Args a) { return Win<wxStatusBar>(a)->GetStatusText(IntArg(a, 1, 0)); });

    Def(exports, "wxPanel_new", [](Args a) {
        return wxWindows.Add(new wxPanel(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, wxTAB_TRAVERSAL)
        ));
    });
}
