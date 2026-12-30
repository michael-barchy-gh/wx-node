# wx-node

Node bindings (node module) for wxWidgets 3.4 stable (multi-platform: Windows, macOS, Linux)

Implements build and prebuild binaries

C++ node library, use main file for main UI loop, return index in array of C++ objects instead of wxWidgets objects

Does not replicate the exact wxWidgets API but stick to it closely

e.g. wxWindow creates an entry in C++ "wxWindows" array and returns an "id" to JS (not the wxWindow object)

Add a helper index.js functions to be able to use a object oriented syntax e.g. new wxWindow

Next goal (in another project) is to create a @nativescript/core remplacement to build a nativescript desktop platform

To prepare it, this project should implement most of the nativescript ui components.

Include a mapping table in this file as wxWidget => nativescript UI component.

## Syntax

- Single quote when possible
- 4 space identation
- Syntaxe yoda
- No comments in code (allowed for function/parameter description)

## Autonomy

- Don't commit or push anything
- Don't revert without asking
- Don't start anything without asking

## Documentation

- Update this file and README.md in the same change as the code: mapping table, status, commands
- README.md is for the users of the module, this file is for the people and agents working on it

## Structure

- `src/main.cpp`: addon entry point, argument helpers, constants
- `src/app.cpp`: wxApp and the main UI loop. `wxApp_Pump()` handles the waiting UI events, and index.js calls it from a Node timer
- `src/events.cpp`: `Bind`, event data sent to JS
- `src/windows.cpp`, `src/controls.cpp`, `src/menus.cpp`, `src/sizers.cpp`, `src/dialogs.cpp`: the bindings
- `src/common.h`: object arrays, `Def()` and the C++/JS conversions
- `index.js`: classes. A native function named `wxClass_Method` becomes a method of `wxClass`
- `CMakeLists.txt`: downloads wxWidgets, links it statically, and lists the disabled wxWidgets modules (`wxUSE_*`)

To add a widget: `Def(exports, "wxClass_new", ...)` and its methods in C++, the class in index.js (with its entry in `classes`), its events in `src/events.cpp`, a test, then the table below

## Commands

- `npm run build`: builds `build/Release/wx_node.node` (the first build also compiles wxWidgets)
- `npm test`: needs a display, opens windows
- `npm run example`
- `npm run prebuild`: builds, then copies the binary to `prebuilds/`

## Status

- Windows x64: builds, tests pass
- macOS, Linux: never built. `.github/workflows/prebuild.yml` is written but has never run
- The existing code predates the Syntax section and does not follow it yet (2 spaces, comments, no yoda conditions)

## Mapping wxWidgets => NativeScript

Based on the exports of `@nativescript/core` 9.2.2 (`ui/index.d.ts`)

- Done: the wxWidgets classes are available in JS. The NativeScript component itself belongs to the other project
- Partial: usable, but a listed class or feature is missing
- To do: not bound yet

### Components

| wxWidgets | NativeScript | Status | Missing or to note |
| --- | --- | --- | --- |
| wxStaticText | Label | Partial | Fonts, text alignment |
| wxButton | Button | Partial | Fonts, images |
| wxTextCtrl | TextField | Done | `secure` is `wxTE_PASSWORD`, `hint` is `SetHint` |
| wxTextCtrl + `wxTE_MULTILINE` | TextView | Done | |
| wxCheckBox or wxToggleButton | Switch | Done | wxWidgets has no native switch |
| wxSlider | Slider | Done | Integers only: scale decimal values |
| wxGauge | Progress | Done | |
| wxActivityIndicator | ActivityIndicator | To do | |
| wxSearchCtrl | SearchBar | To do | |
| wxDatePickerCtrl | DatePicker | To do | |
| wxTimePickerCtrl | TimePicker | To do | |
| wxChoice or wxListBox | ListPicker | Done | A list instead of a wheel |
| wxRadioBox, or a row of wxToggleButton | SegmentedBar, SegmentedBarItem | Done | |
| wxStaticBitmap | Image | To do | Needs wxImage and wxBitmap |
| wxVListBox, or wxScrolledWindow with recycled rows | ListView | To do | Item templates need rows made of windows |
| wxPanel + wxBoxSizer | Repeater | Done | |
| wxHtmlWindow | HtmlView | To do | wxHTML is already compiled |
| wxWebView | WebView | To do | `wxUSE_WEBVIEW` is off in CMakeLists.txt |
| wxPanel | ContentView, Placeholder, ProxyViewContainer | Done | |

### Containers and navigation

| wxWidgets | NativeScript | Status | Missing or to note |
| --- | --- | --- | --- |
| wxWindow | View, ViewBase | Partial | Fonts, opacity, cursors, custom drawing |
| wxPanel | Page | Done | |
| wxSimplebook in a wxFrame | Frame | To do | wxFrame is a top level window, not a NativeScript Frame |
| wxToolBar, or a wxPanel at the top | ActionBar, ActionItem, NavigationButton | To do | The wxPanel version is already possible |
| wxNotebook | TabView, TabViewItem | Partial | Tab icons, changing a tab title |
| wxSplitterWindow | SplitView | To do | |
| wxScrolledWindow | ScrollView | To do | |

### Layouts

| wxWidgets | NativeScript | Status | Missing or to note |
| --- | --- | --- | --- |
| wxBoxSizer | StackLayout | Done | |
| wxGridBagSizer | GridLayout | To do | wxFlexGridSizer is bound but has no row or column span |
| wxWrapSizer | WrapLayout | To do | |
| Nested wxBoxSizer | DockLayout | Done | |
| wxBoxSizer, wxWrapSizer | FlexboxLayout | Partial | wxWrapSizer. No equivalent for all flexbox rules |
| No sizer, `SetPosition` and `SetSize` | AbsoluteLayout | Done | |
| Overlapping wxPanel | RootLayout | Partial | Overlap and transparency vary by platform |
| None | LiquidGlass, LiquidGlassContainer | None | iOS effect, use a wxPanel |

### Dialogs

| wxWidgets | NativeScript | Status | Missing or to note |
| --- | --- | --- | --- |
| wxMessageBox | alert, confirm | Partial | Custom button labels need wxMessageDialog |
| wxTextEntryDialog | prompt | Done | |
| wxDialog + wxTextCtrl | login | Done | |
| wxSingleChoiceDialog, or wxDialog + wxButton | action | Partial | wxSingleChoiceDialog |
| wxDialog + `ShowModal` | showModal | Partial | `ShowModal` blocks Node: `ShowWindowModal` or a non modal wxDialog would not |

### Other

| wxWidgets | NativeScript | Status | Missing or to note |
| --- | --- | --- | --- |
| wxFont | Font | To do | Needed by most components |
| wxColour | Color | Partial | Passed as a string, no alpha handling checked |
| wxPaintDC, wxGraphicsContext | Background, LinearGradient, borders, shadows | To do | |
| wxTextAttr in wxTextCtrl, or wxStaticText markup | FormattedString, Span | To do | |
| wxMouseEvent | tap, doubleTap, longPress, pan, touch | Partial | To be composed in JS |
| wxGestureEvent classes | pinch, rotation, swipe | To do | Needs a touch device |
| Node timers + `SetPosition`, `SetSize` | Animation, transitions | Partial | No rotation or scale for native controls |
