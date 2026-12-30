// Controls. Constructor arguments follow wxWidgets:
// (parent, id, <label or value>, pos, size, <choices or range>, style)
#include "common.h"

#include <wx/spinctrl.h>
#include <wx/statline.h>
#include <wx/tglbtn.h>

namespace {

// Methods of wxTextEntry
template <class T>
void DefTextEntry(Napi::Object exports, const std::string& cls) {
  Def(exports, cls + "_GetValue", [](Args a) { return Win<T>(a)->GetValue(); });
  Def(exports, cls + "_SetValue", [](Args a) { Win<T>(a)->SetValue(StrArg(a, 1)); });
  // Like SetValue, but without a wxEVT_TEXT event
  Def(exports, cls + "_ChangeValue", [](Args a) { Win<T>(a)->ChangeValue(StrArg(a, 1)); });
  Def(exports, cls + "_SetHint", [](Args a) { return Win<T>(a)->SetHint(StrArg(a, 1)); });
}

// Methods of wxItemContainer
template <class T>
void DefItems(Napi::Object exports, const std::string& cls) {
  static const auto item = [](Args a) {
    const int n = IntArg(a, 1);
    if (n < 0 || n >= static_cast<int>(Win<T>(a)->GetCount()))
      throw Napi::RangeError::New(a.Env(), "No such item");
    return n;
  };
  Def(exports, cls + "_Append", [](Args a) {
    auto* ctrl = Win<T>(a);
    return a.Length() > 1 && a[1].IsArray() ? ctrl->Append(StrArrayArg(a, 1))
                                            : ctrl->Append(StrArg(a, 1));
  });
  Def(exports, cls + "_Set", [](Args a) { Win<T>(a)->Set(StrArrayArg(a, 1)); });
  Def(exports, cls + "_Clear", [](Args a) { Win<T>(a)->Clear(); });
  Def(exports, cls + "_Delete", [](Args a) { Win<T>(a)->Delete(item(a)); });
  Def(exports, cls + "_GetCount", [](Args a) { return static_cast<int>(Win<T>(a)->GetCount()); });
  Def(exports, cls + "_GetString", [](Args a) { return Win<T>(a)->GetString(item(a)); });
  Def(exports, cls + "_GetStrings", [](Args a) { return Win<T>(a)->GetStrings(); });
  Def(exports, cls + "_FindString", [](Args a) { return Win<T>(a)->FindString(StrArg(a, 1)); });
  Def(exports, cls + "_GetStringSelection", [](Args a) { return Win<T>(a)->GetStringSelection(); });
  Def(exports, cls + "_SetSelection", [](Args a) {
    Win<T>(a)->SetSelection(IntArg(a, 1) == wxNOT_FOUND ? wxNOT_FOUND : item(a));
  });
}

template <class T>
void DefIntValue(Napi::Object exports, const std::string& cls) {
  Def(exports, cls + "_GetValue", [](Args a) { return static_cast<int>(Win<T>(a)->GetValue()); });
  Def(exports, cls + "_SetValue", [](Args a) { Win<T>(a)->SetValue(IntArg(a, 1)); });
}

template <class T>
void DefBoolValue(Napi::Object exports, const std::string& cls) {
  Def(exports, cls + "_GetValue", [](Args a) { return static_cast<bool>(Win<T>(a)->GetValue()); });
  Def(exports, cls + "_SetValue", [](Args a) { Win<T>(a)->SetValue(BoolArg(a, 1, false)); });
}

// Controls created with (parent, id, label, pos, size, style)
template <class T>
void DefLabelled(Napi::Object exports, const std::string& cls) {
  Def(exports, cls + "_new", [](Args a) {
    return wxWindows.Add(new T(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""),
                               PointArg(a, 3), SizeArg(a, 4), IntArg(a, 5, 0)));
  });
}

}  // namespace

void InitControls(Napi::Object exports) {
  DefLabelled<wxButton>(exports, "wxButton");
  Def(exports, "wxButton_SetDefault", [](Args a) { Win<wxButton>(a)->SetDefault(); });

  DefLabelled<wxToggleButton>(exports, "wxToggleButton");
  DefBoolValue<wxToggleButton>(exports, "wxToggleButton");

  DefLabelled<wxStaticText>(exports, "wxStaticText");
  Def(exports, "wxStaticText_Wrap", [](Args a) { Win<wxStaticText>(a)->Wrap(IntArg(a, 1)); });

  DefLabelled<wxStaticBox>(exports, "wxStaticBox");

  Def(exports, "wxStaticLine_new", [](Args a) {
    return wxWindows.Add(new wxStaticLine(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2),
                                          SizeArg(a, 3), IntArg(a, 4, wxLI_HORIZONTAL)));
  });

  DefLabelled<wxCheckBox>(exports, "wxCheckBox");
  DefBoolValue<wxCheckBox>(exports, "wxCheckBox");

  DefLabelled<wxRadioButton>(exports, "wxRadioButton");
  DefBoolValue<wxRadioButton>(exports, "wxRadioButton");

  DefLabelled<wxTextCtrl>(exports, "wxTextCtrl");
  DefTextEntry<wxTextCtrl>(exports, "wxTextCtrl");
  Def(exports, "wxTextCtrl_AppendText", [](Args a) { Win<wxTextCtrl>(a)->AppendText(StrArg(a, 1)); });
  Def(exports, "wxTextCtrl_Clear", [](Args a) { Win<wxTextCtrl>(a)->Clear(); });
  Def(exports, "wxTextCtrl_SetEditable", [](Args a) { Win<wxTextCtrl>(a)->SetEditable(BoolArg(a, 1, true)); });
  Def(exports, "wxTextCtrl_SelectAll", [](Args a) { Win<wxTextCtrl>(a)->SelectAll(); });
  Def(exports, "wxTextCtrl_GetStringSelection", [](Args a) { return Win<wxTextCtrl>(a)->GetStringSelection(); });

  // (parent, id, pos, size, choices, style)
  Def(exports, "wxChoice_new", [](Args a) {
    return wxWindows.Add(new wxChoice(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2),
                                      SizeArg(a, 3), StrArrayArg(a, 4), IntArg(a, 5, 0)));
  });
  DefItems<wxChoice>(exports, "wxChoice");
  Def(exports, "wxChoice_GetSelection", [](Args a) { return Win<wxChoice>(a)->GetSelection(); });

  // (parent, id, pos, size, choices, style)
  Def(exports, "wxListBox_new", [](Args a) {
    return wxWindows.Add(new wxListBox(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2),
                                       SizeArg(a, 3), StrArrayArg(a, 4), IntArg(a, 5, 0)));
  });
  DefItems<wxListBox>(exports, "wxListBox");
  Def(exports, "wxListBox_GetSelections", [](Args a) {
    wxArrayInt selections;
    Win<wxListBox>(a)->GetSelections(selections);
    return std::vector<int>(selections.begin(), selections.end());
  });
  Def(exports, "wxListBox_GetSelection", [](Args a) {
    // wxListBox::GetSelection() is not allowed with multiple selection
    wxArrayInt selections;
    Win<wxListBox>(a)->GetSelections(selections);
    return selections.empty() ? static_cast<int>(wxNOT_FOUND) : selections[0];
  });

  // (parent, id, value, pos, size, choices, style)
  Def(exports, "wxComboBox_new", [](Args a) {
    return wxWindows.Add(new wxComboBox(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""),
                                        PointArg(a, 3), SizeArg(a, 4), StrArrayArg(a, 5),
                                        IntArg(a, 6, 0)));
  });
  DefItems<wxComboBox>(exports, "wxComboBox");
  DefTextEntry<wxComboBox>(exports, "wxComboBox");
  Def(exports, "wxComboBox_GetSelection", [](Args a) { return Win<wxComboBox>(a)->GetSelection(); });

  // (parent, id, label, pos, size, choices, majorDimension, style)
  Def(exports, "wxRadioBox_new", [](Args a) {
    return wxWindows.Add(new wxRadioBox(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""),
                                        PointArg(a, 3), SizeArg(a, 4), StrArrayArg(a, 5),
                                        IntArg(a, 6, 0), IntArg(a, 7, wxRA_SPECIFY_COLS)));
  });
  Def(exports, "wxRadioBox_GetSelection", [](Args a) { return Win<wxRadioBox>(a)->GetSelection(); });
  Def(exports, "wxRadioBox_SetSelection", [](Args a) {
    auto* box = Win<wxRadioBox>(a);
    const int n = IntArg(a, 1);
    if (n < 0 || n >= static_cast<int>(box->GetCount()))
      throw Napi::RangeError::New(a.Env(), "No such item");
    box->SetSelection(n);
  });
  Def(exports, "wxRadioBox_GetStringSelection", [](Args a) { return Win<wxRadioBox>(a)->GetStringSelection(); });

  // (parent, id, value, minValue, maxValue, pos, size, style)
  Def(exports, "wxSlider_new", [](Args a) {
    return wxWindows.Add(new wxSlider(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), IntArg(a, 2, 0),
                                      IntArg(a, 3, 0), IntArg(a, 4, 100), PointArg(a, 5),
                                      SizeArg(a, 6), IntArg(a, 7, wxSL_HORIZONTAL)));
  });
  DefIntValue<wxSlider>(exports, "wxSlider");
  Def(exports, "wxSlider_SetRange", [](Args a) { Win<wxSlider>(a)->SetRange(IntArg(a, 1), IntArg(a, 2)); });

  // (parent, id, range, pos, size, style)
  Def(exports, "wxGauge_new", [](Args a) {
    return wxWindows.Add(new wxGauge(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), IntArg(a, 2, 100),
                                     PointArg(a, 3), SizeArg(a, 4), IntArg(a, 5, wxGA_HORIZONTAL)));
  });
  DefIntValue<wxGauge>(exports, "wxGauge");
  Def(exports, "wxGauge_SetRange", [](Args a) { Win<wxGauge>(a)->SetRange(IntArg(a, 1)); });
  Def(exports, "wxGauge_GetRange", [](Args a) { return Win<wxGauge>(a)->GetRange(); });
  Def(exports, "wxGauge_Pulse", [](Args a) { Win<wxGauge>(a)->Pulse(); });

  // (parent, id, value, pos, size, style, min, max, initial)
  Def(exports, "wxSpinCtrl_new", [](Args a) {
    return wxWindows.Add(new wxSpinCtrl(Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""),
                                        PointArg(a, 3), SizeArg(a, 4), IntArg(a, 5, wxSP_ARROW_KEYS),
                                        IntArg(a, 6, 0), IntArg(a, 7, 100), IntArg(a, 8, 0)));
  });
  DefIntValue<wxSpinCtrl>(exports, "wxSpinCtrl");
  Def(exports, "wxSpinCtrl_SetRange", [](Args a) { Win<wxSpinCtrl>(a)->SetRange(IntArg(a, 1), IntArg(a, 2)); });
}
