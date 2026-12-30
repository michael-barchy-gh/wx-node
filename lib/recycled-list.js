'use strict';
const native = require('./native');
const { wxWindow, wxScrolledWindow } = require('./windows');
const { FixedHeights, ComputedHeights, MeasuredHeights, checkHeight } = require('./row-heights');

const DEFAULT_TYPE = 'default';
const MAX_HEIGHT = 0x7fffffff;

/**
 * A scrolled list which only has windows for its visible rows, and reuses them while scrolling.
 * Specific to wx-node: wxWidgets has no such list with a window per row.
 */
class wxRecycledList extends wxScrolledWindow {
    #options;
    #count = 0;
    #heights = null;
    #estimate = 0;
    #step;
    #shift = 0;
    #width = 0;
    #target = null;
    #scrolled = false;
    #rows = new Map();
    #spares = new Map();
    #indexes = new Map();
    #types = new Map();
    #busy = false;
    #frozen = false;
    #again = false;
    #moveAll = false;
    #lastVisible = '';

    /**
     * @param {object} options
     * @param {(list: wxRecycledList, type: any) => wxWindow} options.createRow makes a row, whose parent is the list
     * @param {(row: wxWindow, index: number) => void} options.bindRow shows an item in a new or reused row
     * @param {number | ((index: number) => number)} [options.rowHeight] in pixels, or measured if missing
     * @param {number} [options.estimatedRowHeight] in pixels, until a row is measured
     * @param {number} [options.count] number of rows
     * @param {(index: number) => any} [options.rowType] rows are only reused for the same type
     * @param {(first: number, last: number) => void} [options.onVisibleRows] called when the visible rows change
     * @param {number} [options.scrollStep] in pixels
     */
    constructor(parent, id, pos, size, options) {
        for (const name of ['createRow', 'bindRow']) {
            if ('function' !== typeof options?.[name]) throw new TypeError(`${name} must be a function`);
        }
        const isMeasured = null == options.rowHeight;
        if (!isMeasured && 'function' !== typeof options.rowHeight) checkHeight(options.rowHeight);
        if (null != options.estimatedRowHeight) checkHeight(options.estimatedRowHeight);
        super(parent, id, pos, size, native.wxVSCROLL);
        this.#options = { rowType: () => DEFAULT_TYPE, ...options };
        this.#step = Math.max(1, Math.round(options.scrollStep ?? this.FromDIP(16)));
        if (isMeasured) this.#estimate = options.estimatedRowHeight ?? this.FromDIP(40);
        this.SetScrollRate(0, this.#step);
        this.EnableRecycling();
        this.Bind(native.wxEVT_SCROLLED, () => {
            this.#target = null;
            this.#scrolled = true;
            this.#update(true);
        });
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
        if (MAX_HEIGHT < count * this.#estimate) throw new RangeError('The list is too high');
        const heights = this.#makeHeights(count);
        const height = heights.offsetOf(count);
        if (MAX_HEIGHT < height) throw new RangeError('The list is too high');
        this.#count = count;
        this.#heights = heights;
        const wasBusy = this.#busy;
        this.#busy = true;
        this.#freeze();
        try {
            if (this.#isMeasured) this.#setScroll(this.GetViewStart().y);
            else this.SetVirtualSize([1, height]);
        } finally {
            this.#busy = wasBusy;
        }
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
        if (this.#isMeasured) {
            this.#target = index;
            this.#update();
        } else {
            this.Scroll([-1, Math.floor(this.#heights.offsetOf(index) / this.#step)]);
        }
    }

    /** The first and last visible rows, or null if there is none. */
    GetVisibleRows() {
        const top = this.#top();
        const { height } = this.GetClientSize();
        if (0 === this.#count || 0 >= height || this.#heights.offsetOf(this.#count) <= top) return null;
        return [this.#heights.indexAt(top), this.#heights.indexAt(top + height - 1)];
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

    get #isMeasured() {
        return 0 < this.#estimate;
    }

    #makeHeights(count) {
        const { rowHeight } = this.#options;
        if (this.#isMeasured) return new MeasuredHeights(count, this.#estimate, this.#heights);
        return new ('function' === typeof rowHeight ? ComputedHeights : FixedHeights)(count, rowHeight);
    }

    /** The offset of the first visible pixel. */
    #top() {
        const top = this.GetViewStart().y * this.#step;
        return this.#isMeasured ? this.#clampTop(top + this.#shift) : top;
    }

    #clampTop(top) {
        return Math.max(0, Math.min(top, this.#heights.offsetOf(this.#count) - this.GetClientSize().height));
    }

    /** Sets the scroll position and range without moving the rows. One more step lets the end be reached. */
    #setScroll(position) {
        const height = this.#heights.offsetOf(this.#count);
        const margin = this.GetClientSize().height < height ? this.#step : 0;
        this.AdjustScrolling(Math.min(MAX_HEIGHT, height + margin), position);
    }

    /** Until the end of #update(). Otherwise each new control repaints all those which are not placed yet. */
    #freeze() {
        if (!this.#frozen) this.Freeze();
        this.#frozen = true;
    }

    #thaw() {
        if (this.#frozen) this.Thaw();
        this.#frozen = false;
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
            this.#freeze();
            row = this.#options.createRow(this, type);
            if (!(row instanceof wxWindow) || this !== row.GetParent()) {
                throw new TypeError('createRow must return a wxWindow whose parent is the list');
            }
            row.Hide();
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
                if (this.#isMeasured) this.#layoutMeasured();
                else this.#layout(moveAll);
            }
        } finally {
            this.#busy = false;
            this.#thaw();
        }
    }

    #layout(moveAll) {
        const visible = this.GetVisibleRows();
        const [first, last] = visible ?? [0, -1];
        this.#releaseOutside(first, last);
        const top = this.GetViewStart().y * this.#step;
        const { width } = this.GetClientSize();
        const moves = [];
        const added = [];
        for (let index = first; last >= index; index++) {
            const isNew = !this.#rows.has(index);
            const row = this.#rows.get(index) ?? this.#acquire(index);
            const offset = this.#heights.offsetOf(index);
            if (moveAll || isNew)
                moves.push(row.id, 0, offset - top, width, this.#heights.offsetOf(index + 1) - offset);
            if (isNew) added.push([index, row]);
        }
        this.MoveChildren(moves);
        for (const [index, row] of added) {
            this.#options.bindRow(row, index);
            row.Layout();
            row.Show();
        }
        this.#hideSpares();
        this.#notify(visible);
    }

    /** Like #layout(), but the heights are only known once the rows are bound. */
    #layoutMeasured() {
        const { width, height } = this.GetClientSize();
        if (width !== this.#width) this.#releaseOutside(0, -1);
        this.#width = width;
        const added = new Set();
        if (0 < this.#count && 0 < height) {
            const top = this.#fill(this.#findAnchor(height), width, height, added);
            if (null === top) {
                this.#releaseOutside(0, -1);
                return;
            }
            const position = Math.ceil(top / this.#step);
            this.#shift = top - position * this.#step;
            this.#setScroll(position);
        }
        const visible = this.GetVisibleRows();
        this.#releaseOutside(...(visible ?? [0, -1]));
        this.#place(width);
        for (const row of added) {
            if (!this.#indexes.has(row)) continue;
            row.Layout();
            row.Show();
        }
        this.#hideSpares();
        this.#notify(visible);
    }

    /** The row which must not move while heights change, and a function which gives the offset of the top. */
    #findAnchor(height) {
        const target = this.#target;
        const scrolled = this.#scrolled;
        this.#target = null;
        this.#scrolled = false;
        const at = (index, y) => ({ index, findTop: () => this.#clampTop(this.#heights.offsetOf(index) - y) });
        if (null !== target && this.#count > target) return at(target, 0);
        const top = this.#top();
        if (0 === top) return { index: 0, findTop: () => 0 };
        if (scrolled && this.#heights.offsetOf(this.#count) - height <= top) return at(this.#count - 1, -Infinity);
        const [first, last] = this.GetVisibleRows();
        let index = first;
        while (last >= index && !this.#rows.has(index)) index++;
        if (last < index) index = first;
        return at(index, this.#heights.offsetOf(index) - top);
    }

    /**
     * Binds and measures rows until the window is full, starting with the anchor.
     * Returns the offset of the top, or null if bindRow() has changed the number of rows.
     */
    #fill({ index: anchor, findTop }, width, height, added) {
        const heights = this.#heights;
        let top = findTop();
        const measure = (index) => {
            if (this.#rows.has(index)) return false;
            added.add(this.#bindAndMeasure(index, top, width));
            if (heights === this.#heights) top = findTop();
            return true;
        };
        this.#releaseOutside(heights.indexAt(top), heights.indexAt(top + height - 1));
        let isFull = false;
        while (!isFull) {
            isFull = true;
            for (let index = anchor; this.#count > index && top + height > heights.offsetOf(index); index++) {
                if (measure(index)) isFull = false;
                if (heights !== this.#heights) return null;
            }
            for (let index = anchor - 1; 0 <= index && top < heights.offsetOf(index + 1); index--) {
                if (measure(index)) isFull = false;
                if (heights !== this.#heights) return null;
            }
        }
        return top;
    }

    #bindAndMeasure(index, top, width) {
        const heights = this.#heights;
        const offset = heights.offsetOf(index);
        const row = this.#acquire(index);
        try {
            this.MoveChildren([row.id, 0, offset - top, width, heights.offsetOf(index + 1) - offset]);
            this.#options.bindRow(row, index);
        } catch (error) {
            this.#release(index, row);
            throw error;
        }
        row.Layout();
        heights.set(index, Math.max(1, row.GetEffectiveMinSize().height));
        return row;
    }

    /** Moves the rows which are not at their place. */
    #place(width) {
        const top = this.#top();
        const moves = [];
        for (const [index, row] of this.#rows) {
            const offset = this.#heights.offsetOf(index);
            const height = this.#heights.offsetOf(index + 1) - offset;
            const size = row.GetSize();
            const isPlaced = offset - top === row.GetPosition().y && height === size.height && width === size.width;
            if (!isPlaced) moves.push(row.id, 0, offset - top, width, height);
        }
        this.MoveChildren(moves);
    }

    #releaseOutside(first, last) {
        for (const [index, row] of [...this.#rows]) {
            if (first > index || last < index) this.#release(index, row);
        }
    }

    #hideSpares() {
        for (const rows of this.#spares.values()) for (const row of rows) row.Hide();
    }

    #notify(visible) {
        const key = String(visible);
        if (!visible || key === this.#lastVisible) return;
        this.#lastVisible = key;
        this.#options.onVisibleRows?.(...visible);
    }
}

module.exports = { wxRecycledList };
