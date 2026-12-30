#include "common.h"

#include <wx/notebook.h>
#include <wx/simplebook.h>
#include <wx/splitter.h>
#include <wx/toolbar.h>

#ifdef __WXMSW__
#include <wx/msw/private.h>
#endif

#include <algorithm>
#include <cstdlib>

wxDEFINE_EVENT(wxEVT_SCROLLED, wxScrollWinEvent);

namespace {

// Sends wxEVT_SCROLLED once the position has changed: wxEVT_SCROLLWIN_* events come before.
// With recycling, a jump replaces all the children: they are not scrolled, and are painted once.
class ScrolledWindow : public wxScrolledWindow {
public:
    using wxScrolledWindow::wxScrolledWindow;

    // Moving the rows is slow: the mouse wheel then scrolls once for all its waiting events
    void EnableRecycling() {
        if (m_recycling) return;
        m_recycling = true;
        Bind(wxEVT_MOUSEWHEEL, &ScrolledWindow::OnWheel, this);
    }

    void AdjustScrolling(int height, int position) {
        m_adjusting = true;
        SetVirtualSize(1, height);
        Scroll(-1, position);
        m_adjusting = false;
    }

    void ScrollWindow(int dx, int dy, const wxRect* rect) override {
        if (m_adjusting) return;
        const bool isJump = m_recycling && GetClientSize().GetHeight() <= std::abs(dy);
        if (isJump)
            Freeze();
        else
            wxScrolledWindow::ScrollWindow(dx, dy, rect);
        if (!IsBeingDeleted()) {
            const int orientation = 0 == dy ? wxHORIZONTAL : wxVERTICAL;
            wxScrollWinEvent event(wxEVT_SCROLLED, GetScrollPos(orientation), orientation);
            event.SetEventObject(this);
            ProcessWindowEvent(event);
        }
        if (isJump) Thaw();
    }

private:
    void OnWheel(wxMouseEvent& event) {
        if (wxMOUSE_WHEEL_VERTICAL != event.GetWheelAxis() || 0 == event.GetWheelDelta()) {
            event.Skip();
            return;
        }
        const int lines = event.IsPageScroll() ? GetScrollPageSize(wxVERTICAL) : event.GetLinesPerAction();
        m_wheelLines -= static_cast<double>(event.GetWheelRotation()) * lines / event.GetWheelDelta();
        if (m_wheelWaiting) return;
        m_wheelWaiting = true;
        CallAfter([this] {
#ifdef __WXMSW__
            MSG message;
            while (::PeekMessage(&message, nullptr, WM_MOUSEWHEEL, WM_MOUSEWHEEL, PM_REMOVE))
                ::DispatchMessage(&message);
#endif
            m_wheelWaiting = false;
            const int whole = static_cast<int>(m_wheelLines);
            m_wheelLines -= whole;
            if (0 != whole) Scroll(-1, std::max(0, GetViewStart().y + whole));
        });
    }

    double m_wheelLines = 0;
    bool m_wheelWaiting = false;
    bool m_recycling = false;
    bool m_adjusting = false;
};

class Simplebook : public wxSimplebook {
public:
    using wxSimplebook::wxSimplebook;

    void SetAnimation(wxShowEffect show, wxShowEffect hide, unsigned timeout) {
        m_show = show;
        m_hide = hide;
        m_timeout = timeout;
    }

protected:
    void DoShowPage(wxWindow* page, bool show) override {
        AnimateShow(page, show, show ? m_show : m_hide, m_timeout);
        if (show && page->IsShownOnScreen()) page->SetFocus();
    }

private:
    wxShowEffect m_show = wxSHOW_EFFECT_NONE;
    wxShowEffect m_hide = wxSHOW_EFFECT_NONE;
    unsigned m_timeout = 0;
};

int PageArg(Args a) {
    const int page = IntArg(a, 1);
    if (0 > page || static_cast<int>(Win<wxBookCtrlBase>(a)->GetPageCount()) <= page)
        throw Napi::RangeError::New(a.Env(), "No such page");
    return page;
}

wxWindow* PaneArg(Args a, size_t i) {
    auto* pane = Win<wxWindow>(a, i);
    if (Win<wxSplitterWindow>(a) != pane->GetParent())
        throw Napi::Error::New(a.Env(), "The parent of a pane must be the wxSplitterWindow");
    return pane;
}

template <bool vertical>
bool Split(Args a) {
    auto* splitter = Win<wxSplitterWindow>(a);
    auto* first = PaneArg(a, 1);
    auto* second = PaneArg(a, 2);
    const int position = IntArg(a, 3, 0);
    if (first == second) throw Napi::Error::New(a.Env(), "The two panes must be different");
    if (splitter->IsSplit()) throw Napi::Error::New(a.Env(), "This wxSplitterWindow is already split");
    return vertical ? splitter->SplitVertically(first, second, position)
                    : splitter->SplitHorizontally(first, second, position);
}

int ToolArg(Args a) {
    const int id = IntArg(a, 1);
    if (!Win<wxToolBar>(a)->FindById(id)) throw Napi::RangeError::New(a.Env(), "No such tool");
    return id;
}

Simplebook* SimplebookArg(Args a) {
    auto* book = dynamic_cast<Simplebook*>(Win<wxWindow>(a));
    if (!book) ThrowBadObject(a, 0, "wxSimplebook");
    return book;
}

void InitBooks(Napi::Object exports) {
    // (parent, id, pos, size, style)
    Def(exports, "wxNotebook_new", [](Args a) {
        return wxWindows.Add(
            new wxNotebook(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, 0))
        );
    });
    // (parent, id, pos, size, style)
    Def(exports, "wxSimplebook_new", [](Args a) {
        return wxWindows.Add(
            new Simplebook(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, 0))
        );
    });
    // (showEffect, hideEffect, timeout)
    Def(exports, "wxSimplebook_SetEffects", [](Args a) {
        auto* book = SimplebookArg(a);
        const auto show = EffectArg(a, 1, false);
        book->SetAnimation(show, Has(a, 2) ? EffectArg(a, 2, false) : show, IntArg(a, 3, 0));
    });

    // (page, text, select, imageIndex)
    Def(exports, "wxBookCtrlBase_AddPage", [](Args a) {
        auto* book = Win<wxBookCtrlBase>(a);
        auto* page = Win<wxWindow>(a, 1);
        if (book != page->GetParent()) throw Napi::Error::New(a.Env(), "The parent of a page must be the book");
        if (wxNOT_FOUND != book->FindPage(page)) throw Napi::Error::New(a.Env(), "This page was already added");
        return book->AddPage(page, StrArg(a, 2, ""), BoolArg(a, 3, false), IntArg(a, 4, wxBookCtrlBase::NO_IMAGE));
    });
    Def(exports, "wxBookCtrlBase_DeletePage",
        [](Args a) { return DeletePageSafely(Win<wxBookCtrlBase>(a), PageArg(a)); });
    Def(exports, "wxBookCtrlBase_GetPage", [](Args a) { return Win<wxBookCtrlBase>(a)->GetPage(PageArg(a)); });
    Def(exports, "wxBookCtrlBase_GetPageCount",
        [](Args a) { return static_cast<int>(Win<wxBookCtrlBase>(a)->GetPageCount()); });
    Def(exports, "wxBookCtrlBase_GetPageText", [](Args a) { return Win<wxBookCtrlBase>(a)->GetPageText(PageArg(a)); });
    Def(exports, "wxBookCtrlBase_SetPageText",
        [](Args a) { return Win<wxBookCtrlBase>(a)->SetPageText(PageArg(a), StrArg(a, 2)); });
    Def(exports, "wxBookCtrlBase_GetSelection", [](Args a) { return Win<wxBookCtrlBase>(a)->GetSelection(); });
    Def(exports, "wxBookCtrlBase_SetSelection",
        [](Args a) { return Win<wxBookCtrlBase>(a)->SetSelection(PageArg(a)); });
    // Like SetSelection, but without events
    Def(exports, "wxBookCtrlBase_ChangeSelection",
        [](Args a) { return Win<wxBookCtrlBase>(a)->ChangeSelection(PageArg(a)); });
    // (array of wxBitmap)
    Def(exports, "wxBookCtrlBase_SetImages", [](Args a) {
        auto* book = Win<wxBookCtrlBase>(a);
        if (2 > a.Length() || !a[1].IsArray()) throw Napi::TypeError::New(a.Env(), "Argument 2 must be an array");
        const auto ids = a[1].As<Napi::Array>();
        wxBookCtrlBase::Images images;
        for (uint32_t i = 0; ids.Length() > i; i++) images.push_back(BitmapFromJs(a.Env(), ids[i]));
        book->SetImages(images);
    });
    // (page, imageIndex)
    Def(exports, "wxBookCtrlBase_SetPageImage", [](Args a) {
        auto* book = Win<wxBookCtrlBase>(a);
        const int page = PageArg(a);
        const int image = IntArg(a, 2);
        if (wxBookCtrlBase::NO_IMAGE != image && (0 > image || book->GetImageCount() <= image))
            throw Napi::RangeError::New(a.Env(), "No such image: call SetImages() first");
        return book->SetPageImage(page, image);
    });
}

void InitScrolled(Napi::Object exports) {
    // (parent, id, pos, size, style)
    Def(exports, "wxScrolledWindow_new", [](Args a) {
        return wxWindows.Add(new ScrolledWindow(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, wxHSCROLL | wxVSCROLL)
        ));
    });
    // (x, y): pixels per scroll step, 0 to disable a direction
    Def(exports, "wxScrolledWindow_SetScrollRate",
        [](Args a) { Win<wxScrolledWindow>(a)->SetScrollRate(IntArg(a, 1), IntArg(a, 2)); });
    Def(exports, "wxScrolledWindow_SetVirtualSize",
        [](Args a) { Win<wxScrolledWindow>(a)->SetVirtualSize(SizeArg(a, 1)); });
    Def(exports, "wxScrolledWindow_GetVirtualSize", [](Args a) { return Win<wxScrolledWindow>(a)->GetVirtualSize(); });
    Def(exports, "wxScrolledWindow_FitInside", [](Args a) { Win<wxScrolledWindow>(a)->FitInside(); });
    // The wxEVT_SCROLLED handler then has to replace the children after a jump
    Def(exports, "wxScrolledWindow_EnableRecycling", [](Args a) {
        auto* window = dynamic_cast<ScrolledWindow*>(Win<wxScrolledWindow>(a));
        if (!window) ThrowBadObject(a, 0, "wxScrolledWindow");
        window->EnableRecycling();
    });
    // (height, position): changes the virtual height and the scroll position, without moving the children nor events
    Def(exports, "wxScrolledWindow_AdjustScrolling", [](Args a) {
        auto* window = dynamic_cast<ScrolledWindow*>(Win<wxScrolledWindow>(a));
        if (!window) ThrowBadObject(a, 0, "wxScrolledWindow");
        window->AdjustScrolling(IntArg(a, 1), IntArg(a, 2));
    });
    // (position): in scroll steps
    Def(exports, "wxScrolledWindow_Scroll", [](Args a) { Win<wxScrolledWindow>(a)->Scroll(PointArg(a, 1)); });
    Def(exports, "wxScrolledWindow_GetViewStart", [](Args a) { return Win<wxScrolledWindow>(a)->GetViewStart(); });
    // (horizontal, vertical): wxSHOW_SB_NEVER, wxSHOW_SB_DEFAULT or wxSHOW_SB_ALWAYS
    Def(exports, "wxScrolledWindow_ShowScrollbars", [](Args a) {
        Win<wxScrolledWindow>(a)->ShowScrollbars(
            static_cast<wxScrollbarVisibility>(IntArg(a, 1)), static_cast<wxScrollbarVisibility>(IntArg(a, 2))
        );
    });
}

void InitSplitter(Napi::Object exports) {
    // (parent, id, pos, size, style)
    Def(exports, "wxSplitterWindow_new", [](Args a) {
        return wxWindows.Add(new wxSplitterWindow(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, wxSP_3D)
        ));
    });
    // (left, right, sashPosition)
    Def(exports, "wxSplitterWindow_SplitVertically", Split<true>);
    // (top, bottom, sashPosition)
    Def(exports, "wxSplitterWindow_SplitHorizontally", Split<false>);
    // (paneToHide)
    Def(exports, "wxSplitterWindow_Unsplit",
        [](Args a) { return Win<wxSplitterWindow>(a)->Unsplit(Has(a, 1) ? PaneArg(a, 1) : nullptr); });
    Def(exports, "wxSplitterWindow_IsSplit", [](Args a) { return Win<wxSplitterWindow>(a)->IsSplit(); });
    Def(exports, "wxSplitterWindow_SetSashPosition",
        [](Args a) { Win<wxSplitterWindow>(a)->SetSashPosition(IntArg(a, 1)); });
    Def(exports, "wxSplitterWindow_GetSashPosition",
        [](Args a) { return Win<wxSplitterWindow>(a)->GetSashPosition(); });
    Def(exports, "wxSplitterWindow_SetMinimumPaneSize",
        [](Args a) { Win<wxSplitterWindow>(a)->SetMinimumPaneSize(IntArg(a, 1)); });
    // (gravity): share of the extra space given to the first pane, from 0 to 1
    Def(exports, "wxSplitterWindow_SetSashGravity", [](Args a) {
        const double gravity = DoubleArg(a, 1);
        if (0 > gravity || 1 < gravity) throw Napi::RangeError::New(a.Env(), "The gravity must be between 0 and 1");
        Win<wxSplitterWindow>(a)->SetSashGravity(gravity);
    });
}

void InitToolBar(Napi::Object exports) {
    // (parent, id, pos, size, style)
    Def(exports, "wxToolBar_new", [](Args a) {
        return wxWindows.Add(new wxToolBar(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, wxTB_HORIZONTAL)
        ));
    });
    // (style, id)
    Def(exports, "wxFrame_CreateToolBar", [](Args a) -> wxWindow* {
        auto* frame = Win<wxFrame>(a);
        if (frame->GetToolBar()) throw Napi::Error::New(a.Env(), "This wxFrame already has a tool bar");
        return frame->CreateToolBar(IntArg(a, 1, wxTB_DEFAULT_STYLE), IntArg(a, 2, wxID_ANY));
    });
    Def(exports, "wxFrame_GetToolBar", [](Args a) -> wxWindow* { return Win<wxFrame>(a)->GetToolBar(); });

    // (id, label, bitmap, shortHelp, kind); returns the id of the tool
    Def(exports, "wxToolBar_AddTool", [](Args a) {
        auto* bar = Win<wxToolBar>(a);
        const auto bitmap = Has(a, 3) ? BitmapFromJs(a.Env(), a[3]) : wxBitmapBundle();
        if (!bitmap.IsOk() && !bar->HasFlag(wxTB_NOICONS))
            throw Napi::TypeError::New(a.Env(), "A tool needs a wxBitmap, unless the style has wxTB_NOICONS");
        const auto kind = static_cast<wxItemKind>(IntArg(a, 5, wxITEM_NORMAL));
        auto* tool = bar->AddTool(IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""), bitmap, StrArg(a, 4, ""), kind);
        return static_cast<int>(tool->GetId());
    });
    Def(exports, "wxToolBar_AddControl", [](Args a) {
        auto* bar = Win<wxToolBar>(a);
        auto* control = Win<wxControl>(a, 1);
        if (bar != control->GetParent())
            throw Napi::Error::New(a.Env(), "The parent of the control must be the wxToolBar");
        bar->AddControl(control, StrArg(a, 2, ""));
    });
    Def(exports, "wxToolBar_AddSeparator", [](Args a) { Win<wxToolBar>(a)->AddSeparator(); });
    Def(exports, "wxToolBar_AddStretchableSpace", [](Args a) { Win<wxToolBar>(a)->AddStretchableSpace(); });
    Def(exports, "wxToolBar_Realize", [](Args a) { return Win<wxToolBar>(a)->Realize(); });
    Def(exports, "wxToolBar_DeleteTool", [](Args a) { return Win<wxToolBar>(a)->DeleteTool(ToolArg(a)); });
    Def(exports, "wxToolBar_EnableTool",
        [](Args a) { Win<wxToolBar>(a)->EnableTool(ToolArg(a), BoolArg(a, 2, true)); });
    Def(exports, "wxToolBar_GetToolEnabled", [](Args a) { return Win<wxToolBar>(a)->GetToolEnabled(ToolArg(a)); });
    Def(exports, "wxToolBar_ToggleTool",
        [](Args a) { Win<wxToolBar>(a)->ToggleTool(ToolArg(a), BoolArg(a, 2, true)); });
    Def(exports, "wxToolBar_GetToolState", [](Args a) { return Win<wxToolBar>(a)->GetToolState(ToolArg(a)); });
}

} // namespace

void InitContainers(Napi::Object exports) {
    InitBooks(exports);
    InitScrolled(exports);
    InitSplitter(exports);
    InitToolBar(exports);
}
