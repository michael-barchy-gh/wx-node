#pragma once

#include <wx/wx.h>
#include <wx/tracker.h>
#include <napi.h>

#include <memory>
#include <string>
#include <type_traits>
#include <unordered_map>
#include <vector>

using Args = const Napi::CallbackInfo&;

// ---------------------------------------------------------------------------
// Object arrays
//
// JS never sees a C++ pointer, only the index ("id") of an object in one of
// these arrays. Index 0 is never used, so it can stand for "none". An index is
// never reused: once its object is destroyed the slot stays empty, and using a
// stale id throws in JS instead of crashing.
// ---------------------------------------------------------------------------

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

  T* Get(uint32_t id) const {
    return id < m_slots.size() && m_slots[id] ? m_slots[id]->object : nullptr;
  }

  // 0 if the object is not in the array
  uint32_t Find(T* object) const {
    const auto it = m_ids.find(object);
    return it == m_ids.end() ? 0 : it->second;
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

extern ObjectArray<wxWindow>& wxWindows;
extern ObjectArray<wxMenu>& wxMenus;

// ---------------------------------------------------------------------------
// App state
// ---------------------------------------------------------------------------

// Throws in JS unless a wxApp was created
void RequireApp(Napi::Env env);

// True once Node is shutting down: JS must not be called any more
extern bool g_shuttingDown;
// Number of JS event handlers currently on the stack
extern int g_callbackDepth;

// ---------------------------------------------------------------------------
// JS -> C++ arguments
// ---------------------------------------------------------------------------

inline bool Has(Args a, size_t i) {
  return i < a.Length() && !a[i].IsUndefined() && !a[i].IsNull();
}

int IntArg(Args a, size_t i);
int IntArg(Args a, size_t i, int def);
bool BoolArg(Args a, size_t i, bool def);
wxString StrArg(Args a, size_t i);
wxString StrArg(Args a, size_t i, const wxString& def);
wxArrayString StrArrayArg(Args a, size_t i);
wxColour ColourArg(Args a, size_t i);
wxPoint PointArg(Args a, size_t i);  // [x, y] or {x, y}, wxDefaultPosition if missing
wxSize SizeArg(Args a, size_t i);    // [w, h] or {width, height}, wxDefaultSize if missing

[[noreturn]] void ThrowBadObject(Args a, size_t i, const wxString& expected);

// The window whose id is argument i, checked to really be a T
template <class T>
T* Win(Args a, size_t i = 0) {
  T* win = nullptr;
  if (i < a.Length() && a[i].IsNumber())
    win = wxDynamicCast(wxWindows.Get(a[i].As<Napi::Number>().Uint32Value()), T);
  if (!win) ThrowBadObject(a, i, T::ms_classInfo.GetClassName());
  return win;
}

inline wxWindow* WinOrNull(Args a, size_t i) {
  return Has(a, i) ? Win<wxWindow>(a, i) : nullptr;
}

wxMenu* MenuArg(Args a, size_t i = 0);

// ---------------------------------------------------------------------------
// C++ -> JS results
// ---------------------------------------------------------------------------

inline Napi::Value ToJs(Napi::Env, Napi::Value v) { return v; }
inline Napi::Value ToJs(Napi::Env env, bool v) { return Napi::Boolean::New(env, v); }
inline Napi::Value ToJs(Napi::Env env, int v) { return Napi::Number::New(env, v); }
inline Napi::Value ToJs(Napi::Env env, uint32_t v) { return Napi::Number::New(env, v); }
inline Napi::Value ToJs(Napi::Env env, const wxString& v) {
  return Napi::String::New(env, v.utf8_string());
}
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

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

// Exports f(Args) as a JS function. Functions named wxClass_Method become
// methods of wxClass in index.js, called with the object's id first.
template <class F>
void Def(Napi::Object exports, const std::string& name, F f, bool needsApp = true) {
  exports.Set(name, Napi::Function::New(exports.Env(), [f, needsApp](Args a) -> Napi::Value {
    if (needsApp) RequireApp(a.Env());
    if constexpr (std::is_void_v<decltype(f(a))>) {
      f(a);
      return a.Env().Undefined();
    } else {
      return ToJs(a.Env(), f(a));
    }
  }, name));
}

void InitApp(Napi::Object exports);
void InitEvents(Napi::Object exports);
void InitWindows(Napi::Object exports);
void InitControls(Napi::Object exports);
void InitMenus(Napi::Object exports);
void InitSizers(Napi::Object exports);
void InitDialogs(Napi::Object exports);
