'use strict';
const wx = require('../..');
const { MainFrame } = require('./main-frame');

class KitchenSinkApp extends wx.wxApp {
    OnInit() {
        this.SetAppName('wx-node kitchen sink');
        const frame = new MainFrame(this);
        this.SetTopWindow(frame);
        frame.Show();
        return true;
    }

    OnExit() {
        console.log(`${this.GetAppName()}: bye`);
    }
}

new KitchenSinkApp().MainLoop();
