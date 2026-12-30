#include "common.h"

#include <algorithm>
#include <unordered_set>

#include <wx/eventfilter.h>
#include <wx/recguard.h>

#ifdef __WXGTK__
#include <gtk/gtk.h>
#endif

// Defined in wincmn.cpp, without a header
namespace wxMouseCapture {
extern wxVector<wxWindow*> stack;
extern wxRecursionGuardFlag changing;
bool IsInCaptureStack(wxWindowBase* win);
} // namespace wxMouseCapture

namespace {

// wxWidgets stops with an assertion if a window loses the mouse without handling it, or is destroyed while it
// has it. This filter handles both, and sends wxEVT_MOUSE_CAPTURE_LOST to JS once the capture stack is empty,
// so that its handlers can capture the mouse again or destroy the window.
class CaptureFilter : public wxEventFilter {
public:
    int FilterEvent(wxEvent& event) override {
        const auto type = event.GetEventType();
        if (wxEVT_MOUSE_CAPTURE_LOST == type) return OnLost(event);
        if (wxEVT_DESTROY == type) OnDestroy(static_cast<wxWindow*>(event.GetEventObject()));
        return Event_Skip;
    }

    void Add(wxWindow* win) { m_windows.insert(win); }
    void Remove(wxWindow* win) { m_windows.erase(win); }

private:
    int OnLost(wxEvent& event) {
        if (m_sending) {
            m_sending = false;
            return Event_Skip;
        }
        auto* win = static_cast<wxWindow*>(event.GetEventObject());
        if (0 == m_windows.erase(win)) return Event_Skip;
        win->CallAfter([this, win] {
            wxMouseCaptureLostEvent lost(win->GetId());
            lost.SetEventObject(win);
            m_sending = true;
            win->ProcessWindowEvent(lost);
        });
        return Event_Processed;
    }

    void OnDestroy(wxWindow* win) {
        m_windows.erase(win);
        auto& stack = wxMouseCapture::stack;
        if (!wxMouseCapture::IsInCaptureStack(win)) return;
        if (stack.back() == win && win->HasCapture())
            win->ReleaseMouse();
        else
            stack.erase(std::find(stack.begin(), stack.end(), win));
    }

    std::unordered_set<wxWindow*> m_windows;
    bool m_sending = false;
};

CaptureFilter& Filter() {
    static auto* filter = [] {
        auto* created = new CaptureFilter;
        wxEvtHandler::AddFilter(created);
        return created;
    }();
    return *filter;
}

bool IsOnScreen(wxWindow* win) {
#ifdef __WXGTK__
    if (!gtk_widget_get_realized(win->GetConnectWidget())) return false;
#endif
    return win->IsShownOnScreen();
}

} // namespace

void InitCapture(Napi::Object exports) {
    Filter();

    Def(exports, "wxWindow_CaptureMouse", [](Args a) {
        auto* win = Win<wxWindow>(a);
        if (wxMouseCapture::IsInCaptureStack(win))
            throw Napi::Error::New(a.Env(), "This window has already captured the mouse");
        if (wxMouseCapture::changing) throw Napi::Error::New(a.Env(), "The mouse capture is already changing");
        if (win->IsBeingDeleted() || !IsOnScreen(win))
            throw Napi::Error::New(a.Env(), "Only a window shown on the screen can capture the mouse");
        win->CaptureMouse();
        Filter().Add(win);
    });
    Def(exports, "wxWindow_ReleaseMouse", [](Args a) {
        auto* win = Win<wxWindow>(a);
        const auto& stack = wxMouseCapture::stack;
        if (!win->HasCapture() || stack.empty() || stack.back() != win)
            throw Napi::Error::New(a.Env(), "This window has not captured the mouse: check HasCapture() first");
        if (wxMouseCapture::changing) throw Napi::Error::New(a.Env(), "The mouse capture is already changing");
        Filter().Remove(win);
        win->ReleaseMouse();
    });
    Def(exports, "wxWindow_HasCapture", [](Args a) { return Win<wxWindow>(a)->HasCapture(); });
}
