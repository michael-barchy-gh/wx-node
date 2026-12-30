#include "common.h"

#include <wx/bookctrl.h>

namespace {
using WindowRef = wxWeakRef<wxWindow>;

std::vector<WindowRef>& g_pending = *new std::vector<WindowRef>;

void DestroyWindowsOf(wxSizer* sizer) {
    std::vector<wxWindow*> windows;
    for (const auto* item : sizer->GetChildren()) {
        if (item->IsWindow()) windows.push_back(item->GetWindow());
        if (item->IsSizer()) DestroyWindowsOf(item->GetSizer());
    }
    for (auto* win : windows) DestroySafely(win);
}
} // namespace

bool DestroySafely(wxWindow* win) {
    if (win->IsBeingDeleted()) return true;
    if (0 == g_callbackDepth || win->IsTopLevel()) return win->Destroy();
    for (const auto& pending : g_pending)
        if (pending.get() == win) return true;
    g_pending.emplace_back(win);
    if (auto* sizer = win->GetContainingSizer()) sizer->Detach(win);
    win->Hide();
    return true;
}

bool DeletePageSafely(wxBookCtrlBase* book, size_t index) {
    if (0 == g_callbackDepth) return book->DeletePage(index);
    auto* page = book->GetPage(index);
    return book->RemovePage(index) && DestroySafely(page);
}

void ClearSafely(wxSizer* sizer, bool deleteWindows) {
    if (deleteWindows && 0 < g_callbackDepth) {
        DestroyWindowsOf(sizer);
        deleteWindows = false;
    }
    sizer->Clear(deleteWindows);
}

void DestroyPendingWindows() {
    if (0 < g_callbackDepth) return;
    while (!g_pending.empty()) {
        for (const auto& pending : std::exchange(g_pending, {}))
            if (pending && !pending->IsBeingDeleted()) pending->Destroy();
    }
}

KeepPendingWindows::KeepPendingWindows() {
    if (0 == g_callbackDepth) return;
    for (auto* object : wxPendingDelete)
        if (auto* win = wxDynamicCast(object, wxWindow)) m_windows.emplace_back(win);
    for (const auto& win : m_windows) wxPendingDelete.DeleteObject(win.get());
}

KeepPendingWindows::~KeepPendingWindows() {
    for (const auto& win : m_windows)
        if (win && !wxPendingDelete.Member(win.get())) wxPendingDelete.Append(win.get());
}
