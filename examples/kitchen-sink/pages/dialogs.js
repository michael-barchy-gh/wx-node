'use strict';
const wx = require('../../..');

/** Shows a dialog, then destroys it. Returns what getResult() gives, or null if it was cancelled. */
function ask(dialog, getResult) {
    const result = wx.wxID_OK === dialog.ShowModal() ? getResult(dialog) : null;
    dialog.Destroy();
    return result;
}

function buildMessages(page) {
    const { frame } = page;
    const section = page.AddSection('wxMessageBox, wxMessageDialog');
    const message = (text, style) => new wx.wxMessageDialog(frame, text, 'wxMessageDialog', style);
    const show = (dialog) => {
        page.Log(`Answer: ${dialog.ShowModal()}`);
        dialog.Destroy();
    };
    section.AddInteractiveButtons({
        wxMessageBox: () => {
            const style = wx.wxYES_NO | wx.wxCANCEL | wx.wxICON_QUESTION;
            const answers = { [wx.wxYES]: 'yes', [wx.wxNO]: 'no', [wx.wxCANCEL]: 'cancel' };
            page.Log(`Answer: ${answers[wx.wxMessageBox('Do you like it?', 'wxMessageBox', style, frame)]}`);
        },
        Information: () => {
            const dialog = message('Something happened', wx.wxOK | wx.wxICON_INFORMATION);
            dialog.SetExtendedMessage('Here are some details');
            dialog.SetOKLabel('Got it');
            show(dialog);
        },
        Warning: () => {
            const dialog = message(
                'Delete everything?',
                wx.wxOK | wx.wxCANCEL | wx.wxCANCEL_DEFAULT | wx.wxICON_WARNING,
            );
            dialog.SetOKCancelLabels('Delete', 'Keep');
            show(dialog);
        },
        Error: () => {
            const dialog = message('It failed. Try again?', wx.wxYES_NO | wx.wxNO_DEFAULT | wx.wxICON_ERROR);
            dialog.SetYesNoLabels('Try again', 'Give up');
            show(dialog);
        },
    });
}

function buildQuestions(page) {
    const { frame } = page;
    const section = page.AddSection('wxTextEntryDialog, wxSingleChoiceDialog, wxFileDialog, wxDirDialog');
    section.AddInteractiveButtons({
        Text: () => {
            const dialog = new wx.wxTextEntryDialog(frame, 'Your name?', 'wxTextEntryDialog', 'World');
            page.Log(`Name: ${ask(dialog, () => dialog.GetValue())}`);
        },
        Choice: () => {
            const dialog = new wx.wxSingleChoiceDialog(frame, 'Which size?', 'wxSingleChoiceDialog', ['S', 'M', 'L']);
            page.Log(`Size: ${ask(dialog, () => `${dialog.GetSelection()}, ${dialog.GetStringSelection()}`)}`);
        },
        'Open files': () => {
            const style = wx.wxFD_OPEN | wx.wxFD_FILE_MUST_EXIST | wx.wxFD_MULTIPLE;
            const dialog = new wx.wxFileDialog(frame, 'Open', null, null, 'JavaScript|*.js|All files|*.*', style);
            page.Log(`Files: ${ask(dialog, () => dialog.GetPaths().join(', '))}`);
        },
        'Save a file': () => {
            const style = wx.wxFD_SAVE | wx.wxFD_OVERWRITE_PROMPT;
            const dialog = new wx.wxFileDialog(frame, 'Save (nothing is written)', null, 'example.txt', '*.txt', style);
            page.Log(`File: ${ask(dialog, () => dialog.GetPath())}`);
        },
        Folder: () => {
            const dialog = new wx.wxDirDialog(frame, 'Folder', null, wx.wxDD_DEFAULT_STYLE | wx.wxDD_DIR_MUST_EXIST);
            page.Log(`Folder: ${ask(dialog, () => dialog.GetPath())}`);
        },
    });
}

function createLogin(frame) {
    const dialog = new wx.wxDialog(frame, wx.wxID_ANY, 'Log in', null, null, wx.wxDEFAULT_DIALOG_STYLE);
    const gap = dialog.FromDIP(8);
    dialog.user = new wx.wxTextCtrl(dialog, wx.wxID_ANY, '', null, [dialog.FromDIP(200), -1]);
    const password = new wx.wxTextCtrl(dialog, wx.wxID_ANY, '', null, null, wx.wxTE_PASSWORD);
    const grid = new wx.wxFlexGridSizer(2, 2, gap, gap);
    const label = (text) => new wx.wxStaticText(dialog, wx.wxID_ANY, text);
    grid.Add(label('User'), 0, wx.wxALIGN_CENTER_VERTICAL);
    grid.Add(dialog.user, 0, wx.wxEXPAND);
    grid.Add(label('Password'), 0, wx.wxALIGN_CENTER_VERTICAL);
    grid.Add(password, 0, wx.wxEXPAND);
    const buttons = new wx.wxBoxSizer(wx.wxHORIZONTAL);
    const ok = new wx.wxButton(dialog, wx.wxID_OK, 'Log in');
    ok.SetDefault();
    const guest = new wx.wxButton(dialog, wx.wxID_ANY, 'As a guest');
    guest.Bind(wx.wxEVT_BUTTON, () => dialog.EndModal(wx.wxID_NO));
    buttons.Add(ok);
    buttons.Add(guest, 0, wx.wxLEFT, gap);
    buttons.Add(new wx.wxButton(dialog, wx.wxID_CANCEL, 'Cancel'), 0, wx.wxLEFT, gap);
    const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
    sizer.Add(grid, 0, wx.wxEXPAND | wx.wxALL, gap);
    sizer.Add(buttons, 0, wx.wxALIGN_RIGHT | wx.wxALL, gap);
    dialog.SetSizerAndFit(sizer);
    dialog.Centre();
    return dialog;
}

function buildCustom(page) {
    const section = page.AddSection('wxDialog');
    const showResult = (dialog, code) => {
        const results = { [wx.wxID_OK]: `user ${dialog.user.GetValue()}`, [wx.wxID_NO]: 'guest' };
        page.Log(`Logged in: ${results[code] ?? 'cancelled'}`);
        dialog.Destroy();
    };
    section.AddInteractiveButtons({
        'ShowModal: Node waits': () => {
            const dialog = createLogin(page.frame);
            showResult(dialog, dialog.ShowModal());
        },
        'ShowModalAsync: Node runs': async () => {
            const dialog = createLogin(page.frame);
            const timer = setInterval(() => page.Log(`Node is still running, modal: ${dialog.IsModal()}`), 1000);
            const code = await dialog.ShowModalAsync();
            clearInterval(timer);
            showResult(dialog, code);
        },
    });
    section.AddButtons({
        'Return code': () => {
            const dialog = createLogin(page.frame);
            dialog.SetReturnCode(wx.wxID_APPLY);
            page.Log(`Return code: ${dialog.GetReturnCode()}`);
            dialog.Destroy();
        },
    });
}

function build(page) {
    buildMessages(page);
    buildQuestions(page);
    buildCustom(page);
}

module.exports = { title: 'Dialogs', build };
