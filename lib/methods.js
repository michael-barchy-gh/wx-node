'use strict';
const native = require('./native');
const { classes, unwrap, wrapWindow, wrapValue } = require('./core');

/** Makes each native wxClass_Method a method of its class, unless the class defines its own. */
function installMethods() {
    const notMethods = ['new', 'delete', 'FromSVG', 'AddPrivateFont', 'Create', 'SetPlainBrush', 'SetGraphicsBrush'];

    const returnsValue = {
        wxWindow_GetFont: classes.wxFont,
        wxGraphicsContext_CreatePath: classes.wxGraphicsPath,
        wxGraphicsContext_CreateLinearGradientBrush: classes.wxGraphicsBrush,
        wxGraphicsContext_CreateRadialGradientBrush: classes.wxGraphicsBrush,
    };

    const returnsWindow = new Set([
        'wxWindow_GetParent',
        'wxWindow_FindWindow',
        'wxFrame_GetMenuBar',
        'wxFrame_CreateStatusBar',
        'wxFrame_GetStatusBar',
        'wxFrame_CreateToolBar',
        'wxFrame_GetToolBar',
        'wxBookCtrlBase_GetPage',
        'wxStaticBoxSizer_GetStaticBox',
    ]);

    for (const [name, value] of Object.entries(native)) {
        const [className, method] = name.split('_');
        const cls = classes[className];
        if ('function' !== typeof value || !cls || classes.wxApp === cls || notMethods.includes(method)) continue;
        if (Object.hasOwn(cls.prototype, method)) continue;
        let wrapResult = (result) => result;
        if (returnsWindow.has(name)) wrapResult = wrapWindow;
        if (returnsValue[name]) {
            const valueClass = returnsValue[name];
            wrapResult = (id) => wrapValue(valueClass, id, native[`${valueClass.name}_delete`]);
        }
        Object.defineProperty(cls.prototype, method, {
            value(...args) {
                return wrapResult(value(this.id, ...args.map(unwrap)));
            },
            configurable: true,
            writable: true,
        });
    }
}

module.exports = { installMethods };
