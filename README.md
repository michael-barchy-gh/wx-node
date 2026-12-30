# wx-node

Node.js bindings for [wxWidgets](https://wxwidgets.org) 3.4: native desktop interfaces from JavaScript.

## Example

```js
const wx = require('wx-node');

class MyApp extends wx.wxApp {
    OnInit() {
        const frame = new wx.wxFrame(null, wx.wxID_ANY, 'Hello');
        const button = new wx.wxButton(frame, wx.wxID_ANY, 'Click me');
        button.Bind(wx.wxEVT_BUTTON, () => wx.wxMessageBox('Hello from Node'));
        frame.Show();
        return true;
    }
}

new MyApp().MainLoop();
```

`npm run kitchen-sink` shows every component and feature, with a log of the events. Its code is in
[examples/kitchen-sink/pages/](examples/kitchen-sink/pages/), one file per theme.

A shorter example is in [examples/hello.js](examples/hello.js): run it with `npm run example`. [examples/gallery.js](examples/gallery.js) shows
more components, [examples/drawing.js](examples/drawing.js) custom drawing,
[examples/list.js](examples/list.js) a list of 100,000 rows, and [examples/messages.js](examples/messages.js) rows
of automatic height.

## Installation

wx-node is not on the npm registry: install it from GitHub, which has the prebuilt binaries.

```sh
npm install "https://github.com/michael-barchy-gh/wx-node.git#main" --save
```

npm 12 refuses Git addresses by default: write `allow-git=root` in the `.npmrc` file of your project, or add
`--allow-git=root` to the command. It also warns that it blocked the install script, which is not needed when there
is a binary for your platform. Otherwise, npm builds wx-node from source: install the
[requirements](#building-from-source) first.

To always get the same version, replace `main` with the id of a commit which has a `prebuilds` folder.

## Status

Early version.

| Platform | Status |
| --- | --- |
| Windows x64 | Builds, tests pass |
| macOS arm64 | Builds, most tests pass. Drawing is hardly tested |
| Linux x64 (GTK 3) | Builds, tests pass on Ubuntu 22.04, without `wxWebView` |

## What is available

- **Windows**: `wxFrame`, `wxDialog`, `wxPanel`, `wxScrolledWindow`, `wxSplitterWindow`, `wxNotebook`,
  `wxSimplebook`, `wxToolBar`, `wxStatusBar`
- **Controls**: `wxButton`, `wxToggleButton`, `wxStaticText`, `wxStaticBox`, `wxStaticLine`, `wxStaticBitmap`,
  `wxTextCtrl`, `wxSearchCtrl`, `wxCheckBox`, `wxRadioButton`, `wxRadioBox`, `wxChoice`, `wxListBox`,
  `wxComboBox`, `wxSlider`, `wxGauge`, `wxSpinCtrl`, `wxActivityIndicator`, `wxDatePickerCtrl`,
  `wxTimePickerCtrl`
- **Long lists**: `wxRecycledList`, specific to wx-node
- **Web**: `wxHtmlWindow`, `wxWebView` (off by default on Linux)
- **Menus**: `wxMenuBar`, `wxMenu`
- **Sizers**: `wxBoxSizer`, `wxStaticBoxSizer`, `wxGridSizer`, `wxFlexGridSizer`, `wxGridBagSizer`, `wxWrapSizer`
- **Dialogs**: `wxMessageBox`, `wxMessageDialog`, `wxSingleChoiceDialog`, `wxTextEntryDialog`, `wxFileDialog`,
  `wxDirDialog`
- **Fonts and images**: `wxFont`, `wxBitmap` (files, buffers and SVG)
- **Drawing**: `wxPaintDC`, `wxAutoBufferedPaintDC`, `wxGraphicsContext`, `wxPen`, `wxBrush`

These cover most of the components needed for a NativeScript desktop platform. The equivalent of each NativeScript
component is listed in [AGENTS.md](AGENTS.md).

## Usage

Constructors take the same arguments, in the same order, as in the
[wxWidgets documentation](https://docs.wxwidgets.org/stable/), and methods keep their names.

```js
const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
sizer.Add(button, 0, wx.wxEXPAND | wx.wxALL, 8);
frame.SetSizer(sizer);

frame.Bind(wx.wxEVT_CLOSE_WINDOW, (event) => {
    if (saved) {
        event.Skip();
    } else {
        event.Veto();
    }
});
```

As in wxWidgets, a handler that does not call `event.Skip()` replaces the default processing.

### TypeScript

The definitions are included. The type of an event determines what its handler receives:

```ts
import * as wx from 'wx-node';

frame.Bind(wx.wxEVT_KEY_DOWN, (event) => {
    if (wx.WXK_ESCAPE === event.keyCode) frame.Close();
});
```

This is for TypeScript compiled to CommonJS. In an ES module, write `import wx from 'wx-node'` instead.

### Long lists

`wxRecycledList` only has windows for the visible rows, and reuses them while scrolling:

```js
const list = new wx.wxRecycledList(frame, wx.wxID_ANY, null, null, {
    count: items.length,
    rowHeight: 40,
    createRow: (parent) => {
        const row = new wx.wxPanel(parent);
        row.text = new wx.wxStaticText(row);
        return row;
    },
    bindRow: (row, index) => row.text.SetLabel(items[index]),
});
```

- `rowHeight` can be a function of the index. `rowType(index)` keeps different kinds of rows apart
- Without `rowHeight`, each row is as high as its content needs, once `bindRow` has filled it. A text with the
  `wxST_WRAP` style follows the width of the list in a vertical sizer. Beside something else, call `Wrap(width)` in
  `bindRow`, where the row already has its width. The rows not shown yet count for `estimatedRowHeight`, so the
  scroll bar is approximate. If the content of a row changes later, call `RefreshRows(index, index)`
- `SetRowCount(count)` and `RefreshRows(first, last)` show changes in the items
- `ScrollToRow(index)`, `GetVisibleRows()` and the `onVisibleRows(first, last)` option deal with the position
- A row shows different items over time: in an event handler, `GetRowIndex(window)` gives the current one

### Drawing

A `wxEVT_PAINT` handler can draw shapes, gradients, text and images:

```js
panel.SetBackgroundStyle(wx.wxBG_STYLE_PAINT);
panel.Bind(wx.wxEVT_PAINT, () => {
    const dc = new wx.wxAutoBufferedPaintDC(panel);
    dc.SetBackground(new wx.wxBrush('white'));
    dc.Clear();
    const gc = wx.wxGraphicsContext.Create(dc);
    gc.SetPen(new wx.wxPen('navy', 2));
    gc.SetBrush(gc.CreateLinearGradientBrush(0, 0, 200, 0, [['skyblue', 0], ['white', 1]]));
    gc.DrawRoundedRectangle(10, 10, 200, 80, 16);
});
```

The DC and the context end with the handler, and cannot be used afterwards. `gc.Destroy()` ends the context
earlier, to go back to the DC.

### Dragging

`CaptureMouse()` sends all the mouse events to a window until `ReleaseMouse()`, even when the mouse leaves it:

```js
panel.Bind(wx.wxEVT_LEFT_DOWN, () => panel.CaptureMouse());
panel.Bind(wx.wxEVT_MOTION, (event) => {
    if (panel.HasCapture()) console.log('Dragging', event.GetPosition());
});
panel.Bind(wx.wxEVT_LEFT_UP, () => {
    if (panel.HasCapture()) panel.ReleaseMouse();
});
panel.Bind(wx.wxEVT_MOUSE_CAPTURE_LOST, () => console.log('Cancelled by the system'));
```

The system can take the mouse back, for example when the window is disabled or hidden. The window then gets
`wxEVT_MOUSE_CAPTURE_LOST`, and must not call `ReleaseMouse()`. Release the mouse before opening a dialog: on Windows,
the window would keep it.

### Adding many controls

In a window already shown, call `Freeze()` on the parent before creating many controls, and `Thaw()` once they are laid
out. Otherwise each new control repaints the previous ones, which can take seconds on Windows. A `wxFrame` itself cannot
be frozen this way: put the controls in a `wxPanel`. `wxRecycledList` does this by itself.

### Differences from wxWidgets

- `MainLoop()` returns at once, with a promise for the end of the loop. The interface runs on Node's main
  thread, between Node's own events, so timers, promises and I/O keep working.
- While `ShowModal()`, `wxMessageBox()` or an open menu is waiting for the user, Node's timers and I/O
  wait too. On Windows, this also happens while a window is being moved or resized.
- `dialog.ShowModalAsync()` is an addition: it returns a promise for the return code, and Node keeps running. It is
  not available for the native dialogs (files, folders, messages).
- `wxEVT_SCROLLED` is an addition: a `wxScrolledWindow` sends it after scrolling.
- `wxWebView.RunScriptAsync()` returns a promise for the result, as a string.
- `wxEVT_MOUSE_CAPTURE_LOST` does not have to be handled, and arrives just after the loss instead of during it.
- Dates are JavaScript `Date` objects.
- Positions are `[x, y]` or `{ x, y }`, sizes `[w, h]` or `{ width, height }`, and colours are strings.
- Using a destroyed object, or one of the wrong class, throws an error.
- In an event handler, `Destroy()`, `DeletePage()` and `Clear(true)` hide the windows at once, and destroy them just
  after the handler: `IsAlive()` is still true until then. A handler can thus destroy its own window.
- An error thrown in an event handler is an uncaught exception, as elsewhere in Node.

### Functions without classes

The C++ addon keeps its objects in arrays and gives JavaScript their index. The classes are a layer over
these functions, which are available in `wx.native`:

```js
const id = wx.native.wxFrame_new(null, wx.wxID_ANY, 'Hello');
wx.native.wxTopLevelWindow_SetTitle(id, 'New title');
```

## Building from source

Requirements:

- Node.js 18.17 or later
- CMake 3.24 or later and a C++17 compiler. On Windows, the Visual Studio Build Tools include both
- On Linux, GTK 3 (`libgtk-3-dev`) and `pkg-config`. For `wxWebView`, also WebKitGTK and the CMake option `WX_NODE_WEBVIEW`

```sh
npm install --ignore-scripts
npm run build
npm test
```

The first build downloads and compiles wxWidgets, which is linked statically. `npm run prebuild` also
copies the binary to `prebuilds/`.

## Screenshots

| | Windows | macOS | Linux |
| --- | --- | --- | --- |
| Small example | <img src="screenshots/windows/main.png" alt="Small example on Windows" width="260"> | <img src="screenshots/macos/main.png" alt="Small example on macOS" width="260"> | <img src="screenshots/linux/main.png" alt="Small example on Linux" width="260"> |
| Components | <img src="screenshots/windows/gallery.png" alt="Components on Windows" width="260"> | <img src="screenshots/macos/gallery.png" alt="Components on macOS" width="260"> | <img src="screenshots/linux/gallery.png" alt="Components on Linux" width="260"> |
| Custom drawing | <img src="screenshots/windows/drawing.png" alt="Custom drawing on Windows" width="260"> | <img src="screenshots/macos/drawing.png" alt="Custom drawing on macOS" width="260"> | <img src="screenshots/linux/drawing.png" alt="Custom drawing on Linux" width="260"> |
| Long list | <img src="screenshots/windows/list.png" alt="Long list on Windows" width="260"> | <img src="screenshots/macos/list.png" alt="Long list on macOS" width="260"> | <img src="screenshots/linux/list.png" alt="Long list on Linux" width="260"> |
| Rows of automatic height | <img src="screenshots/windows/messages.png" alt="Rows of automatic height on Windows" width="260"> | <img src="screenshots/macos/messages.png" alt="Rows of automatic height on macOS" width="260"> | <img src="screenshots/linux/messages.png" alt="Rows of automatic height on Linux" width="260"> |
| Kitchen sink | <img src="screenshots/windows/kitchen-sink.png" alt="Kitchen sink on Windows" width="260"> | <img src="screenshots/macos/kitchen-sink.png" alt="Kitchen sink on macOS" width="260"> | <img src="screenshots/linux/kitchen-sink.png" alt="Kitchen sink on Linux" width="260"> |
