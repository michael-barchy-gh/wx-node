'use strict';
const native = require('./native');
const { wxWindow, wxScrolledWindow } = require('./windows');

const DEFAULT_TYPE = 'default';

/**
 * A scrolled list which only has windows for its visible rows, and reuses them while scrolling.
 * Specific to wx-node: wxWidgets has no such list with a window per row.
 */
class wxRecycledList extends wxScrolledWindow {
    #options;
    #count = 0;
    #offsets = null;
    #step;
    #rows = new Map();
    #spares = new Map();
    #indexes = new Map();
    #types = new Map();
    #busy = false;
    #again = false;
    #moveAll = false;
    #lastVisible = '';

    /**
     * @param {object} options
     * @param {(list: wxRecycledList, type: any) => wxWindow} options.createRow makes a row, whose parent is the list
     * @param {(row: wxWindow, index: number) => void} options.bindRow shows an item in a new or reused row
     * @param {number | ((index: number) => number)} options.rowHeight in pixels
     * @param {number} [options.count] number of rows
     * @param {(index: number) => any} [options.rowType] rows are only reused for the same type
     * @param {(first: number, last: number) => void} [options.onVisibleRows] called when the visible rows change
     * @param {number} [options.scrollStep] in pixels
     */
    constructor(parent, id, pos, size, options) {
        for (const name of ['createRow', 'bindRow']) {
            if ('function' !== typeof options?.[name]) throw new TypeError(`${name} must be a function`);
        }
        if ('function' !== typeof options.rowHeight) checkHeight(options.rowHeight);
        super(parent, id, pos, size, native.wxVSCROLL);
        this.#options = { rowType: () => DEFAULT_TYPE, ...options };
        this.#step = Math.max(1, Math.round(options.scrollStep ?? this.FromDIP(16)));
        this.SetScrollRate(0, this.#step);
        this.EnableRecycling();
        this.Bind(native.wxEVT_SCROLLED, () => this.#update(true));
        this.Bind(native.wxEVT_SIZE, (event) => {
            event.Skip();
            this.#update();
        });
        this.SetRowCount(options.count ?? 0);
    }

    GetRowCount() {
        return this.#count;
    }

    /** Changes the number of rows, and shows the visible ones again. */
    SetRowCount(count) {
        if (!Number.isInteger(count) || 0 > count) throw new RangeError('The number of rows must be 0 or more');
        const offsets = this.#computeOffsets(count);
        const height = offsets ? offsets[count] : count * this.#options.rowHeight;
        if (0x7fffffff < height) throw new RangeError('The list is too high');
        this.#count = count;
        this.#offsets = offsets;
        this.SetVirtualSize([1, height]);
        this.RefreshRows();
    }

    /** Calls bindRow() again for the visible rows, after their items have changed. */
    RefreshRows(first = 0, last = this.#count - 1) {
        for (const [index, row] of [...this.#rows]) {
            if (this.#count <= index || (first <= index && last >= index)) this.#release(index, row);
        }
        this.#update();
    }

    /** Scrolls so that this row is at the top, or as near as possible. */
    ScrollToRow(index) {
        this.#checkIndex(index);
        this.Scroll([-1, Math.floor(this.#offsetOf(index) / this.#step)]);
    }

    /** The first and last visible rows, or null if there is none. */
    GetVisibleRows() {
        const top = this.GetViewStart().y * this.#step;
        const { height } = this.GetClientSize();
        if (0 === this.#count || 0 >= height || this.#offsetOf(this.#count) <= top) return null;
        return [this.#indexAt(top), this.#indexAt(top + height - 1)];
    }

    /** The index now shown by a row, or by a window inside it: -1 if there is none. */
    GetRowIndex(window) {
        for (let row = window; row; row = row.GetParent()) {
            if (this.#indexes.has(row)) return this.#indexes.get(row);
        }
        return -1;
    }

    /** The row showing this index, or null if it is not visible. */
    GetRow(index) {
        return this.#rows.get(index) ?? null;
    }

    #checkIndex(index) {
        if (!Number.isInteger(index) || 0 > index || this.#count <= index) throw new RangeError('No such row');
    }

    #computeOffsets(count) {
        const { rowHeight } = this.#options;
        if ('function' !== typeof rowHeight) return null;
        const offsets = new Float64Array(count + 1);
        for (let i = 0; count > i; i++) offsets[i + 1] = offsets[i] + checkHeight(rowHeight(i));
        return offsets;
    }

    #offsetOf(index) {
        return this.#offsets ? this.#offsets[index] : index * this.#options.rowHeight;
    }

    #indexAt(offset) {
        const last = this.#count - 1;
        if (!this.#offsets) return Math.min(last, Math.floor(offset / this.#options.rowHeight));
        let low = 0;
        let high = last;
        while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (this.#offsets[middle] <= offset) low = middle;
            else high = middle - 1;
        }
        return low;
    }

    #release(index, row) {
        const type = this.#types.get(row);
        this.#rows.delete(index);
        this.#indexes.delete(row);
        if (!this.#spares.has(type)) this.#spares.set(type, []);
        this.#spares.get(type).push(row);
    }

    #acquire(index) {
        const type = this.#options.rowType(index);
        let row = this.#spares.get(type)?.pop();
        if (!row) {
            row = this.#options.createRow(this, type);
            if (!(row instanceof wxWindow) || this !== row.GetParent()) {
                throw new TypeError('createRow must return a wxWindow whose parent is the list');
            }
            this.#types.set(row, type);
        }
        this.#rows.set(index, row);
        this.#indexes.set(row, index);
        return row;
    }

    /** After scrolling, the rows which stay visible have already moved. */
    #update(scrolled = false) {
        this.#again = true;
        if (!scrolled) this.#moveAll = true;
        if (this.#busy) return;
        this.#busy = true;
        try {
            while (this.#again) {
                this.#again = false;
                const moveAll = this.#moveAll;
                this.#moveAll = false;
                this.#layout(moveAll);
            }
        } finally {
            this.#busy = false;
        }
    }

    #layout(moveAll) {
        const visible = this.GetVisibleRows();
        const [first, last] = visible ?? [0, -1];
        for (const [index, row] of [...this.#rows]) {
            if (first > index || last < index) this.#release(index, row);
        }
        const top = this.GetViewStart().y * this.#step;
        const { width } = this.GetClientSize();
        const moves = [];
        const added = [];
        for (let index = first; last >= index; index++) {
            const isNew = !this.#rows.has(index);
            const row = this.#rows.get(index) ?? this.#acquire(index);
            const offset = this.#offsetOf(index);
            if (moveAll || isNew) moves.push(row.id, 0, offset - top, width, this.#offsetOf(index + 1) - offset);
            if (isNew) added.push([index, row]);
        }
        this.MoveChildren(moves);
        for (const [index, row] of added) {
            this.#options.bindRow(row, index);
            row.Layout();
            row.Show();
        }
        for (const rows of this.#spares.values()) for (const row of rows) row.Hide();
        this.#notify(visible);
    }

    #notify(visible) {
        const key = String(visible);
        if (!visible || key === this.#lastVisible) return;
        this.#lastVisible = key;
        this.#options.onVisibleRows?.(...visible);
    }
}

function checkHeight(height) {
    if (!Number.isInteger(height) || 1 > height) throw new RangeError('A row height must be a positive integer');
    return height;
}

module.exports = { wxRecycledList };
