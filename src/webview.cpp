#include "common.h"

#include <wx/html/htmlwin.h>
#if wxUSE_WEBVIEW
#include <wx/webview.h>
#endif

void InitWebView(Napi::Object exports) {
    // (parent, id, pos, size, style)
    Def(exports, "wxHtmlWindow_new", [](Args a) {
        return wxWindows.Add(new wxHtmlWindow(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), PointArg(a, 2), SizeArg(a, 3), IntArg(a, 4, wxHW_DEFAULT_STYLE)
        ));
    });
    Def(exports, "wxHtmlWindow_SetPage", [](Args a) { return Win<wxHtmlWindow>(a)->SetPage(StrArg(a, 1)); });
    Def(exports, "wxHtmlWindow_AppendToPage", [](Args a) { return Win<wxHtmlWindow>(a)->AppendToPage(StrArg(a, 1)); });
    Def(exports, "wxHtmlWindow_ToText", [](Args a) { return Win<wxHtmlWindow>(a)->ToText(); });

#if wxUSE_WEBVIEW
    // (parent, id, url, pos, size)
    Def(exports, "wxWebView_new", [](Args a) {
        auto* view = wxWebView::New(
            Win<wxWindow>(a), IntArg(a, 1, wxID_ANY), StrArg(a, 2, wxWebViewDefaultURLStr), PointArg(a, 3),
            SizeArg(a, 4)
        );
        if (!view) throw Napi::Error::New(a.Env(), "No web engine is available");
        return wxWindows.Add(view);
    });
    Def(exports, "wxWebView_LoadURL", [](Args a) { Win<wxWebView>(a)->LoadURL(StrArg(a, 1)); });
    // (html, baseUrl)
    Def(exports, "wxWebView_SetPage", [](Args a) { Win<wxWebView>(a)->SetPage(StrArg(a, 1), StrArg(a, 2, "")); });
    Def(exports, "wxWebView_GetCurrentURL", [](Args a) { return Win<wxWebView>(a)->GetCurrentURL(); });
    Def(exports, "wxWebView_GetCurrentTitle", [](Args a) { return Win<wxWebView>(a)->GetCurrentTitle(); });
    Def(exports, "wxWebView_CanGoBack", [](Args a) { return Win<wxWebView>(a)->CanGoBack(); });
    Def(exports, "wxWebView_CanGoForward", [](Args a) { return Win<wxWebView>(a)->CanGoForward(); });
    Def(exports, "wxWebView_GoBack", [](Args a) { Win<wxWebView>(a)->GoBack(); });
    Def(exports, "wxWebView_GoForward", [](Args a) { Win<wxWebView>(a)->GoForward(); });
    Def(exports, "wxWebView_Reload", [](Args a) { Win<wxWebView>(a)->Reload(); });
    Def(exports, "wxWebView_Stop", [](Args a) { Win<wxWebView>(a)->Stop(); });
    Def(exports, "wxWebView_IsBusy", [](Args a) { return Win<wxWebView>(a)->IsBusy(); });
    // (script, token): the token comes back in the wxEVT_WEBVIEW_SCRIPT_RESULT event
    Def(exports, "wxWebView_RunScriptAsync", [](Args a) {
        auto* view = Win<wxWebView>(a);
        view->RunScriptAsync(StrArg(a, 1), reinterpret_cast<void*>(static_cast<intptr_t>(IntArg(a, 2, 0))));
    });
    Def(exports, "wxWebView_AddScriptMessageHandler",
        [](Args a) { return Win<wxWebView>(a)->AddScriptMessageHandler(StrArg(a, 1)); });
#endif
}
