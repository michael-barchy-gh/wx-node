'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const wx = require('..');
const { MeasuredHeights, ComputedHeights } = require('../lib/row-heights');

new wx.wxApp();

const STEP = 10;
const heightOf = (index) => 20 + ((index * 37) % 90);

function makeList(options) {
    const frame = new wx.wxFrame(null);
    frame.SetClientSize([300, 400]);
    const created = [];
    const list = new wx.wxRecycledList(frame, wx.wxID_ANY, null, [300, 400], {
        createRow: (parent) => {
            const row = new wx.wxPanel(parent);
            created.push(row);
            return row;
        },
        bindRow: (row, index) => {
            row.index = index;
            row.SetMinSize([-1, heightOf(index)]);
        },
        scrollStep: STEP,
        ...options,
    });
    list.SetClientSize([300, 400]);
    return { frame, list, created };
}

/** Checks that the rows fill the window, one below the other, with their own height. */
function check(list, expectedHeight = heightOf) {
    const [first, last] = list.GetVisibleRows();
    const { width, height } = list.GetClientSize();
    const shown = list.GetChildren().filter((row) => list.GetRowIndex(row) >= 0 && row.IsShown());
    assert.equal(shown.length, last - first + 1);
    let y = list.GetRow(first).GetPosition().y;
    assert.ok(0 >= y, `first row at ${y}`);
    for (let index = first; last >= index; index++) {
        const row = list.GetRow(index);
        assert.equal(row.index, index);
        assert.equal(row.GetPosition().y, y);
        assert.deepEqual(row.GetSize(), { width, height: expectedHeight(index) });
        y += expectedHeight(index);
    }
    assert.ok(height <= y || last === list.GetRowCount() - 1, `rows end at ${y}`);
    return [first, last, y];
}

const yOf = (list, index) => list.GetRow(index)?.GetPosition().y;

test('measured heights agree with a plain sum', () => {
    for (const count of [1, 2, 7, 64, 1000]) {
        const heights = new MeasuredHeights(count, 40);
        for (let i = 0; count > i; i += 1) heights.set(i, heightOf(i));
        const expected = new ComputedHeights(count, heightOf);
        for (let i = 0; count >= i; i++) assert.equal(heights.offsetOf(i), expected.offsetOf(i));
        for (let y = 0; expected.offsetOf(count) + 50 > y; y += 7)
            assert.equal(heights.indexAt(y), expected.indexAt(y));
        const longer = new MeasuredHeights(count + 5, 40, heights);
        assert.equal(longer.offsetOf(count + 5), expected.offsetOf(count) + 200);
    }
});

for (const estimatedRowHeight of [5, 40, 300]) {
    test(`rows are measured, with an estimate of ${estimatedRowHeight}`, () => {
        const { list, created } = makeList({ count: 100_000, estimatedRowHeight });
        assert.equal(check(list)[0], 0);
        for (const index of [500, 499, 77_777, 3, 0]) {
            list.ScrollToRow(index);
            check(list);
            assert.equal(yOf(list, index), 0);
        }
        list.ScrollToRow(99_999);
        const [, last, end] = check(list);
        assert.equal(last, 99_999);
        assert.equal(end, list.GetClientSize().height);
        assert.ok(60 > created.length, `${created.length} rows created`);
    });

    test(`scrolling does not make rows jump, with an estimate of ${estimatedRowHeight}`, () => {
        const { list } = makeList({ count: 10_000, estimatedRowHeight });
        list.ScrollToRow(5000);
        for (const steps of [3, -3, -3, -3, -3, -3, -3, -3, -3, -3, -3, 1, 3, -9, 20, -20]) {
            const before = new Map(
                list
                    .GetChildren()
                    .filter((row) => row.IsShown())
                    .map((row) => [row.index, row.GetPosition().y]),
            );
            list.Scroll([-1, list.GetViewStart().y + steps]);
            const [first, last] = check(list);
            let common = 0;
            for (let index = first; last >= index; index++) {
                if (!before.has(index)) continue;
                common++;
                assert.equal(yOf(list, index), before.get(index) - steps * STEP);
            }
            assert.ok(0 < common);
        }
    });

    test(`both ends can be reached, with an estimate of ${estimatedRowHeight}`, () => {
        const { list } = makeList({ count: 60, estimatedRowHeight });
        for (let i = 0; 600 > i && 59 !== list.GetVisibleRows()[1]; i++) list.Scroll([-1, list.GetViewStart().y + 3]);
        list.Scroll([-1, 100_000]);
        const [, last, end] = check(list);
        assert.deepEqual([last, end], [59, list.GetClientSize().height]);
        for (let i = 0; 600 > i && 0 !== list.GetViewStart().y; i++) {
            list.Scroll([-1, Math.max(0, list.GetViewStart().y - 3)]);
            check(list);
        }
        assert.equal(yOf(list, 0), 0);
        list.Scroll([-1, 100_000]);
        assert.equal(check(list)[1], 59);
        list.Scroll([-1, 0]);
        assert.equal(yOf(list, 0), 0);
    });
}

test('changes keep the first visible row in place', () => {
    let extra = 0;
    const height = (index) => heightOf(index) + (12 === index ? extra : 0);
    const { list } = makeList({
        count: 100,
        bindRow: (row, index) => {
            row.index = index;
            row.SetMinSize([-1, height(index)]);
        },
    });
    list.ScrollToRow(10);
    list.Scroll([-1, list.GetViewStart().y + 1]);
    const y = yOf(list, 10);
    extra = 70;
    list.RefreshRows(12, 12);
    check(list, height);
    assert.equal(yOf(list, 10), y);
    list.SetRowCount(200);
    check(list, height);
    assert.equal(yOf(list, 10), y);
    list.SetRowCount(2);
    assert.deepEqual(check(list, height).slice(0, 2), [0, 1]);
    assert.equal(yOf(list, 0), 0);
    list.SetRowCount(0);
    assert.equal(list.GetVisibleRows(), null);
    list.SetRowCount(100);
    assert.equal(check(list, height)[0], 0);
});

test('wrapped text follows the width', () => {
    const { frame, list } = makeList({
        count: 1000,
        createRow: (parent) => {
            const row = new wx.wxPanel(parent);
            const sizer = new wx.wxBoxSizer(wx.wxVERTICAL);
            row.text = new wx.wxStaticText(row, wx.wxID_ANY, '', null, null, wx.wxST_WRAP);
            sizer.Add(row.text, 0, wx.wxEXPAND | wx.wxALL, 5);
            row.SetSizer(sizer);
            return row;
        },
        bindRow: (row, index) => {
            row.index = index;
            row.text.SetLabel('some words '.repeat(1 + (index % 12)));
        },
    });
    const line = list.GetRow(0).GetSize().height;
    const heights = () => {
        const [first, last] = list.GetVisibleRows();
        return Array.from({ length: last - first + 1 }, (_, i) => list.GetRow(first + i).GetSize().height);
    };
    const narrow = heights();
    assert.ok(narrow.at(-1) > 2 * line, `${narrow}`);
    for (const index of [0, 600, 0]) list.ScrollToRow(index);
    assert.deepEqual(heights(), narrow);
    frame.SetClientSize([900, 400]);
    list.SetSize([900, 400]);
    const wide = heights();
    assert.ok(wide[narrow.length - 1] < narrow.at(-1), `${narrow} then ${wide}`);
});

test('text can be wrapped by hand beside something else', () => {
    const { frame, list } = makeList({
        count: 1000,
        createRow: (parent) => {
            const row = new wx.wxPanel(parent);
            const sizer = new wx.wxBoxSizer(wx.wxHORIZONTAL);
            row.text = new wx.wxStaticText(row);
            sizer.Add(new wx.wxPanel(row, wx.wxID_ANY, null, [50, 20]));
            sizer.Add(row.text, 1);
            row.SetSizer(sizer);
            return row;
        },
        bindRow: (row, index) => {
            row.index = index;
            row.text.SetLabel('some words '.repeat(12));
            row.text.Wrap(row.GetClientSize().width - 50);
        },
    });
    const heightOfRow = () => list.GetRow(list.GetVisibleRows()[0]).GetSize().height;
    const narrow = heightOfRow();
    assert.equal(narrow, list.GetRow(0).text.GetSize().height);
    list.ScrollToRow(700);
    assert.equal(heightOfRow(), narrow);
    frame.SetClientSize([900, 400]);
    list.SetSize([900, 400]);
    assert.ok(heightOfRow() < narrow, `${narrow} then ${heightOfRow()}`);
});

test('bindRow can fail, or change the number of rows', () => {
    let action = null;
    const { list } = makeList({
        count: 100,
        bindRow: (row, index) => {
            row.index = index;
            row.SetMinSize([-1, heightOf(index)]);
            action?.(index);
        },
    });
    action = () => {
        throw new Error('oops');
    };
    assert.throws(() => list.RefreshRows(), /oops/);
    action = (index) => {
        action = null;
        list.SetRowCount(index + 2);
    };
    list.ScrollToRow(50);
    assert.equal(list.GetRowCount(), 52);
    check(list);
});

test('mistakes throw', () => {
    assert.throws(() => makeList({ estimatedRowHeight: 0 }), RangeError);
    assert.throws(() => makeList({ count: 1_000_000_000 }), /too high/);
    const { list } = makeList({ count: 1 });
    assert.throws(() => list.ScrollToRow(1), RangeError);
});
