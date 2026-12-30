#include "common.h"

#include <wx/apptrait.h>
#include <wx/evtloop.h>
#include <wx/init.h>
#include <wx/stopwatch.h>

#ifdef __WXMSW__
#include <wx/msw/private.h>
#endif

#include <cstdio>

bool g_shuttingDown = false;
int g_callbackDepth = 0;

namespace {
constexpr long kPumpBudgetMs = 10;
constexpr long kIdleIntervalMs = 100;

class App : public wxApp {
public:
    bool OnInit() override { return true; }

    // Also called by wxWidgets when the last top level window is destroyed
    void ExitMainLoop() override { m_exitRequested = true; }

    bool IsStarted() const { return nullptr != m_mainLoop; }

    void Start() {
        m_exitRequested = false;
        m_needsIdle = true;
        m_mainLoop = GetTraits()->CreateEventLoop();
        wxEventLoopBase::SetActive(m_mainLoop);
        SetExitOnFrameDelete(true);
    }

    // Also called by the loops of modal dialogs
    bool ProcessIdle() override {
        DestroyPendingWindows();
        const KeepPendingWindows keep;
        return wxApp::ProcessIdle();
    }

    // Returns false once the loop is over
    bool Pump() {
        wxStopWatch elapsed;
        while (!m_exitRequested && m_mainLoop->Pending()) {
            m_needsIdle = true;
            if (!DispatchEvent()) m_exitRequested = true;
            DestroyPendingWindows();
            if (elapsed.Time() >= kPumpBudgetMs) break;
        }
        if (HasPendingEvents()) {
            m_needsIdle = true;
            ProcessPendingEvents();
        }
        DestroyPendingWindows();
        if (m_needsIdle || !wxPendingDelete.empty() || m_sinceIdle.Time() >= kIdleIntervalMs) {
            m_needsIdle = m_mainLoop->ProcessIdle();
            m_sinceIdle.Start();
        }
        if (!m_exitRequested) return true;

        DeletePendingObjects();
        wxEventLoopBase::SetActive(nullptr);
        delete m_mainLoop;
        m_mainLoop = nullptr;
        return false;
    }

private:
    // Returns false if the system ends the loop. GTK always says so outside of gtk_main()
    bool DispatchEvent() {
        [[maybe_unused]] const bool running = m_mainLoop->Dispatch();
#ifdef __WXGTK__
        return true;
#else
        return running;
#endif
    }

    bool m_exitRequested = false;
    bool m_needsIdle = true;
    wxStopWatch m_sinceIdle;
};

App* g_app = nullptr;

#ifdef __WXMSW__
void PrepareWindowsProcess() {
    HMODULE module = nullptr;
    ::GetModuleHandleExW(
        GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,
        reinterpret_cast<LPCWSTR>(&PrepareWindowsProcess), &module
    );
    wxSetInstance(module);

    ACTCTXW ctx = {sizeof(ctx)};
    ctx.dwFlags = ACTCTX_FLAG_HMODULE_VALID | ACTCTX_FLAG_RESOURCE_NAME_VALID;
    ctx.hModule = module;
    ctx.lpResourceName = MAKEINTRESOURCEW(2);
    const HANDLE handle = ::CreateActCtxW(&ctx);
    ULONG_PTR cookie;
    if (INVALID_HANDLE_VALUE != handle) ::ActivateActCtx(handle, &cookie);

    ::SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
}

// Otherwise Windows unloads them with the last object of Direct2D, while their own threads may still run
void KeepDirect2DLoaded() {
    for (const auto* name : {L"d3d10warp.dll", L"d3d11.dll", L"dxgi.dll", L"windowscodecs.dll"}) {
        HMODULE module = nullptr;
        ::GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_PIN, name, &module);
    }
}
#endif

// The default handler shows a blocking dialog box
void OnAssert(const wxString& file, int line, const wxString& func, const wxString& cond, const wxString& msg) {
    std::fprintf(
        stderr, "wxWidgets assertion failed: %s %s (%s:%d, %s)\n", cond.utf8_string().c_str(),
        msg.utf8_string().c_str(), file.utf8_string().c_str(), line, func.utf8_string().c_str()
    );
}

void OnNodeExit(void*) {
    g_shuttingDown = true;
    if (g_callbackDepth > 0) return;
    g_app = nullptr;
    ReleaseDrawing();
#ifdef __WXMSW__
    KeepDirect2DLoaded();
#endif
    wxEntryCleanup();
}

void CreateApp(Args a) {
    if (g_app) throw Napi::Error::New(a.Env(), "There can be only one wxApp");
#ifdef __WXMSW__
    PrepareWindowsProcess();
#endif
    wxSetAssertHandler(OnAssert);
    static char name[] = "wx-node";
    static char* argv[] = {name, nullptr};
    static int argc = 1;
    auto* app = new App;
    wxApp::SetInstance(app);
    if (!wxEntryStart(argc, argv) || !app->CallOnInit())
        throw Napi::Error::New(a.Env(), "Could not initialize wxWidgets (is a display available?)");
    wxInitAllImageHandlers();
    g_app = app;
    napi_add_env_cleanup_hook(a.Env(), OnNodeExit, nullptr);
}

} // namespace

void RequireApp(Napi::Env env) {
    if (!g_app) throw Napi::Error::New(env, "Create a wxApp first");
}

void InitApp(Napi::Object exports) {
    Def(exports, "wxApp_new", CreateApp, false);
    Def(exports, "wxApp_Start", [](Args a) {
        if (g_app->IsStarted()) throw Napi::Error::New(a.Env(), "The main loop is already running");
        g_app->Start();
    });
    Def(exports, "wxApp_Pump", [](Args) { return g_app->IsStarted() && g_app->Pump(); });
    Def(exports, "wxApp_ExitMainLoop", [](Args) { g_app->ExitMainLoop(); });
    Def(exports, "wxApp_SetAppName", [](Args a) { g_app->SetAppName(StrArg(a, 1)); });
    Def(exports, "wxApp_GetAppName", [](Args) { return g_app->GetAppName(); });
    Def(exports, "wxApp_SetTopWindow", [](Args a) { g_app->SetTopWindow(Win<wxWindow>(a, 1)); });
    Def(exports, "wxApp_GetTopWindow", [](Args) { return g_app->GetTopWindow(); });

    Def(exports, "takeDestroyedWindows", [](Args) { return wxWindows.TakeDestroyed(); }, false);
    Def(exports, "takeDestroyedMenus", [](Args) { return wxMenus.TakeDestroyed(); }, false);
}
