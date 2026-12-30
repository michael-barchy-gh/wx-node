'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const wx = require('..');

new wx.wxApp();

function makeList(options) {
    const frame = new wx.wxFrame(null);
    frame.SetClientSize([300, 400]);
    const created = [];
    const list = new wx.wxRecycledList(frame, wx.wxID_ANY, null, [300, 400], {
        createRow: (parent, type) => {
            const row = new wx.wxPanel(parent);
            row.type = type;
            row.text = new wx.wxStaticText(row);
            created.push(row);
            return row;
        },
        bindRow: (row, index) => row.text.SetLabel(`Row ${index}`),
        rowHeight: 40,
        scrollStep: 10,
        ...options,
    });
    list.SetClientSize([300, 400]);
    return { frame, list, created };
}

/** Checks that exactly the visible rows are shown, with the right place and content. */
function check(list, heightOf = () => 40, offsetOf = (index) => 40 * index) {
    const [first, last] = list.GetVisibleRows();
    const top = 10 * list.GetViewStart().y;
    const shown = list.GetChildren().filter((row) => list.GetRowIndex(row) >= 0 && row.IsShown());
    assert.equal(shown.length, last - first + 1);
    for (let index = first; last >= index; index++) {
        const row = list.GetRow(index);
        assert.equal(row.text.GetLabel(), `Row ${index}`);
        assert.equal(row.GetPosition().y, offsetOf(index) - top);
        assert.equal(row.GetSize().height, heightOf(index));
        assert.equal(list.GetRowIndex(row.text), index);
    }
    return [first, last];
}

test('a million rows only need a few windows', () => {
    const { list, created } = makeList({ count: 1_000_000 });
    assert.deepEqual(check(list), [0, 9]);
    for (const index of [5, 500, 123_456, 999_999, 0]) {
        list.ScrollToRow(index);
        const [first, last] = check(list);
        assert.ok(first <= index && last >= index, `${index} in ${first}..${last}`);
    }
    list.Scroll([-1, 3]);
    assert.deepEqual(check(list), [0, 10]);
    assert.ok(12 >= created.length, `${created.length} rows created`);
    assert.throws(() => list.ScrollToRow(1_000_000), RangeError);
});

test('changing the rows', () => {
    const bound = [];
    const { list } = makeList({
        count: 100,
        bindRow: (row, index) => {
            bound.push(index);
            row.text.SetLabel(`Row ${index}`);
        },
    });
    bound.length = 0;
    list.RefreshRows(2, 3);
    assert.deepEqual(bound, [2, 3]);
    list.ScrollToRow(99);
    list.SetRowCount(3);
    assert.deepEqual(check(list), [0, 2]);
    list.SetRowCount(0);
    assert.equal(list.GetVisibleRows(), null);
    assert.equal(list.GetChildren().filter((row) => row.IsShown()).length, 0);
    list.SetRowCount(50);
    assert.deepEqual(check(list), [0, 9]);
    list.SetClientSize([300, 200]);
    assert.deepEqual(check(list), [0, 4]);
});

test('row types and heights', () => {
    const isHeader = (index) => 0 === index % 10;
    const heightOf = (index) => (isHeader(index) ? 60 : 30);
    const offsetOf = (index) => 30 * index + 30 * Math.ceil(index / 10);
    const visible = [];
    const { list, created } = makeList({
        count: 1000,
        rowHeight: heightOf,
        rowType: (index) => (isHeader(index) ? 'header' : 'item'),
        onVisibleRows: (first, last) => visible.push([first, last]),
    });
    for (const index of [0, 7, 333, 990, 20]) {
        list.ScrollToRow(index);
        const [first, last] = check(list, heightOf, offsetOf);
        for (let i = first; last >= i; i++) assert.equal(list.GetRow(i).type, isHeader(i) ? 'header' : 'item');
        assert.deepEqual(visible.at(-1), [first, last]);
    }
    assert.ok(20 > created.length, `${created.length} rows created`);
});

test('mistakes throw', () => {
    assert.throws(() => makeList({ bindRow: null }), /bindRow must be a function/);
    assert.throws(() => makeList({ rowHeight: 0 }), RangeError);
    assert.throws(() => makeList({ count: 100_000_000 }), /too high/);
    assert.throws(() => makeList({ count: 1, createRow: (list) => new wx.wxPanel(list.GetParent()) }), /createRow/);
    const { list } = makeList({ count: 1 });
    assert.throws(() => list.SetRowCount(-1), RangeError);
    assert.equal(list.GetRowIndex(list), -1);
});
