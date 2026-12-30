'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const wx = require('..');

const typesDir = path.join(__dirname, '../types');
const files = fs.readdirSync(typesDir).map((name) => fs.readFileSync(path.join(typesDir, name), 'utf8'));
const source = files.join('\n').replace(/\r/g, '');

const NOT_DECLARED = new Set([
    'wxWindow.MoveChildren',
    'wxScrolledWindow.EnableRecycling',
    'wxScrolledWindow.AdjustScrolling',
    'wxSizer.AddWindow',
    'wxSizer.AddSizer',
    'wxGridBagSizer.AddWindow',
    'wxGridBagSizer.AddSizer',
]);

/** The classes of the declarations, with their parent and their own methods. */
function declaredClasses() {
    const classes = new Map();
    const pattern = /^(?:export|declare) (?:class|interface) (\w+)(?:<.*?>)?(?: extends (\w+).*?)? \{(\}|[^]*?^\})/gm;
    for (const [, name, parent, body] of source.matchAll(pattern)) {
        const methods = [...body.matchAll(/^    (?:static )?(\w+)(?:<.*?>)?\(/gm)].map((match) => match[1]);
        classes.set(name, { parent, methods: methods.filter((method) => 'constructor' !== method) });
    }
    return classes;
}

const withWebView = Boolean(wx.native.wxWebView_new);

const isClass = (value) => 'function' === typeof value && /^class/.test(Function.prototype.toString.call(value));

test('the types compile, and check what they should', { timeout: 60000 }, async () => {
    const pkg = require.resolve('typescript/package.json');
    const tsc = path.join(path.dirname(pkg), Object.values(require(pkg).bin)[0]);
    const project = path.join(__dirname, 'types');
    const output = await new Promise((resolve) => {
        execFile(process.execPath, [tsc, '--project', project], (error, stdout, stderr) =>
            resolve(error ? `${stdout}${stderr}` || error.message : ''),
        );
    });
    assert.equal(output, '');
});

test('all the exports are declared, and exist', () => {
    const declared = [...source.matchAll(/^export (?:const|class|function) (\w+)/gm)].map((match) => match[1]);
    const expected = declared.filter((name) => withWebView || !name.startsWith('wxEVT_WEBVIEW_'));
    assert.deepEqual(expected.sort(), Object.keys(wx).sort());
});

test('all the methods are declared, and exist', () => {
    const classes = declaredClasses();
    const eventMethods = [...classes].filter(([name]) => /Event$/.test(name)).flatMap(([, { methods }]) => methods);
    const missing = [];
    const unknown = [];
    for (const [name, cls] of Object.entries(wx)) {
        if (!isClass(cls) || ('wxWebView' === name && !withWebView)) continue;
        const declared = new Set('wxEvent' === name ? eventMethods : []);
        for (let c = classes.get(name); c; c = classes.get(c.parent)) c.methods.forEach((m) => declared.add(m));
        const own = [...Object.getOwnPropertyNames(cls.prototype), ...Object.getOwnPropertyNames(cls)];
        for (const method of own) {
            const isMethod = 'function' === typeof (cls.prototype[method] ?? cls[method]) && 'constructor' !== method;
            if (isMethod && !declared.has(method) && !NOT_DECLARED.has(`${name}.${method}`))
                missing.push(`${name}.${method}`);
        }
        for (const method of declared)
            if (!(method in cls.prototype) && !(method in cls)) unknown.push(`${name}.${method}`);
    }
    assert.deepEqual({ missing, unknown }, { missing: [], unknown: [] });
});
