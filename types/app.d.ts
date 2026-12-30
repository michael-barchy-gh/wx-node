import type { wxWindow } from './windows';

export class wxApp {
    constructor();
    /** Override it to create the first window. Return false to give up. */
    OnInit(): boolean | void;
    /** Called when the main loop is over. */
    OnExit(): void;
    /**
     * Runs the UI until the last top level window is closed, or ExitMainLoop() is
     * called. Unlike in C++ it returns at once, with a promise for the end of the
     * loop: Node's own event loop stays in charge, so timers and I/O keep working.
     */
    MainLoop(): Promise<void>;
    ExitMainLoop(): void;
    SetAppName(name: string): void;
    GetAppName(): string;
    SetTopWindow(window: wxWindow): void;
    GetTopWindow(): wxWindow | null;
}

/** The id based functions of the addon, without the classes. */
export const native: Readonly<Record<string, any>>;
