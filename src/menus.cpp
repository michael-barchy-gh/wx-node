#include "common.h"

wxMenu* MenuArg(Args a, size_t i) {
    wxMenu* menu = nullptr;
    if (i < a.Length() && a[i].IsNumber()) menu = wxMenus.Get(a[i].As<Napi::Number>().Uint32Value());
    if (!menu) ThrowBadObject(a, i, "wxMenu");
    return menu;
}

namespace {
// A menu belongs to whatever it is added to, so it can only be added once
wxMenu* FreeMenuArg(Args a, size_t i) {
    auto* menu = MenuArg(a, i);
    if (menu->IsAttached() || menu->GetParent())
        throw Napi::Error::New(a.Env(), "This wxMenu was already added to a menu or menu bar");
    return menu;
}

wxMenuItem* ItemArg(Args a) {
    auto* item = MenuArg(a)->FindItem(IntArg(a, 1));
    if (!item) throw Napi::RangeError::New(a.Env(), "No such menu item");
    return item;
}

wxMenuItem* CheckableItemArg(Args a) {
    auto* item = ItemArg(a);
    if (!item->IsCheckable()) throw Napi::Error::New(a.Env(), "This menu item cannot be checked");
    return item;
}

} // namespace

void InitMenus(Napi::Object exports) {
    Def(exports, "wxMenu_new", [](Args a) { return wxMenus.Add(new wxMenu(StrArg(a, 0, ""))); });
    // (id, text, help, kind); returns the id of the item, useful with wxID_ANY
    Def(exports, "wxMenu_Append", [](Args a) {
        auto* menu = MenuArg(a);
        const int id = IntArg(a, 1, wxID_ANY);
        const wxString text = StrArg(a, 2, "");
        if (text.empty() && !wxIsStockID(id))
            throw Napi::TypeError::New(a.Env(), "A menu item needs a text, unless its id is a standard one");
        return static_cast<int>(
            menu->Append(id, text, StrArg(a, 3, ""), static_cast<wxItemKind>(IntArg(a, 4, wxITEM_NORMAL)))->GetId()
        );
    });
    Def(exports, "wxMenu_AppendSeparator", [](Args a) { MenuArg(a)->AppendSeparator(); });
    Def(exports, "wxMenu_AppendSubMenu", [](Args a) {
        auto* menu = MenuArg(a);
        auto* sub = FreeMenuArg(a, 1);
        for (auto* m = menu; m; m = m->GetParent())
            if (sub == m) throw Napi::Error::New(a.Env(), "A wxMenu cannot contain itself");
        return static_cast<int>(menu->AppendSubMenu(sub, StrArg(a, 2), StrArg(a, 3, ""))->GetId());
    });
    Def(exports, "wxMenu_Delete", [](Args a) {
        auto* item = ItemArg(a);
        return item->GetMenu()->Destroy(item);
    });
    Def(exports, "wxMenu_Check", [](Args a) { CheckableItemArg(a)->Check(BoolArg(a, 2, true)); });
    Def(exports, "wxMenu_IsChecked", [](Args a) { return CheckableItemArg(a)->IsChecked(); });
    Def(exports, "wxMenu_Enable", [](Args a) { ItemArg(a)->Enable(BoolArg(a, 2, true)); });
    Def(exports, "wxMenu_IsEnabled", [](Args a) { return ItemArg(a)->IsEnabled(); });
    Def(exports, "wxMenu_SetLabel", [](Args a) { ItemArg(a)->SetItemLabel(StrArg(a, 2)); });
    Def(exports, "wxMenu_GetLabel", [](Args a) { return ItemArg(a)->GetItemLabelText(); });

    Def(exports, "wxMenuBar_new", [](Args) { return wxWindows.Add(new wxMenuBar); });
    Def(exports, "wxMenuBar_Append", [](Args a) { return Win<wxMenuBar>(a)->Append(FreeMenuArg(a, 1), StrArg(a, 2)); });
    Def(exports, "wxMenuBar_GetMenuCount", [](Args a) { return static_cast<int>(Win<wxMenuBar>(a)->GetMenuCount()); });

    Def(exports, "wxWindow_PopupMenu",
        [](Args a) { return Win<wxWindow>(a)->PopupMenu(FreeMenuArg(a, 1), PointArg(a, 2)); });
}
