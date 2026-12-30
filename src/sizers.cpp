#include "common.h"

#include <wx/gbsizer.h>
#include <wx/statbox.h>
#include <wx/wrapsizer.h>

namespace {
struct SizerSlot {
    wxSizer* sizer;
    bool owned;
};

std::vector<SizerSlot>& wxSizers = *new std::vector<SizerSlot>(1);

template <class Base>
class Indexed : public Base {
public:
    template <class... A>
    explicit Indexed(A&&... args) : Base(std::forward<A>(args)...), m_index(wxSizers.size()) {
        wxSizers.push_back({this, false});
    }
    ~Indexed() override { wxSizers[m_index] = {}; }
    uint32_t Index() const { return static_cast<uint32_t>(m_index); }

private:
    size_t m_index;
};

SizerSlot& SlotArg(Args a, size_t i = 0) {
    if (i < a.Length() && a[i].IsNumber()) {
        const uint32_t id = a[i].As<Napi::Number>().Uint32Value();
        if (id < wxSizers.size() && wxSizers[id].sizer) return wxSizers[id];
    }
    ThrowBadObject(a, i, "wxSizer");
}

// Marks a sizer as owned: it would be deleted twice if it had two owners
wxSizer* TakeSizerArg(Args a, size_t i) {
    auto& slot = SlotArg(a, i);
    if (slot.owned) throw Napi::Error::New(a.Env(), "This wxSizer already belongs to a window or another sizer");
    slot.owned = true;
    return slot.sizer;
}

int OrientationArg(Args a) {
    const int orient = IntArg(a, 0);
    if (wxHORIZONTAL != orient && wxVERTICAL != orient)
        throw Napi::TypeError::New(a.Env(), "The orientation must be wxHORIZONTAL or wxVERTICAL");
    return orient;
}

wxGridBagSizer* GridBagArg(Args a) {
    auto* sizer = dynamic_cast<wxGridBagSizer*>(SlotArg(a).sizer);
    if (!sizer) ThrowBadObject(a, 0, "wxGridBagSizer");
    return sizer;
}

wxGBSpan SpanArg(Args a) {
    const auto span = PointArg(a, 3);
    if (wxDefaultPosition == span) return wxDefaultSpan;
    if (1 > span.x || 1 > span.y) throw Napi::RangeError::New(a.Env(), "A span must be at least 1");
    return wxGBSpan(span.x, span.y);
}

wxGBPosition CellArg(Args a) {
    const auto cell = PointArg(a, 2);
    if (0 > cell.x || 0 > cell.y) throw Napi::RangeError::New(a.Env(), "An item needs a [row, col] position");
    const wxGBPosition position(cell.x, cell.y);
    if (GridBagArg(a)->CheckForIntersection(position, SpanArg(a)))
        throw Napi::Error::New(a.Env(), "This cell is already used");
    return position;
}

template <bool fit>
void SetSizer(Args a) {
    auto* win = Win<wxWindow>(a);
    if (!Has(a, 1)) return win->SetSizer(nullptr);
    if (win->GetSizer() != SlotArg(a, 1).sizer) win->SetSizer(TakeSizerArg(a, 1));
    if (fit) win->GetSizer()->SetSizeHints(win);
}

} // namespace

void InitSizers(Napi::Object exports) {
    Def(exports, "wxBoxSizer_new", [](Args a) {
        const int orient = OrientationArg(a);
        return (new Indexed<wxBoxSizer>(orient))->Index();
    });
    Def(exports, "wxStaticBoxSizer_new", [](Args a) {
        const int orient = OrientationArg(a);
        auto* parent = Win<wxWindow>(a, 1);
        const wxString label = StrArg(a, 2, "");
        return (new Indexed<wxStaticBoxSizer>(orient, parent, label))->Index();
    });
    // Parent for the controls inside the box
    Def(exports, "wxStaticBoxSizer_GetStaticBox", [](Args a) -> wxWindow* {
        auto* sizer = dynamic_cast<wxStaticBoxSizer*>(SlotArg(a).sizer);
        if (!sizer) ThrowBadObject(a, 0, "wxStaticBoxSizer");
        return sizer->GetStaticBox();
    });
    // (rows, cols, vgap, hgap)
    Def(exports, "wxGridSizer_new", [](Args a) {
        return (new Indexed<wxGridSizer>(IntArg(a, 0), IntArg(a, 1), IntArg(a, 2, 0), IntArg(a, 3, 0)))->Index();
    });
    Def(exports, "wxFlexGridSizer_new", [](Args a) {
        return (new Indexed<wxFlexGridSizer>(IntArg(a, 0), IntArg(a, 1), IntArg(a, 2, 0), IntArg(a, 3, 0)))->Index();
    });
    Def(exports, "wxFlexGridSizer_AddGrowableCol", [](Args a) {
        auto* sizer = dynamic_cast<wxFlexGridSizer*>(SlotArg(a).sizer);
        if (!sizer) ThrowBadObject(a, 0, "wxFlexGridSizer");
        sizer->AddGrowableCol(IntArg(a, 1), IntArg(a, 2, 0));
    });
    Def(exports, "wxFlexGridSizer_AddGrowableRow", [](Args a) {
        auto* sizer = dynamic_cast<wxFlexGridSizer*>(SlotArg(a).sizer);
        if (!sizer) ThrowBadObject(a, 0, "wxFlexGridSizer");
        sizer->AddGrowableRow(IntArg(a, 1), IntArg(a, 2, 0));
    });

    // (orientation, flags)
    Def(exports, "wxWrapSizer_new", [](Args a) {
        return (new Indexed<wxWrapSizer>(OrientationArg(a), IntArg(a, 1, wxWRAPSIZER_DEFAULT_FLAGS)))->Index();
    });
    // (vgap, hgap)
    Def(exports, "wxGridBagSizer_new",
        [](Args a) { return (new Indexed<wxGridBagSizer>(IntArg(a, 0, 0), IntArg(a, 1, 0)))->Index(); });
    // (window, [row, col], [rowSpan, colSpan], flag, border)
    Def(exports, "wxGridBagSizer_AddWindow", [](Args a) {
        auto* sizer = GridBagArg(a);
        auto* win = Win<wxWindow>(a, 1);
        if (win->GetContainingSizer()) throw Napi::Error::New(a.Env(), "This window is already in a wxSizer");
        const auto pos = CellArg(a);
        const auto span = SpanArg(a);
        const int flag = IntArg(a, 4, 0), border = IntArg(a, 5, 0);
        sizer->Add(win, pos, span, flag, border);
    });
    // (sizer, [row, col], [rowSpan, colSpan], flag, border)
    Def(exports, "wxGridBagSizer_AddSizer", [](Args a) {
        auto* sizer = GridBagArg(a);
        if (sizer == SlotArg(a, 1).sizer) throw Napi::Error::New(a.Env(), "A wxSizer cannot contain itself");
        const auto pos = CellArg(a);
        const auto span = SpanArg(a);
        const int flag = IntArg(a, 4, 0), border = IntArg(a, 5, 0);
        sizer->Add(TakeSizerArg(a, 1), pos, span, flag, border);
    });

    Def(exports, "wxSizer_Detach", [](Args a) { return SlotArg(a).sizer->Detach(Win<wxWindow>(a, 1)); });
    // (deleteWindows): also deletes the sizers inside this one
    Def(exports, "wxSizer_Clear", [](Args a) { ClearSafely(SlotArg(a).sizer, BoolArg(a, 1, false)); });
    Def(exports, "wxSizer_SetMinSize", [](Args a) { SlotArg(a).sizer->SetMinSize(SizeArg(a, 1)); });
    Def(exports, "wxSizer_ShowItems", [](Args a) { SlotArg(a).sizer->ShowItems(BoolArg(a, 1, true)); });

    // (window or sizer, proportion, flag, border)
    Def(exports, "wxSizer_AddWindow", [](Args a) {
        auto* sizer = SlotArg(a).sizer;
        auto* win = Win<wxWindow>(a, 1);
        if (win->GetContainingSizer()) throw Napi::Error::New(a.Env(), "This window is already in a wxSizer");
        sizer->Add(win, IntArg(a, 2, 0), IntArg(a, 3, 0), IntArg(a, 4, 0));
    });
    Def(exports, "wxSizer_AddSizer", [](Args a) {
        auto* sizer = SlotArg(a).sizer;
        if (sizer == SlotArg(a, 1).sizer) throw Napi::Error::New(a.Env(), "A wxSizer cannot contain itself");
        const int proportion = IntArg(a, 2, 0), flag = IntArg(a, 3, 0), border = IntArg(a, 4, 0);
        sizer->Add(TakeSizerArg(a, 1), proportion, flag, border);
    });
    Def(exports, "wxSizer_AddSpacer", [](Args a) { SlotArg(a).sizer->AddSpacer(IntArg(a, 1)); });
    Def(exports, "wxSizer_AddStretchSpacer", [](Args a) { SlotArg(a).sizer->AddStretchSpacer(IntArg(a, 1, 1)); });
    Def(exports, "wxSizer_Layout", [](Args a) { SlotArg(a).sizer->Layout(); });
    Def(exports, "wxSizer_GetMinSize", [](Args a) { return SlotArg(a).sizer->GetMinSize(); });
    Def(exports, "wxSizer_Fit", [](Args a) { return SlotArg(a).sizer->Fit(Win<wxWindow>(a, 1)); });

    Def(exports, "wxWindow_SetSizer", SetSizer<false>);
    Def(exports, "wxWindow_SetSizerAndFit", SetSizer<true>);
}
