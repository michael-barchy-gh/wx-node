#pragma once

#include <wx/wx.h>
#include <wx/tracker.h>
#include <wx/weakref.h>
#include <napi.h>

#include <memory>
#include <string>
#include <type_traits>
#include <unordered_map>
#include <vector>

using Args = const Napi::CallbackInfo&;

// For wxTrackable objects (every wxEvtHandler: windows, menus...). wxWidgets
// often destroys them on its own, e.g. along with their parent, and tells us.
template <class T>
class ObjectArray {
public:
    ObjectArray() : m_slots(1) {}

    uint32_t Add(T* object) {
        const uint32_t id = static_cast<uint32_t>(m_slots.size());
        m_slots.push_back(std::make_unique<Slot>(this, id, object));
        m_ids[object] = id;
        object->AddNode(m_slots.back().get());
        return id;
    }

    T* Get(uint32_t id) const { return id < m_slots.size() && m_slots[id] ? m_slots[id]->object : nullptr; }

    // 0 if the object is not in the array
    uint32_t Find(T* object) const {
        const auto it = m_ids.find(object);
        return m_ids.end() == it ? 0 : it->second;
    }

    uint32_t FindOrAdd(T* object) {
        if (!object) return 0;
        const uint32_t id = Find(object);
        return id ? id : Add(object);
    }

    // Ids of the objects destroyed since the last call
    std::vector<uint32_t> TakeDestroyed() { return std::exchange(m_destroyed, {}); }

private:
    struct Slot : wxTrackerNode {
        Slot(ObjectArray* o, uint32_t i, T* p) : owner(o), id(i), object(p) {}
        void OnObjectDestroy() override {
            owner->m_ids.erase(object);
            owner->m_destroyed.push_back(id);
            object = nullptr;
        }
        ObjectArray* owner;
        uint32_t id;
        T* object;
    };

    std::vector<std::unique_ptr<Slot>> m_slots;
    std::unordered_map<T*, uint32_t> m_ids;
    std::vector<uint32_t> m_destroyed;
};

// For values which wxWidgets copies, such as fonts and bitmaps. JS removes them.
template <class T>
class ValueArray {
public:
    ValueArray() : m_values(1) {}

    uint32_t Add(const T& value) {
        m_values.push_back(std::make_unique<T>(value));
        return static_cast<uint32_t>(m_values.size() - 1);
    }

    const T* Get(Napi::Value id) const {
        const uint32_t index = id.IsNumber() ? id.As<Napi::Number>().Uint32Value() : 0;
        return m_values.size() > index ? m_values[index].get() : nullptr;
    }

    void Remove(Napi::Value id) {
        if (Get(id)) m_values[id.As<Napi::Number>().Uint32Value()].reset();
    }

    void Clear() { m_values.clear(); }

private:
    std::vector<std::unique_ptr<T>> m_values;
};

wxDECLARE_EVENT(wxEVT_SCROLLED, wxScrollWinEvent);

extern ObjectArray<wxWindow>& wxWindows;
extern ObjectArray<wxMenu>& wxMenus;

// Throws in JS unless a wxApp was created
void RequireApp(Napi::Env env);

extern bool g_shuttingDown;
extern int g_callbackDepth;

inline bool Has(Args a, size_t i) { return i < a.Length() && !a[i].IsUndefined() && !a[i].IsNull(); }

int IntArg(Args a, size_t i);
int IntArg(Args a, size_t i, int def);
double DoubleArg(Args a, size_t i);
bool BoolArg(Args a, size_t i, bool def);
wxString StrArg(Args a, size_t i);
wxString StrArg(Args a, size_t i, const wxString& def);
wxArrayString StrArrayArg(Args a, size_t i);
wxColour ColourArg(Args a, size_t i);
wxPoint PointArg(Args a, size_t i);
wxSize SizeArg(Args a, size_t i);

[[noreturn]] void ThrowBadObject(Args a, size_t i, const wxString& expected);

// The window whose id is argument i, checked to really be a T
template <class T>
T* Win(Args a, size_t i = 0) {
    T* win = nullptr;
    if (i < a.Length() && a[i].IsNumber()) win = wxDynamicCast(wxWindows.Get(a[i].As<Napi::Number>().Uint32Value()), T);
    if (!win) ThrowBadObject(a, i, T::ms_classInfo.GetClassName());
    return win;
}

inline wxWindow* WinOrNull(Args a, size_t i) { return Has(a, i) ? Win<wxWindow>(a, i) : nullptr; }

const wxFont& FontArg(Args a, size_t i);
const wxBitmapBundle& BitmapFromJs(Napi::Env env, Napi::Value value);

wxMenu* MenuArg(Args a, size_t i = 0);

inline Napi::Value ToJs(Napi::Env, Napi::Value v) { return v; }
inline Napi::Value ToJs(Napi::Env env, bool v) { return Napi::Boolean::New(env, v); }
inline Napi::Value ToJs(Napi::Env env, int v) { return Napi::Number::New(env, v); }
inline Napi::Value ToJs(Napi::Env env, double v) { return Napi::Number::New(env, v); }
inline Napi::Value ToJs(Napi::Env env, uint32_t v) { return Napi::Number::New(env, v); }
inline Napi::Value ToJs(Napi::Env env, const wxString& v) { return Napi::String::New(env, v.utf8_string()); }
inline Napi::Value ToJs(Napi::Env env, const wxPoint& v) {
    auto o = Napi::Object::New(env);
    o.Set("x", v.x);
    o.Set("y", v.y);
    return o;
}
inline Napi::Value ToJs(Napi::Env env, const wxSize& v) {
    auto o = Napi::Object::New(env);
    o.Set("width", v.GetWidth());
    o.Set("height", v.GetHeight());
    return o;
}
inline Napi::Value ToJs(Napi::Env env, const wxDateTime& v) {
    return v.IsValid() ? Napi::Value(Napi::Date::New(env, v.GetValue().ToDouble())) : env.Null();
}
template <class T>
Napi::Value ToJs(Napi::Env env, const std::vector<T>& v) {
    auto arr = Napi::Array::New(env, v.size());
    for (uint32_t i = 0; i < v.size(); i++) arr.Set(i, ToJs(env, v[i]));
    return arr;
}
inline Napi::Value ToJs(Napi::Env env, const wxArrayString& v) {
    return ToJs(env, std::vector<wxString>(v.begin(), v.end()));
}
// Windows go to JS as their index in wxWindows
inline Napi::Value ToJs(Napi::Env env, wxWindow* v) { return ToJs(env, wxWindows.FindOrAdd(v)); }

// Exports f(Args) as a JS function. Functions named wxClass_Method become
// methods of wxClass in index.js, called with the object's id first.
template <class F>
void Def(Napi::Object exports, const std::string& name, F f, bool needsApp = true) {
    exports.Set(
        name, Napi::Function::New(
                  exports.Env(),
                  [f, needsApp](Args a) -> Napi::Value {
                      if (needsApp) RequireApp(a.Env());
                      if constexpr (std::is_void_v<decltype(f(a))>) {
                          f(a);
                          return a.Env().Undefined();
                      } else {
                          return ToJs(a.Env(), f(a));
                      }
                  },
                  name
              )
    );
}

void InitConstants(Napi::Object exports);
void InitApp(Napi::Object exports);
void InitEvents(Napi::Object exports);
void InitWindows(Napi::Object exports);
void InitCapture(Napi::Object exports);
void InitControls(Napi::Object exports);
void InitMenus(Napi::Object exports);
void InitSizers(Napi::Object exports);
void InitDialogs(Napi::Object exports);
void InitContainers(Napi::Object exports);
void InitImages(Napi::Object exports);
void InitDrawing(Napi::Object exports);

// Releases the brushes and paths which JS still has: they must not outlive the renderer of wxWidgets
void ReleaseDrawing();

class wxBookCtrlBase;

// These delete windows. During an event handler, which may belong to one of them, they only hide the windows:
// the main loop deletes them after the handler, with DestroyPendingWindows()
bool DestroySafely(wxWindow* win);
bool DeletePageSafely(wxBookCtrlBase* book, size_t index);
void ClearSafely(wxSizer* sizer, bool deleteWindows);
void DestroyPendingWindows();

// Keeps the top level windows waiting for their destruction alive, when a handler runs its own loop
class KeepPendingWindows {
public:
    KeepPendingWindows();
    ~KeepPendingWindows();

private:
    std::vector<wxWeakRef<wxWindow>> m_windows;
};

// A wxSHOW_EFFECT_* constant for this window. Windows can only blend top level windows: others get no effect
wxShowEffect EffectArg(Args a, size_t i, bool isTopLevel);

// ShowWithEffect() or HideWithEffect(), painting the parent in time for the animation to be seen
bool AnimateShow(wxWindow* win, bool show, wxShowEffect effect, unsigned timeout);

// Owns what a wxEVT_PAINT handler creates to paint: all of it ends with the handler.
// Without any wxPaintDC, Windows would send the event again for ever, so there is always one.
class PaintScope {
public:
    struct Objects;

    explicit PaintScope(wxEvent& event);
    ~PaintScope();
    PaintScope(const PaintScope&) = delete;
    PaintScope& operator=(const PaintScope&) = delete;

    wxWindow* GetWindow() const { return m_window; }
    Objects& GetObjects() const { return *m_objects; }

private:
    wxEvent& m_event;
    wxWindow* m_window;
    PaintScope* m_outer;
    std::unique_ptr<Objects> m_objects;
};
void InitWebView(Napi::Object exports);
