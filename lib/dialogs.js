'use strict';
const native = require('./native');
const { wxTopLevelWindow } = require('./windows');

class wxDialog extends wxTopLevelWindow {
    #end = null;

    /**
     * Like ShowModal(), but Node keeps running: returns a promise for the return code.
     * The parent is disabled meanwhile. Not for the native dialogs (files, folders, messages).
     */
    ShowModalAsync() {
        if (this instanceof wxFileDialog || this instanceof wxDirDialog || this instanceof wxMessageDialog) {
            throw new TypeError(`${this.constructor.name} only supports ShowModal()`);
        }
        if (this.#end || this.IsShown()) throw new Error('This dialog is already shown');
        const parent = this.GetParent();
        const enableParent = Boolean(parent?.IsEnabled());
        return new Promise((resolve) => {
            let clicked = native.wxID_CANCEL;
            const finish = (code) => {
                if (!this.#end) return;
                this.#end = null;
                this.Unbind(native.wxEVT_SHOW, onShow);
                this.Unbind(native.wxEVT_DESTROY, onDestroy);
                this.Unbind(native.wxEVT_BUTTON, onButton);
                this.Unbind(native.wxEVT_CLOSE_WINDOW, onClose);
                if (enableParent && parent.IsAlive()) {
                    parent.Enable();
                    parent.Raise();
                }
                resolve(code);
            };
            const onShow = (event) => {
                event.Skip();
                if (!event.shown && this === event.window) finish(this.GetReturnCode() || clicked);
            };
            const onDestroy = (event) => {
                event.Skip();
                if (this === event.window) finish(native.wxID_CANCEL);
            };
            const onButton = (event) => {
                event.Skip();
                clicked = event.id;
            };
            const onClose = (event) => {
                event.Skip();
                clicked = native.wxID_CANCEL;
            };
            this.#end = finish;
            this.SetReturnCode(0);
            this.Bind(native.wxEVT_SHOW, onShow);
            this.Bind(native.wxEVT_DESTROY, onDestroy);
            this.Bind(native.wxEVT_BUTTON, onButton);
            this.Bind(native.wxEVT_CLOSE_WINDOW, onClose);
            if (enableParent) parent.Disable();
            this.Show();
        });
    }

    /** Closes a dialog shown with ShowModal() or ShowModalAsync(). */
    EndModal(code) {
        if (!this.#end) {
            native.wxDialog_EndModal(this.id, code);
            return;
        }
        const finish = this.#end;
        this.SetReturnCode(code);
        finish(code);
        this.Hide();
    }
}
class wxMessageDialog extends wxDialog {}
class wxSingleChoiceDialog extends wxDialog {}
class wxFileDialog extends wxDialog {}
class wxDirDialog extends wxDialog {}
class wxTextEntryDialog extends wxDialog {}

module.exports = { wxDialog, wxMessageDialog, wxSingleChoiceDialog, wxFileDialog, wxDirDialog, wxTextEntryDialog };
