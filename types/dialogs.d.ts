import type { PointLike, SizeLike } from './geometry';
import { wxTopLevelWindow, wxWindow } from './windows';

export class wxDialog extends wxTopLevelWindow {
    constructor(
        parent: wxWindow | null,
        id?: number | null,
        title?: string | null,
        pos?: PointLike,
        size?: SizeLike,
        style?: number,
    );
    /** Returns when the dialog is closed. Node's timers and I/O wait until then. */
    ShowModal(): number;
    /**
     * Like ShowModal(), but Node keeps running: returns a promise for the return code.
     * The parent is disabled meanwhile. Not for the native dialogs (files, folders, messages).
     */
    ShowModalAsync(): Promise<number>;
    /** Closes a dialog shown with ShowModal() or ShowModalAsync(). */
    EndModal(code: number): void;
    IsModal(): boolean;
    SetReturnCode(code: number): void;
    GetReturnCode(): number;
}

export class wxMessageDialog extends wxDialog {
    constructor(parent: wxWindow | null, message: string, caption?: string | null, style?: number);
    SetExtendedMessage(message: string): void;
    SetOKLabel(ok: string): boolean;
    SetOKCancelLabels(ok: string, cancel: string): boolean;
    SetYesNoLabels(yes: string, no: string): boolean;
}

export class wxSingleChoiceDialog extends wxDialog {
    constructor(parent: wxWindow | null, message: string, caption?: string | null, choices?: readonly string[]);
    GetSelection(): number;
    GetStringSelection(): string;
}

export class wxTextEntryDialog extends wxDialog {
    constructor(parent: wxWindow | null, message: string, caption?: string | null, value?: string);
    GetValue(): string;
}

export class wxFileDialog extends wxDialog {
    constructor(
        parent: wxWindow | null,
        message?: string | null,
        defaultDir?: string | null,
        defaultFile?: string | null,
        wildcard?: string | null,
        style?: number,
    );
    GetPath(): string;
    /** For the wxFD_MULTIPLE style. */
    GetPaths(): string[];
}

export class wxDirDialog extends wxDialog {
    constructor(parent: wxWindow | null, message?: string | null, defaultPath?: string | null, style?: number);
    GetPath(): string;
}

/** Shows a message, and returns wxOK, wxCANCEL, wxYES or wxNO. */
export function wxMessageBox(
    message: string,
    caption?: string | null,
    style?: number | null,
    parent?: wxWindow | null,
): number;
