'use strict';

class wxEvent {
    /** Lets other handlers and the default processing see the event. */
    Skip(skip = true) {
        this.skipped = skip;
    }
    /** Refuses what the event announces, e.g. closing a window. */
    Veto() {
        this.vetoed = true;
    }
    GetEventType() {
        return this.type;
    }
    GetId() {
        return this.id;
    }
    GetEventObject() {
        return this.window;
    }
    GetInt() {
        return this.int;
    }
    GetSelection() {
        return this.selection ?? this.int;
    }
    GetString() {
        return this.string;
    }
    IsChecked() {
        return 0 !== this.int;
    }
    GetKeyCode() {
        return this.keyCode;
    }
    GetPosition() {
        return this.position;
    }
    GetSize() {
        return this.size;
    }
}

module.exports = { wxEvent };
