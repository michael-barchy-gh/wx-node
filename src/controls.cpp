#include "common.h"

#include <wx/activityindicator.h>
#include <wx/datectrl.h>
#include <wx/dateevt.h>
#include <wx/spinctrl.h>
#include <wx/srchctrl.h>
#include <wx/statline.h>
#include <wx/tglbtn.h>
#include <wx/timectrl.h>

#include <cmath>

namespace {
#ifdef __WXGTK__
// With wxST_WRAP, the best size is the size once wrapped by the sizer, as on Windows.
// wxGTK always returns the size on one line, so that a parent never gets the right height.
class StaticText : public wxStaticText {
public:
    using wxStaticText::wxStaticText;

    void SetLabel(const wxString& label) override {
        m_wrapped = wxDefaultSize;
        wxStaticText::SetLabel(label);
    }

    bool SetFont(const wxFont& font) override {
        m_wrapped = wxDefaultSize;
        return wxStaticText::SetFont(font);
    }

    wxSize GetMinSizeFromKnownDirection(int direction, int size, int availableOtherDir) override {
        const wxSize wrapped = wxStaticText::GetMinSizeFromKnownDirection(direction, size, availableOtherDir);
        if (wxDefaultSize != wrapped) {
            m_wrapped = wrapped;
            InvalidateBestSize();
        }
        return wrapped;
    }

protected:
    wxSize DoGetBestSize() const override {
        return wxDefaultSize == m_wrapped ? wxStaticText::DoGetBestSize() : m_wrapped;
    }

    bool DoSetLabelMarkup(const wxString& markup) override {
        m_wrapped = wxDefaultSize;
        return wxStaticText::DoSetLabelMarkup(markup);
    }

private:
    wxSize m_wrapped = wxDefaultSize;
};
#else
using StaticText = wxStaticText;
#endif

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
        if (n < 0 || n >= static_cast<int>(Win<T>(a)->GetCount())) throw Napi::RangeError::New(a.Env(), "No such item");
        return n;
    };
    Def(exports, cls + "_Append", [](Args a) {
        auto* ctrl = Win<T>(a);
        return a.Length() > 1 && a[1].IsArray() ? ctrl->Append(StrArrayArg(a, 1)) : ctrl->Append(StrArg(a, 1));
    });
    Def(exports, cls + "_Set", [](Args a) { Win<T>(a)->Set(StrArrayArg(a, 1)); });
    Def(exports, cls + "_Clear", [](Args a) { Win<T>(a)->Clear(); });
    Def(exports, cls + "_Delete", [](Args a) { Win<T>(a)->Delete(item(a)); });
    Def(exports, cls + "_GetCount", [](Args a) { return static_cast<int>(Win<T>(a)->GetCount()); });
    Def(exports, cls + "_GetString", [](Args a) { return Win<T>(a)->GetString(item(a)); });
    Def(exports, cls + "_GetStrings", [](Args a) { return Win<T>(a)->GetStrings(); });
    Def(exports, cls + "_FindString", [](Args a) { return Win<T>(a)->FindString(StrArg(a, 1)); });
    Def(exports, cls + "_GetStringSelection", [](Args a) { return Win<T>(a)->GetStringSelection(); });
    Def(exports, cls + "_SetSelection",
        [](Args a) { Win<T>(a)->SetSelection(wxNOT_FOUND == IntArg(a, 1) ? wxNOT_FOUND : item(a)); });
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
        return wxWindows.Add(new T(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""), PointArg(a, 3), SizeArg(a, 4), IntArg(a, 5, 0)
        ));
    });
}

wxDateTime DateArg(Args a, size_t i) {
    if (!Has(a, i) || !a[i].IsDate() || std::isnan(a[i].As<Napi::Date>().ValueOf()))
        throw Napi::TypeError::New(a.Env(), "Argument " + std::to_string(i + 1) + " must be a valid Date");
    wxLongLong milliseconds;
    milliseconds.Assign(a[i].As<Napi::Date>().ValueOf());
    return wxDateTime(milliseconds);
}

void InitPickers(Napi::Object exports) {
    // (parent, id, date, pos, size, style)
    Def(exports, "wxDatePickerCtrl_new", [](Args a) {
        return wxWindows.Add(new wxDatePickerCtrl(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), Has(a, 2) ? DateArg(a, 2) : wxDefaultDateTime, PointArg(a, 3),
            SizeArg(a, 4), IntArg(a, 5, wxDP_DEFAULT | wxDP_SHOWCENTURY)
        ));
    });
    // Local midnight of the selected day, or null with wxDP_ALLOWNONE
    Def(exports, "wxDatePickerCtrl_GetValue", [](Args a) { return Win<wxDatePickerCtrl>(a)->GetValue(); });
    // (date): null needs wxDP_ALLOWNONE
    Def(exports, "wxDatePickerCtrl_SetValue", [](Args a) {
        auto* picker = Win<wxDatePickerCtrl>(a);
        if (!Has(a, 1) && !picker->HasFlag(wxDP_ALLOWNONE))
            throw Napi::TypeError::New(a.Env(), "An empty date needs the wxDP_ALLOWNONE style");
        picker->SetValue(Has(a, 1) ? DateArg(a, 1) : wxDefaultDateTime);
    });
    // (min, max): null for no limit
    Def(exports, "wxDatePickerCtrl_SetRange", [](Args a) {
        Win<wxDatePickerCtrl>(a)->SetRange(
            Has(a, 1) ? DateArg(a, 1) : wxDefaultDateTime, Has(a, 2) ? DateArg(a, 2) : wxDefaultDateTime
        );
    });

    // (parent, id, date, pos, size, style)
    Def(exports, "wxTimePickerCtrl_new", [](Args a) {
        return wxWindows.Add(new wxTimePickerCtrl(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), Has(a, 2) ? DateArg(a, 2) : wxDefaultDateTime, PointArg(a, 3),
            SizeArg(a, 4), IntArg(a, 5, wxTP_DEFAULT)
        ));
    });
    Def(exports, "wxTimePickerCtrl_GetValue", [](Args a) { return Win<wxTimePickerCtrl>(a)->GetValue(); });
    Def(exports, "wxTimePickerCtrl_SetValue", [](Args a) { Win<wxTimePickerCtrl>(a)->SetValue(DateArg(a, 1)); });
    // (hour, minute, second)
    Def(exports, "wxTimePickerCtrl_SetTime", [](Args a) {
        auto* picker = Win<wxTimePickerCtrl>(a);
        const int hour = IntArg(a, 1), minute = IntArg(a, 2), second = IntArg(a, 3, 0);
        if (0 > hour || 23 < hour || 0 > minute || 59 < minute || 0 > second || 59 < second)
            throw Napi::RangeError::New(a.Env(), "Invalid time");
        picker->SetTime(hour, minute, second);
    });
    // [hour, minute, second]
    Def(exports, "wxTimePickerCtrl_GetTime", [](Args a) {
        int hour = 0, minute = 0, second = 0;
        Win<wxTimePickerCtrl>(a)->GetTime(&hour, &minute, &second);
        return std::vector<int>{hour, minute, second};
    });
}

} // namespace

void InitControls(Napi::Object exports) {
    InitPickers(exports);

    // (markup): a label with tags such as <b>, <i> and <span foreground="red">
    Def(exports, "wxControl_SetLabelMarkup", [](Args a) { return Win<wxControl>(a)->SetLabelMarkup(StrArg(a, 1)); });

    // (parent, id, pos, size, style)
    Def(exports, "wxActivityIndicator_new", [](Args a) {
        return wxWindows.Add(new wxActivityIndicator(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, 0)
        ));
    });
    Def(exports, "wxActivityIndicator_Start", [](Args a) { Win<wxActivityIndicator>(a)->Start(); });
    Def(exports, "wxActivityIndicator_Stop", [](Args a) { Win<wxActivityIndicator>(a)->Stop(); });
    Def(exports, "wxActivityIndicator_IsRunning", [](Args a) { return Win<wxActivityIndicator>(a)->IsRunning(); });

    DefLabelled<wxSearchCtrl>(exports, "wxSearchCtrl");
    DefTextEntry<wxSearchCtrl>(exports, "wxSearchCtrl");
    Def(exports, "wxSearchCtrl_ShowCancelButton",
        [](Args a) { Win<wxSearchCtrl>(a)->ShowCancelButton(BoolArg(a, 1, true)); });
    Def(exports, "wxSearchCtrl_ShowSearchButton",
        [](Args a) { Win<wxSearchCtrl>(a)->ShowSearchButton(BoolArg(a, 1, true)); });

    DefLabelled<wxButton>(exports, "wxButton");
    Def(exports, "wxButton_SetDefault", [](Args a) { Win<wxButton>(a)->SetDefault(); });

    DefLabelled<wxToggleButton>(exports, "wxToggleButton");
    DefBoolValue<wxToggleButton>(exports, "wxToggleButton");

    DefLabelled<StaticText>(exports, "wxStaticText");
    Def(exports, "wxStaticText_Wrap", [](Args a) { Win<wxStaticText>(a)->Wrap(IntArg(a, 1)); });

    DefLabelled<wxStaticBox>(exports, "wxStaticBox");

    Def(exports, "wxStaticLine_new", [](Args a) {
        return wxWindows.Add(new wxStaticLine(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, wxLI_HORIZONTAL)
        ));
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
    // (length): 0 for no limit
    Def(exports, "wxTextCtrl_SetMaxLength", [](Args a) {
        const int length = IntArg(a, 1);
        if (0 > length) throw Napi::RangeError::New(a.Env(), "The length must not be negative");
        Win<wxTextCtrl>(a)->SetMaxLength(length);
    });
    Def(exports, "wxTextCtrl_SelectAll", [](Args a) { Win<wxTextCtrl>(a)->SelectAll(); });
    Def(exports, "wxTextCtrl_GetStringSelection", [](Args a) { return Win<wxTextCtrl>(a)->GetStringSelection(); });

    // (parent, id, pos, size, choices, style)
    Def(exports, "wxChoice_new", [](Args a) {
        return wxWindows.Add(new wxChoice(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), StrArrayArg(a, 4), IntArg(a, 5, 0)
        ));
    });
    DefItems<wxChoice>(exports, "wxChoice");
    Def(exports, "wxChoice_GetSelection", [](Args a) { return Win<wxChoice>(a)->GetSelection(); });

    // (parent, id, pos, size, choices, style)
    Def(exports, "wxListBox_new", [](Args a) {
        return wxWindows.Add(new wxListBox(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), StrArrayArg(a, 4), IntArg(a, 5, 0)
        ));
    });
    DefItems<wxListBox>(exports, "wxListBox");
    Def(exports, "wxListBox_GetSelections", [](Args a) {
        wxArrayInt selections;
        Win<wxListBox>(a)->GetSelections(selections);
        return std::vector<int>(selections.begin(), selections.end());
    });
    Def(exports, "wxListBox_GetSelection", [](Args a) {
        wxArrayInt selections;
        Win<wxListBox>(a)->GetSelections(selections);
        return selections.empty() ? static_cast<int>(wxNOT_FOUND) : selections[0];
    });

    // (parent, id, value, pos, size, choices, style)
    Def(exports, "wxComboBox_new", [](Args a) {
        return wxWindows.Add(new wxComboBox(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""), PointArg(a, 3), SizeArg(a, 4),
            StrArrayArg(a, 5), IntArg(a, 6, 0)
        ));
    });
    DefItems<wxComboBox>(exports, "wxComboBox");
    DefTextEntry<wxComboBox>(exports, "wxComboBox");
    Def(exports, "wxComboBox_GetSelection", [](Args a) { return Win<wxComboBox>(a)->GetSelection(); });

    // (parent, id, label, pos, size, choices, majorDimension, style)
    Def(exports, "wxRadioBox_new", [](Args a) {
        return wxWindows.Add(new wxRadioBox(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""), PointArg(a, 3), SizeArg(a, 4),
            StrArrayArg(a, 5), IntArg(a, 6, 0), IntArg(a, 7, wxRA_SPECIFY_COLS)
        ));
    });
    Def(exports, "wxRadioBox_GetSelection", [](Args a) { return Win<wxRadioBox>(a)->GetSelection(); });
    Def(exports, "wxRadioBox_SetSelection", [](Args a) {
        auto* box = Win<wxRadioBox>(a);
        const int n = IntArg(a, 1);
        if (n < 0 || n >= static_cast<int>(box->GetCount())) throw Napi::RangeError::New(a.Env(), "No such item");
        box->SetSelection(n);
    });
    Def(exports, "wxRadioBox_GetStringSelection", [](Args a) { return Win<wxRadioBox>(a)->GetStringSelection(); });

    // (parent, id, value, minValue, maxValue, pos, size, style)
    Def(exports, "wxSlider_new", [](Args a) {
        return wxWindows.Add(new wxSlider(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), IntArg(a, 2, 0), IntArg(a, 3, 0), IntArg(a, 4, 100),
            PointArg(a, 5), SizeArg(a, 6), IntArg(a, 7, wxSL_HORIZONTAL)
        ));
    });
    DefIntValue<wxSlider>(exports, "wxSlider");
    Def(exports, "wxSlider_SetRange", [](Args a) { Win<wxSlider>(a)->SetRange(IntArg(a, 1), IntArg(a, 2)); });

    // (parent, id, range, pos, size, style)
    Def(exports, "wxGauge_new", [](Args a) {
        return wxWindows.Add(new wxGauge(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), IntArg(a, 2, 100), PointArg(a, 3), SizeArg(a, 4),
            IntArg(a, 5, wxGA_HORIZONTAL)
        ));
    });
    DefIntValue<wxGauge>(exports, "wxGauge");
    Def(exports, "wxGauge_SetRange", [](Args a) { Win<wxGauge>(a)->SetRange(IntArg(a, 1)); });
    Def(exports, "wxGauge_GetRange", [](Args a) { return Win<wxGauge>(a)->GetRange(); });
    Def(exports, "wxGauge_Pulse", [](Args a) { Win<wxGauge>(a)->Pulse(); });

    // (parent, id, value, pos, size, style, min, max, initial)
    Def(exports, "wxSpinCtrl_new", [](Args a) {
        return wxWindows.Add(new wxSpinCtrl(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, ""), PointArg(a, 3), SizeArg(a, 4),
            IntArg(a, 5, wxSP_ARROW_KEYS), IntArg(a, 6, 0), IntArg(a, 7, 100), IntArg(a, 8, 0)
        ));
    });
    DefIntValue<wxSpinCtrl>(exports, "wxSpinCtrl");
    Def(exports, "wxSpinCtrl_SetRange", [](Args a) { Win<wxSpinCtrl>(a)->SetRange(IntArg(a, 1), IntArg(a, 2)); });
}
