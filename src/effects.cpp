#include "common.h"

#ifdef __WXMSW__
#include <commctrl.h>
#endif

wxShowEffect EffectArg(Args a, size_t i, bool isTopLevel) {
    const int effect = IntArg(a, i);
    if (wxSHOW_EFFECT_NONE > effect || wxSHOW_EFFECT_MAX <= effect)
        throw Napi::RangeError::New(a.Env(), "The effect must be a wxSHOW_EFFECT_ constant");
#ifdef __WXMSW__
    if (wxSHOW_EFFECT_BLEND == effect && !isTopLevel) return wxSHOW_EFFECT_NONE;
#else
    wxUnusedVar(isTopLevel);
#endif
    return static_cast<wxShowEffect>(effect);
}

#ifdef __WXMSW__
namespace {
// Paints what the window uncovers at each step of its animation, which only sends messages to the window
LRESULT CALLBACK PaintParent(HWND window, UINT message, WPARAM w, LPARAM l, UINT_PTR, DWORD_PTR) {
    const LRESULT result = ::DefSubclassProc(window, message, w, l);
    ::UpdateWindow(::GetParent(window));
    return result;
}
} // namespace
#endif

bool AnimateShow(wxWindow* win, bool show, wxShowEffect effect, unsigned timeout) {
    const auto animate = [&] {
        return show ? win->ShowWithEffect(effect, timeout) : win->HideWithEffect(effect, timeout);
    };
#ifdef __WXMSW__
    if (wxSHOW_EFFECT_NONE == effect || win->IsTopLevel() || !win->GetParent()) return animate();
    const wxWeakRef<wxWindow> parent(win->GetParent()), window(win);
    parent->Update();
    if (!window) return false;
    const HWND handle = win->GetHWND();
    if (!show) ::SetWindowSubclass(handle, PaintParent, 1, 0);
    const bool result = animate();
    if (!show) ::RemoveWindowSubclass(handle, PaintParent, 1);
    if (parent) parent->Update();
    return result;
#else
    return animate();
#endif
}
