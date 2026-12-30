// Binding JS functions to wxWidgets events.
#include "common.h"

#include <wx/notebook.h>
#include <wx/spinctrl.h>
#include <wx/tglbtn.h>

namespace {

// Handlers get a plain object describing the event, never the wxEvent itself,
// which only lives as long as the call.
Napi::Object EventToJs(Napi::Env env, wxEvent& event) {
  auto o = Napi::Object::New(env);
  o.Set("type", static_cast<int>(event.GetEventType()));
  o.Set("id", event.GetId());
  o.Set("skipped", false);
  o.Set("vetoed", false);

  uint32_t window = 0;
  if (auto* win = wxDynamicCast(event.GetEventObject(), wxWindow))
    window = win->IsBeingDeleted() ? wxWindows.Find(win) : wxWindows.FindOrAdd(win);
  o.Set("window", window);

  if (auto* e = wxDynamicCast(&event, wxCommandEvent)) {
    o.Set("int", e->GetInt());
    o.Set("string", ToJs(env, e->GetString()));
  }
  if (auto* e = wxDynamicCast(&event, wxBookCtrlEvent)) {
    o.Set("selection", e->GetSelection());
    o.Set("oldSelection", e->GetOldSelection());
  } else if (auto* e = wxDynamicCast(&event, wxSpinDoubleEvent)) {
    o.Set("value", e->GetValue());
  } else if (auto* e = wxDynamicCast(&event, wxCloseEvent)) {
    o.Set("canVeto", e->CanVeto());
  } else if (auto* e = wxDynamicCast(&event, wxSizeEvent)) {
    o.Set("size", ToJs(env, e->GetSize()));
  } else if (auto* e = wxDynamicCast(&event, wxMoveEvent)) {
    o.Set("position", ToJs(env, e->GetPosition()));
  } else if (auto* e = wxDynamicCast(&event, wxActivateEvent)) {
    o.Set("active", e->GetActive());
  } else if (auto* e = wxDynamicCast(&event, wxShowEvent)) {
    o.Set("shown", e->IsShown());
  } else if (auto* e = wxDynamicCast(&event, wxContextMenuEvent)) {
    o.Set("position", ToJs(env, e->GetPosition()));
  } else if (auto* e = wxDynamicCast(&event, wxKeyEvent)) {
    o.Set("keyCode", e->GetKeyCode());
    o.Set("unicodeKey", static_cast<int>(e->GetUnicodeKey()));
    o.Set("position", ToJs(env, e->GetPosition()));
  } else if (auto* e = wxDynamicCast(&event, wxMouseEvent)) {
    o.Set("position", ToJs(env, e->GetPosition()));
    o.Set("button", e->GetButton());
    o.Set("wheelRotation", e->GetWheelRotation());
  }
  // wxKeyEvent and wxMouseEvent share this non-wxObject base
  if (auto* e = dynamic_cast<wxKeyboardState*>(&event)) {
    o.Set("controlDown", e->ControlDown());
    o.Set("shiftDown", e->ShiftDown());
    o.Set("altDown", e->AltDown());
  }
  return o;
}

void CallHandler(Napi::FunctionReference& handler, wxEvent& event) {
  if (g_shuttingDown) {
    event.Skip();
    return;
  }
  const Napi::Env env = handler.Env();
  const Napi::HandleScope scope(env);
  g_callbackDepth++;
  // No exception may cross wxWidgets or the native toolkit. An error in a
  // handler is reported like any other uncaught exception in Node.
  try {
    const auto data = EventToJs(env, event);
    handler.Call({data});
    if (data.Get("skipped").ToBoolean()) event.Skip();
    if (data.Get("vetoed").ToBoolean()) {
      if (auto* close = wxDynamicCast(&event, wxCloseEvent)) {
        if (close->CanVeto()) close->Veto();
      } else if (auto* notify = wxDynamicCast(&event, wxNotifyEvent)) {
        notify->Veto();
      }
    }
  } catch (const Napi::Error& error) {
    napi_fatal_exception(env, error.Value());
  }
  g_callbackDepth--;
}

}  // namespace

void InitEvents(Napi::Object exports) {
#define E(name) exports.Set(#name, static_cast<int>(name))
  E(wxEVT_BUTTON); E(wxEVT_CHECKBOX); E(wxEVT_CHOICE); E(wxEVT_COMBOBOX); E(wxEVT_LISTBOX);
  E(wxEVT_LISTBOX_DCLICK); E(wxEVT_MENU); E(wxEVT_RADIOBOX); E(wxEVT_RADIOBUTTON);
  E(wxEVT_SLIDER); E(wxEVT_SPINCTRL); E(wxEVT_TEXT); E(wxEVT_TEXT_ENTER);
  E(wxEVT_TOGGLEBUTTON); E(wxEVT_NOTEBOOK_PAGE_CHANGED); E(wxEVT_NOTEBOOK_PAGE_CHANGING);
  E(wxEVT_CLOSE_WINDOW); E(wxEVT_DESTROY); E(wxEVT_SIZE); E(wxEVT_MOVE); E(wxEVT_SHOW);
  E(wxEVT_ACTIVATE); E(wxEVT_ICONIZE); E(wxEVT_MAXIMIZE); E(wxEVT_CONTEXT_MENU);
  E(wxEVT_SET_FOCUS); E(wxEVT_KILL_FOCUS); E(wxEVT_CHAR); E(wxEVT_CHAR_HOOK);
  E(wxEVT_KEY_DOWN); E(wxEVT_KEY_UP); E(wxEVT_LEFT_DOWN); E(wxEVT_LEFT_UP);
  E(wxEVT_LEFT_DCLICK); E(wxEVT_RIGHT_DOWN); E(wxEVT_RIGHT_UP); E(wxEVT_MIDDLE_DOWN);
  E(wxEVT_MIDDLE_UP); E(wxEVT_MOTION); E(wxEVT_MOUSEWHEEL); E(wxEVT_ENTER_WINDOW);
  E(wxEVT_LEAVE_WINDOW); E(wxEVT_IDLE);
#undef E

  Def(exports, "wxNewEventType", [](Args) { return static_cast<int>(wxNewEventType()); }, false);

  // (window, type, handler, id, lastId)
  Def(exports, "wxWindow_Bind", [](Args a) {
    auto* win = Win<wxWindow>(a);
    const wxEventTypeTag<wxEvent> type(IntArg(a, 1));
    if (a.Length() < 3 || !a[2].IsFunction())
      throw Napi::TypeError::New(a.Env(), "The event handler must be a function");
    // Released along with the window
    auto handler = std::make_shared<Napi::FunctionReference>(
        Napi::Persistent(a[2].As<Napi::Function>()));
    win->Bind(type, [handler](wxEvent& event) {
      const auto keepAlive = handler;  // the window may be deleted by its own handler
      CallHandler(*keepAlive, event);
    }, IntArg(a, 3, wxID_ANY), IntArg(a, 4, wxID_ANY));
  });

  // Queues a command event: (window, type, id, string, int)
  Def(exports, "wxPostEvent", [](Args a) {
    auto* win = Win<wxWindow>(a);
    auto* event = new wxCommandEvent(IntArg(a, 1), IntArg(a, 2, win->GetId()));
    event->SetEventObject(win);
    event->SetString(StrArg(a, 3, wxString()));
    event->SetInt(IntArg(a, 4, 0));
    win->GetEventHandler()->QueueEvent(event);
  });
}
