import { wxObject, wxWindow } from './windows';

export class wxMenu extends wxObject {
    constructor(title?: string);
    /** Returns the id of the item, useful with wxID_ANY. The text is only optional with standard ids. */
    Append(id: number, text?: string | null, help?: string | null, kind?: number): number;
    AppendCheckItem(id: number, text: string, help?: string): number;
    AppendRadioItem(id: number, text: string, help?: string): number;
    AppendSeparator(): void;
    /** The menu becomes the owner of the submenu. */
    AppendSubMenu(menu: wxMenu, text: string, help?: string): number;
    Delete(id: number): boolean;
    Check(id: number, check?: boolean): void;
    IsChecked(id: number): boolean;
    Enable(id: number, enable?: boolean): void;
    IsEnabled(id: number): boolean;
    SetLabel(id: number, label: string): void;
    GetLabel(id: number): string;
}

export class wxMenuBar extends wxWindow {
    constructor();
    /** The menu bar becomes the owner of the menu. */
    Append(menu: wxMenu, title: string): boolean;
    GetMenuCount(): number;
}
