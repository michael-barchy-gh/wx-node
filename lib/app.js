'use strict';
const native = require('./native');
const { unwrap, wrapWindow, forgetDestroyed } = require('./core');

const IDLE_DELAY = 10;

class wxApp {
    constructor() {
        native.wxApp_new();
    }

    /** Override it to create the first window. Return false to give up. */
    OnInit() {
        return true;
    }

    /** Called when the main loop is over. */
    OnExit() {}

    /**
     * Runs the UI until the last top level window is closed, or ExitMainLoop() is
     * called. Unlike in C++ it returns at once, with a promise for the end of the
     * loop: Node's own event loop stays in charge, so timers and I/O keep working.
     */
    async MainLoop() {
        native.wxApp_Start();
        if (false === this.OnInit()) this.ExitMainLoop();
        await new Promise((resolve) => {
            const pump = () => {
                let running = true;
                try {
                    running = native.wxApp_Pump();
                } finally {
                    forgetDestroyed();
                    if (running) setTimeout(pump, IDLE_DELAY);
                    else resolve();
                }
            };
            pump();
        });
        this.OnExit();
    }

    ExitMainLoop() {
        native.wxApp_ExitMainLoop();
    }
    SetAppName(name) {
        native.wxApp_SetAppName(this, name);
    }
    GetAppName() {
        return native.wxApp_GetAppName();
    }
    SetTopWindow(window) {
        native.wxApp_SetTopWindow(this, unwrap(window));
    }
    GetTopWindow() {
        return wrapWindow(native.wxApp_GetTopWindow());
    }
}

module.exports = { wxApp };
