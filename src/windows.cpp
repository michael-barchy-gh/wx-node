// wxWindow, top level windows and containers.
#include "common.h"

#include <wx/notebook.h>

void InitWindows(Napi::Object exports) {
  Def(exports, "wxWindow_new", [](Args a) {
    return wxWindows.Add(new wxWindow(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2),
                                      SizeArg(a, 3), IntArg(a, 4, 0)));
  });
  Def(exports, "wxWindow_IsAlive", [](Args a) {
    return wxWindows.Get(static_cast<uint32_t>(IntArg(a, 0))) != nullptr;
  });
  Def(exports, "wxWindow_GetClassName", [](Args a) {
    return wxString(Win<wxWindow>(a)->GetClassInfo()->GetClassName());
  });
  Def(exports, "wxWindow_GetId", [](Args a) { return static_cast<int>(Win<wxWindow>(a)->GetId()); });
  Def(exports, "wxWindow_GetParent", [](Args a) { return Win<wxWindow>(a)->GetParent(); });
  Def(exports, "wxWindow_GetChildren", [](Args a) {
    const auto& children = Win<wxWindow>(a)->GetChildren();
    return std::vector<wxWindow*>(children.begin(), children.end());
  });
  Def(exports, "wxWindow_FindWindow", [](Args a) {
    return Win<wxWindow>(a)->FindWindow(static_cast<long>(IntArg(a, 1)));
  });

  Def(exports, "wxWindow_Show", [](Args a) { return Win<wxWindow>(a)->Show(BoolArg(a, 1, true)); });
  Def(exports, "wxWindow_Hide", [](Args a) { return Win<wxWindow>(a)->Hide(); });
  Def(exports, "wxWindow_IsShown", [](Args a) { return Win<wxWindow>(a)->IsShown(); });
  Def(exports, "wxWindow_Enable", [](Args a) { return Win<wxWindow>(a)->Enable(BoolArg(a, 1, true)); });
  Def(exports, "wxWindow_Disable", [](Args a) { return Win<wxWindow>(a)->Disable(); });
  Def(exports, "wxWindow_IsEnabled", [](Args a) { return Win<wxWindow>(a)->IsEnabled(); });
  Def(exports, "wxWindow_Close", [](Args a) { return Win<wxWindow>(a)->Close(BoolArg(a, 1, false)); });
  Def(exports, "wxWindow_Destroy", [](Args a) { return Win<wxWindow>(a)->Destroy(); });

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
  Def(exports, "wxWindow_SetMinSize", [](Args a) { Win<wxWindow>(a)->SetMinSize(SizeArg(a, 1)); });
  Def(exports, "wxWindow_SetMaxSize", [](Args a) { Win<wxWindow>(a)->SetMaxSize(SizeArg(a, 1)); });
  Def(exports, "wxWindow_SetPosition", [](Args a) { Win<wxWindow>(a)->Move(PointArg(a, 1)); });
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
  Def(exports, "wxWindow_SetBackgroundColour", [](Args a) {
    return Win<wxWindow>(a)->SetBackgroundColour(ColourArg(a, 1));
  });
  Def(exports, "wxWindow_SetForegroundColour", [](Args a) {
    return Win<wxWindow>(a)->SetForegroundColour(ColourArg(a, 1));
  });

  Def(exports, "wxTopLevelWindow_SetTitle", [](Args a) { Win<wxTopLevelWindow>(a)->SetTitle(StrArg(a, 1)); });
  Def(exports, "wxTopLevelWindow_GetTitle", [](Args a) { return Win<wxTopLevelWindow>(a)->GetTitle(); });
  Def(exports, "wxTopLevelWindow_Maximize", [](Args a) { Win<wxTopLevelWindow>(a)->Maximize(BoolArg(a, 1, true)); });
  Def(exports, "wxTopLevelWindow_IsMaximized", [](Args a) { return Win<wxTopLevelWindow>(a)->IsMaximized(); });
  Def(exports, "wxTopLevelWindow_Iconize", [](Args a) { Win<wxTopLevelWindow>(a)->Iconize(BoolArg(a, 1, true)); });
  Def(exports, "wxTopLevelWindow_IsIconized", [](Args a) { return Win<wxTopLevelWindow>(a)->IsIconized(); });
  Def(exports, "wxTopLevelWindow_ShowFullScreen", [](Args a) {
    return Win<wxTopLevelWindow>(a)->ShowFullScreen(BoolArg(a, 1, true));
  });
  Def(exports, "wxTopLevelWindow_IsActive", [](Args a) { return Win<wxTopLevelWindow>(a)->IsActive(); });

  // (parent, id, title, pos, size, style)
  Def(exports, "wxFrame_new", [](Args a) {
    return wxWindows.Add(new wxFrame(WinOrNull(a, 0), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""),
                                     PointArg(a, 3), SizeArg(a, 4),
                                     IntArg(a, 5, wxDEFAULT_FRAME_STYLE)));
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
  Def(exports, "wxStatusBar_SetStatusText", [](Args a) {
    Win<wxStatusBar>(a)->SetStatusText(StrArg(a, 1), IntArg(a, 2, 0));
  });
  Def(exports, "wxStatusBar_GetStatusText", [](Args a) {
    return Win<wxStatusBar>(a)->GetStatusText(IntArg(a, 1, 0));
  });

  Def(exports, "wxPanel_new", [](Args a) {
    return wxWindows.Add(new wxPanel(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2),
                                     SizeArg(a, 3), IntArg(a, 4, wxTAB_TRAVERSAL)));
  });

  Def(exports, "wxNotebook_new", [](Args a) {
    return wxWindows.Add(new wxNotebook(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2),
                                        SizeArg(a, 3), IntArg(a, 4, 0)));
  });
  Def(exports, "wxNotebook_AddPage", [](Args a) {
    auto* book = Win<wxNotebook>(a);
    auto* page = Win<wxWindow>(a, 1);
    if (page->GetParent() != book)
      throw Napi::Error::New(a.Env(), "The parent of a page must be the wxNotebook");
    return book->AddPage(page, StrArg(a, 2), BoolArg(a, 3, false));
  });
  Def(exports, "wxNotebook_DeletePage", [](Args a) {
    auto* book = Win<wxNotebook>(a);
    const int page = IntArg(a, 1);
    return page >= 0 && page < static_cast<int>(book->GetPageCount()) && book->DeletePage(page);
  });
  Def(exports, "wxNotebook_GetPageCount", [](Args a) {
    return static_cast<int>(Win<wxNotebook>(a)->GetPageCount());
  });
  Def(exports, "wxNotebook_GetSelection", [](Args a) { return Win<wxNotebook>(a)->GetSelection(); });
  Def(exports, "wxNotebook_SetSelection", [](Args a) {
    auto* book = Win<wxNotebook>(a);
    const int page = IntArg(a, 1);
    if (page < 0 || page >= static_cast<int>(book->GetPageCount()))
      throw Napi::RangeError::New(a.Env(), "No such page");
    return book->SetSelection(page);
  });
}
