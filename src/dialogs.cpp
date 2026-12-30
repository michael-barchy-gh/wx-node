// Dialogs. ShowModal() runs a nested native loop: like in C++ it blocks the
// caller, and Node's timers and I/O wait until the dialog is closed.
#include "common.h"

#include <wx/dirdlg.h>
#include <wx/filedlg.h>
#include <wx/textdlg.h>

void InitDialogs(Napi::Object exports) {
  // (parent, id, title, pos, size, style)
  Def(exports, "wxDialog_new", [](Args a) {
    return wxWindows.Add(new wxDialog(WinOrNull(a, 0), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""),
                                      PointArg(a, 3), SizeArg(a, 4),
                                      IntArg(a, 5, wxDEFAULT_DIALOG_STYLE)));
  });
  Def(exports, "wxDialog_ShowModal", [](Args a) {
    auto* dialog = Win<wxDialog>(a);
    if (dialog->IsModal()) throw Napi::Error::New(a.Env(), "This dialog is already shown");
    return dialog->ShowModal();
  });
  Def(exports, "wxDialog_EndModal", [](Args a) {
    auto* dialog = Win<wxDialog>(a);
    if (!dialog->IsModal()) throw Napi::Error::New(a.Env(), "This dialog is not shown with ShowModal()");
    dialog->EndModal(IntArg(a, 1));
  });
  Def(exports, "wxDialog_IsModal", [](Args a) { return Win<wxDialog>(a)->IsModal(); });

  // (parent, message, defaultDir, defaultFile, wildcard, style)
  Def(exports, "wxFileDialog_new", [](Args a) {
    return wxWindows.Add(new wxFileDialog(WinOrNull(a, 0), StrArg(a, 1, wxFileSelectorPromptStr),
        StrArg(a, 2, ""), StrArg(a, 3, ""), StrArg(a, 4, wxFileSelectorDefaultWildcardStr),
        IntArg(a, 5, wxFD_DEFAULT_STYLE)));
  });
  Def(exports, "wxFileDialog_GetPath", [](Args a) {
    auto* dialog = Win<wxFileDialog>(a);
    if (dialog->HasFlag(wxFD_MULTIPLE))
      throw Napi::Error::New(a.Env(), "Use GetPaths() with wxFD_MULTIPLE");
    return dialog->GetPath();
  });
  Def(exports, "wxFileDialog_GetPaths", [](Args a) {
    wxArrayString paths;
    Win<wxFileDialog>(a)->GetPaths(paths);
    return paths;
  });

  // (parent, message, defaultPath, style)
  Def(exports, "wxDirDialog_new", [](Args a) {
    return wxWindows.Add(new wxDirDialog(WinOrNull(a, 0), StrArg(a, 1, wxDirSelectorPromptStr),
                                         StrArg(a, 2, ""), IntArg(a, 3, wxDD_DEFAULT_STYLE)));
  });
  Def(exports, "wxDirDialog_GetPath", [](Args a) { return Win<wxDirDialog>(a)->GetPath(); });

  // (parent, message, caption, value)
  Def(exports, "wxTextEntryDialog_new", [](Args a) {
    return wxWindows.Add(new wxTextEntryDialog(WinOrNull(a, 0), StrArg(a, 1),
        StrArg(a, 2, wxGetTextFromUserPromptStr), StrArg(a, 3, "")));
  });
  Def(exports, "wxTextEntryDialog_GetValue", [](Args a) { return Win<wxTextEntryDialog>(a)->GetValue(); });

  // (message, caption, style, parent)
  Def(exports, "wxMessageBox", [](Args a) {
    return wxMessageBox(StrArg(a, 0), StrArg(a, 1, "Message"), IntArg(a, 2, wxOK | wxCENTRE),
                        WinOrNull(a, 3));
  });
}
