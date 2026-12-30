# wx-node

Node bindings for wxWidgets 3.4 stable, on Windows, macOS and Linux, built from source or installed as prebuilt binaries.

## Goal

The next project is a replacement for `@nativescript/core`, to make a NativeScript desktop platform. To prepare it, wx-node must offer a wxWidgets equivalent for most NativeScript UI components. The components themselves, with their NativeScript API, belong to that other project.

## Principles

- Stay close to the wxWidgets API (names, argument order, constants), without replicating it exactly
- C++ keeps the objects in arrays and returns their index to JS as an `id`, never an object. `new wxWindow` adds an entry to the `wxWindows` array
- `index.js` and `lib/` add the object oriented syntax (`new wxWindow(...)`) on top of these ids
- The main UI loop runs on the main thread of Node, without blocking timers, promises and I/O
- A wrong call from JS throws an error. It must never crash the process or show a wxWidgets assertion

## Autonomy

- Don't commit or push anything
- Don't revert without asking
- Don't start anything without asking

## Syntax

- Single quotes when possible
- 4 space indentation
- Yoda conditions: `0 === count`, `nullptr == window`
- No comments in code, except to describe a function or its parameters
- Try to limit file size to 400 to 600 lignes (use separate files otherwise)

## Documentation

- Update this file and README.md in the same change as the code: mapping, status, commands
- README.md is for the users of the module, this file is for those who work on it

## Commands

| Command | Effect |
| --- | --- |
| `npm run build` | Builds `build/Release/wx_node.node`. The first build also compiles wxWidgets |
| `npm run build -- --target wx_node` | Rebuilds the addon |
| `npm test` | Opens windows, so it needs a display |
| `npm run example` | Small example. `node examples/gallery.js` shows more components, `node examples/drawing.js` custom drawing, `node examples/list.js` a long list, `node examples/messages.js` rows of automatic height |
| `npm run kitchen-sink` | Every component and feature, one page per theme in `examples/kitchen-sink/pages/` |
| `npm run prebuild` | Builds, then copies the binary to `prebuilds/` |
| `node scripts/screenshot.js` | Makes the pictures of the README again, for the current platform. Add names, such as `list drawing`, to only make these. Do not type meanwhile: the windows take the focus. First run `npm install --no-save --ignore-scripts node-screenshots`: it is not in `package.json`, because npm would also install it with wx-node from GitHub. macOS asks to allow screen recording. On Linux, the pictures have no title bar, and were made in a container with Xvfb and `metacity`: `xfwm4` does not give the list of windows which the module needs |

## Structure

| File | Content |
| --- | --- |
| `index.js` | Assembles the module from `lib/` |
| `lib/native.js` | Loads the addon |
| `lib/core.js` | wxObject, the JS objects by id, creation and release |
| `lib/methods.js` | Makes each native function named `wxClass_Method` a method of `wxClass` |
| `lib/app.js`, `lib/events.js` | wxApp and its main loop, wxEvent |
| `lib/windows.js`, `lib/dialogs.js`, `lib/controls.js` | Classes of windows, dialogs, controls |
| `lib/graphics.js`, `lib/menus.js`, `lib/sizers.js` | Classes of fonts, images and drawing, menus, sizers |
| `lib/recycled-list.js` | wxRecycledList, a list which reuses its rows. Not a wxWidgets class |
| `lib/row-heights.js` | Offsets of its rows, whose heights are fixed, computed or measured |
| `index.d.ts`, `types/` | TypeScript definitions, one file per theme. `test/types.test.js` compares them with the real API |
| `src/common.h` | Object arrays, `Def()`, conversions between C++ and JS |
| `src/main.cpp` | Entry point, argument helpers |
| `src/constants.cpp` | Constants |
| `src/app.cpp` | wxApp and the main loop: `wxApp_Pump()` handles the waiting events, called by a timer in `lib/app.js` |
| `src/events.cpp` | `Bind`, event types, event data sent to JS |
| `src/windows.cpp` | wxWindow, wxFrame, wxPanel, wxStatusBar |
| `src/capture.cpp` | Mouse capture |
| `src/destroy.cpp` | Destruction of windows, delayed during event handlers |
| `src/effects.cpp` | `ShowWithEffect`, `HideWithEffect` and the effects of wxSimplebook |
| `src/direct2d-target.h` | Compiled inside wxWidgets on Windows: a faster surface for wxGraphicsContext |
| `cmake/patch-direct2d.cmake` | Adds it to the sources of wxWidgets, and fails if they have changed |
| `src/containers.cpp` | Books, wxScrolledWindow, wxSplitterWindow, wxToolBar |
| `src/controls.cpp` | Controls and pickers |
| `src/images.cpp` | wxBitmap, wxStaticBitmap, wxFont |
| `src/drawing.cpp` | wxPaintDC, wxGraphicsContext, wxPen, wxBrush |
| `src/webview.cpp` | wxHtmlWindow, wxWebView |
| `src/menus.cpp`, `src/sizers.cpp`, `src/dialogs.cpp` | Menus, sizers, dialogs |
| `scripts/screenshot.js` | Opens each example, and saves a picture of its window alone in `screenshots/windows`, `macos` or `linux` |
| `scripts/publish-prebuilds.js`, `scripts/annotate-failures.js` | Used by the workflow: see Status |
| `CMakeLists.txt` | Downloads wxWidgets, links it statically, disables the modules not used (`wxUSE_*`) |

### Object lifetime

- `ObjectArray` (windows, menus): emptied by wxWidgets when it destroys the object. An index is never reused
- A window must not be deleted during its own event. Delete windows with the functions of `src/destroy.cpp`, which wait for the end of the handlers (`g_callbackDepth`)
- Sizers: emptied by their destructor. A sizer has one owner, a window or another sizer
- `ValueArray` (fonts, bitmaps, pens, brushes, paths): copied by wxWidgets, removed when JS collects the object
- `PaintScope` (wxPaintDC, wxGraphicsContext): deleted when the `wxEVT_PAINT` handler that made them returns

### Adding a widget

1. C++: `Def(exports, "wxClass_new", ...)`, then one `Def` per method. Check every argument that wxWidgets would only assert on
2. `lib/`: the class, exported by its file. A method returning a window also goes in `returnsWindow`, in `lib/methods.js`
3. `src/events.cpp`: its event types and their data. `src/constants.cpp`: its constants
4. `types/`: the class, its constants and its events. `npm test` fails if something is missing
5. `examples/kitchen-sink/`: a demonstration. `npm test` fails if a class, a method or an event is missing there
6. A test in `test/`, then the mapping below and README.md

## Status

| Platform | Status |
| --- | --- |
| Windows x64 | Builds, tests pass |
| Linux x64 | Builds, tests pass in an Ubuntu 22.04 container with Xvfb. Not tried with wxWebView, Wayland or a real desktop |
| macOS arm64 | Builds, most tests pass. `GetPixel` of wxPaintDC gives no colour there, so `test/drawing.test.js` does not check the pixels, and the test which opens the pages of the kitchen sink is skipped |

- `.github/workflows/prebuild.yml` builds on Windows and Linux. The tests pass on both. `scripts/annotate-failures.js` shows the failures on the page of the run. It runs again alone each file which stopped, and names the function which crashed, thanks to the `/MAP` option of the linker. `NO_AT_BRIDGE` hides a warning of GTK on the Linux machine, which has no accessibility service. macOS is disabled, because GitHub lacked macOS machines on 2026-12-30: add `macos-latest` (ARM) to `os` to enable it
- The job `publish` of this workflow commits the binaries of `main` to `prebuilds/`, with `scripts/publish-prebuilds.js`, so that npm can install the module from GitHub. The build jobs empty this folder first, to only send their own binary. It waits for all the platforms, and only replaces a binary when its sources (`SOURCES` in the script) have changed, because each one adds megabytes to the history. A platform which fails loses its outdated binary. Pull before the next push. Never commit a Windows or Linux binary by hand: the script dates a binary from its last commit, and would believe that it is up to date
- The macOS binary was built on a Mac and committed by hand. As macOS is not in the workflow, the job `publish` removes this binary at the next change of the sources: build and commit it again
- The Windows and Linux binaries committed by `9f8f76f` are older than their sources: `GetWindowStyleFlag` and `SetWindowStyleFlag` are missing. The next change of the sources replaces them
- On Windows, wxGraphicsContext uses Direct2D: the default renderer of wxWidgets, GDI+, ignores `BeginLayer`. Its result reaches the wxDC when the context ends
- On Windows, repainting costs a few milliseconds per child window, whatever its content: use few windows per row, and measure scrolling with the main loop running
- On Windows, creating a control in a visible window repaints all the controls still at the same place, and new ones all start at (0, 0). Creating many is only fast before `Show()`, or between `Freeze()` and `Thaw()` on their parent, as `wxRecycledList` does
- On Windows, `/DELAYLOAD:NODE.EXE` lets the addon load in an executable with another name. cmake-js only sets it for `SHARED` libraries, and ours is a `MODULE`
- On Windows, wxWidgets creates a new Direct2D target for each painting, which takes more than 10 ms even for a tiny window. `wxNodeMemoryTargetHolder` draws in memory instead: less than 0.5 ms for a row of a list
- Brushes and paths of wxGraphicsContext must not outlive wxWidgets: `OnNodeExit()` calls `ReleaseDrawing()` first. On Windows, it also keeps the libraries of Direct2D loaded, otherwise Windows unloads them while the process still runs
- On Windows, a child window which disappears with an effect only uncovers its parent at the end: `AnimateShow()` paints the parent at each step
- The mouse wheel sends three scrolls per notch in wxWidgets. A `wxRecycledList` scrolls once for all the waiting events, without `wxEVT_SCROLLWIN_LINEUP` or `LINEDOWN`
- On Windows, `wxSHOW_EFFECT_BLEND` fails on child windows, including the pages of a wxSimplebook, and leaves them half shown. `EffectArg()` replaces it with no effect for them
- On Linux, the result of `Dispatch()` is ignored: GTK always announces the end of the loop outside of `gtk_main()`
- On Linux, `StaticText` in `src/controls.cpp` gives wrapped texts the best size they have on Windows
- On Linux, Pango gives letters wrong widths when the context is stretched, as with `Scale(2, 1)`: `DrawText()` in `src/drawing.cpp` measures them before the transformation
- On Linux, `SetTransparent` only works before `Show()`
- wxWidgets asserts if a window loses the mouse without handling it, or is destroyed while it has it: `CaptureFilter` handles both, and sends `wxEVT_MOUSE_CAPTURE_LOST` to JS a little later. It uses `wxMouseCapture::stack`, which wxWidgets does not declare in a header
- On macOS, `ReleaseCaptured()` in `src/windows.cpp` releases the mouse before a window which has it is hidden or disabled
- `wxDatePickerCtrl` sets the time of its dates to midnight, in `lib/controls.js`
- wxWebView is off by default on Linux (`WX_NODE_WEBVIEW`), because the whole addon would then need WebKitGTK to load

## Mapping: NativeScript UI => wxWidgets

For each UI component exported by `@nativescript/core` 9.2.2, its wxWidgets equivalent, and whether wx-node exposes it.

### Components

| NativeScript | wxWidgets | Exposed | Notes |
| --- | --- | --- | --- |
| ActivityIndicator | wxActivityIndicator | Yes | |
| Button | wxButton | Yes | |
| DatePicker | wxDatePickerCtrl | Yes | |
| HtmlView | wxHtmlWindow | Yes | Simple HTML, without CSS or scripts |
| Image | wxStaticBitmap + wxBitmap | Yes | `stretch` is `SetScaleMode`. URLs must be downloaded in JS |
| Label | wxStaticText | Yes | `textWrap` is `wxST_WRAP`, which only works in a vertical sizer, or `Wrap` |
| ListPicker | wxChoice or wxListBox | Yes | A list instead of a wheel |
| ListView | `wxRecycledList`, made with wxScrolledWindow | Yes | Specific to wx-node. `rowType` is `itemTemplateSelector`, `onVisibleRows` allows `loadMoreItems`. Without `rowHeight`, rows are measured once shown |
| Progress | wxGauge | Yes | |
| Repeater | wxPanel + wxBoxSizer | Yes | |
| SearchBar | wxSearchCtrl | Yes | |
| SegmentedBar | wxRadioBox, or a row of wxToggleButton | Yes | |
| Slider | wxSlider | Yes | Integers: scale decimal values |
| Switch | wxCheckBox or wxToggleButton | Yes | wxWidgets has no switch |
| TextField | wxTextCtrl | Yes | `secure` is `wxTE_PASSWORD`, `hint` is `SetHint` |
| TextView | wxTextCtrl with `wxTE_MULTILINE` | Yes | |
| TimePicker | wxTimePickerCtrl | Yes | |
| WebView | wxWebView | Yes | See Status for Linux |

### Containers and navigation

| NativeScript | wxWidgets | Exposed | Notes |
| --- | --- | --- | --- |
| ActionBar, ActionItem, NavigationButton | wxToolBar, or a wxPanel at the top of the page | Yes | |
| ContentView, Placeholder, ProxyViewContainer | wxPanel | Yes | |
| Frame | wxSimplebook | Yes | One page per entry of the history. Not wxFrame, which is a top level window |
| Page | wxPanel | Yes | |
| ScrollView | wxScrolledWindow | Yes | |
| SplitView | wxSplitterWindow | Yes | Two panes: nest them for more |
| TabView, TabViewItem | wxNotebook | Yes | |
| View, ViewBase | wxWindow | Yes | |

### Layouts

| NativeScript | wxWidgets | Exposed | Notes |
| --- | --- | --- | --- |
| AbsoluteLayout | wxPanel without a sizer, `SetPosition` and `SetSize` | Yes | |
| DockLayout | Nested wxBoxSizer | Yes | |
| FlexboxLayout | wxBoxSizer, wxWrapSizer | Yes | Not all flexbox rules: the others need a layout computed in JS |
| GridLayout | wxGridBagSizer | Yes | `*` is `AddGrowableCol` or `AddGrowableRow` |
| LiquidGlass, LiquidGlassContainer | None | No | iOS effect: use a wxPanel |
| RootLayout | Overlapping wxPanel | Yes | Overlap and transparency vary by platform |
| StackLayout | wxBoxSizer | Yes | |
| WrapLayout | wxWrapSizer | Yes | |

### Dialogs

| NativeScript | wxWidgets | Exposed | Notes |
| --- | --- | --- | --- |
| action | wxSingleChoiceDialog, or wxDialog + wxButton | Yes | |
| alert, confirm | wxMessageDialog | Yes | Blocks Node while open |
| login | wxDialog + wxTextCtrl | Yes | |
| prompt | wxTextEntryDialog | Yes | |
| showModal | wxDialog, `ShowModalAsync` | Yes | `ShowModalAsync` is specific to wx-node: `ShowModal` blocks Node |

### Style and interaction

These apply to every component.

| NativeScript | wxWidgets | Exposed | Notes |
| --- | --- | --- | --- |
| Font properties | wxFont, `SetFont` | Yes | Font files: `wxFont.AddPrivateFont` |
| `color`, `backgroundColor` | `SetForegroundColour`, `SetBackgroundColour` | Yes | CSS strings |
| `opacity` | `SetTransparent`, `BeginLayer` | Yes | `SetTransparent` is often limited to top level windows, `BeginLayer` to custom drawing |
| FormattedString, Span | `SetLabelMarkup` | Yes | Labels and buttons |
| Borders, radius, gradients | wxPaintDC, wxGraphicsContext | Yes | On a wxPanel, not on native controls |
| Shadows | wxGraphicsContext | Yes | No blur: draw several translucent shapes, as in `examples/drawing.js` |
| tap, doubleTap, touch, pan | wxMouseEvent | Yes | To be composed in JS. `CaptureMouse` lets a pan go on outside of the window |
| longPress, pinch, rotation | wxGestureEvent, `EnableTouchEvents` | Yes | Not tested: needs a touch screen |
| Page transitions | `wxSimplebook.SetEffects` | Yes | Not tested visually. No `wxSHOW_EFFECT_BLEND` on Windows |
| Animation | Node timers + `SetPosition`, `SetSize` | Yes | No rotation or scale of native controls |

### Next

1. Replace the outdated Windows and Linux binaries
2. Check the drawing on macOS, where the first page of the kitchen sink lacks the background of the label "Colours" and the word "large", unlike on Windows
3. Enable macOS in the workflow again
