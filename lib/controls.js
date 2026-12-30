'use strict';
const native = require('./native');
const { wxWindow } = require('./windows');

class wxControl extends wxWindow {}
class wxToolBar extends wxControl {}
class wxStaticBitmap extends wxControl {
    static Scale_None = 0;
    static Scale_Fill = 1;
    static Scale_AspectFit = 2;
    static Scale_AspectFill = 3;
}
class wxActivityIndicator extends wxControl {}
class wxSearchCtrl extends wxControl {}
class wxDatePickerCtrl extends wxControl {
    GetValue() {
        const value = native.wxDatePickerCtrl_GetValue(this.id);
        if (null === value) return null;
        value.setHours(0, 0, 0, 0);
        return value;
    }

    SetValue(date) {
        if (null === date) return native.wxDatePickerCtrl_SetValue(this.id, date);
        if (!(date instanceof Date)) return native.wxDatePickerCtrl_SetValue(this.id, date);
        const value = new Date(date.getTime());
        value.setHours(0, 0, 0, 0);
        native.wxDatePickerCtrl_SetValue(this.id, value);
    }
}
class wxTimePickerCtrl extends wxControl {}
class wxWebView extends wxControl {
    #scripts = null;
    #lastToken = 0;

    /** Runs JavaScript in the page: returns a promise for its result, as a string. */
    RunScriptAsync(script) {
        if (!this.#scripts) {
            this.#scripts = new Map();
            this.Bind(native.wxEVT_WEBVIEW_SCRIPT_RESULT, (event) => {
                const pending = this.#scripts.get(event.token);
                this.#scripts.delete(event.token);
                if (!pending) event.Skip();
                else if (event.error) pending.reject(new Error(event.GetString()));
                else pending.resolve(event.GetString());
            });
        }
        return new Promise((resolve, reject) => {
            const token = ++this.#lastToken;
            this.#scripts.set(token, { resolve, reject });
            native.wxWebView_RunScriptAsync(this.id, script, token);
        });
    }
}
class wxButton extends wxControl {}
class wxToggleButton extends wxControl {}
class wxStaticText extends wxControl {}
class wxStaticBox extends wxControl {}
class wxStaticLine extends wxControl {}
class wxCheckBox extends wxControl {}
class wxRadioButton extends wxControl {}
class wxRadioBox extends wxControl {}
class wxTextCtrl extends wxControl {}
class wxChoice extends wxControl {}
class wxListBox extends wxControl {}
class wxComboBox extends wxControl {}
class wxSlider extends wxControl {}
class wxGauge extends wxControl {}
class wxSpinCtrl extends wxControl {}

module.exports = {
    wxControl,
    wxToolBar,
    wxStaticBitmap,
    wxActivityIndicator,
    wxSearchCtrl,
    wxDatePickerCtrl,
    wxTimePickerCtrl,
    wxWebView,
    wxButton,
    wxToggleButton,
    wxStaticText,
    wxStaticBox,
    wxStaticLine,
    wxCheckBox,
    wxRadioButton,
    wxRadioBox,
    wxTextCtrl,
    wxChoice,
    wxListBox,
    wxComboBox,
    wxSlider,
    wxGauge,
    wxSpinCtrl,
};
