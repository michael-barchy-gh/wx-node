'use strict';
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const EXAMPLES = {
    main: 'hello.js',
    gallery: 'gallery.js',
    drawing: 'drawing.js',
    list: 'list.js',
    messages: 'messages.js',
    'kitchen-sink': 'kitchen-sink',
};
const PLATFORMS = { win32: 'windows', darwin: 'macos', linux: 'linux' };
const OPEN_TIMEOUT = 15000;
const PAINT_DELAY = 1500;

/** node-screenshots is not a dependency: installing wx-node from GitHub would also install it. */
function loadScreenshots() {
    try {
        return require('node-screenshots');
    } catch (error) {
        if ('MODULE_NOT_FOUND' !== error.code) throw error;
        console.error('Install the capture module first: npm install --no-save --ignore-scripts node-screenshots');
        process.exit(1);
    }
}

const { Window } = loadScreenshots();

/** The largest window of a process, or undefined. */
function findWindow(pid) {
    const area = (window) => window.width() * window.height();
    return Window.all()
        .filter((window) => pid === window.pid() && !window.isMinimized() && 0 < area(window))
        .sort((a, b) => area(b) - area(a))[0];
}

/** Waits for the window of a process. Listing the windows can fail while one of them closes. */
async function waitForWindow(child, name) {
    const end = Date.now() + OPEN_TIMEOUT;
    let cause;
    while (Date.now() < end) {
        if (null !== child.exitCode) throw new Error(`${name} stopped with the code ${child.exitCode}`);
        try {
            const window = findWindow(child.pid);
            if (window) return window;
        } catch (error) {
            cause = error;
        }
        await wait(100);
    }
    throw new Error(`No window found for ${name}${cause ? `: ${cause.message}` : ''}`);
}

/** Opens an example, saves a picture of its window alone, then closes it. */
async function capture(name, folder) {
    const child = spawn(process.execPath, [path.join(ROOT, 'examples', EXAMPLES[name])], {
        cwd: ROOT,
        stdio: ['ignore', 'ignore', 'inherit'],
    });
    try {
        await waitForWindow(child, name);
        await wait(PAINT_DELAY);
        const window = await waitForWindow(child, name);
        const image = await window.captureImage();
        fs.writeFileSync(path.join(folder, `${name}.png`), await image.toPng());
        console.log(`${name}.png: ${image.width} x ${image.height}`);
    } finally {
        if (child.kill()) await once(child, 'exit');
    }
}

/** @param names The pictures to make, all of them by default */
async function main(folder, names) {
    const unknown = names.filter((name) => !Object.hasOwn(EXAMPLES, name));
    if (0 < unknown.length) throw new Error(`Unknown: ${unknown}. Choose from ${Object.keys(EXAMPLES)}`);
    fs.mkdirSync(folder, { recursive: true });
    for (const name of 0 < names.length ? names : Object.keys(EXAMPLES)) await capture(name, folder);
}

main(path.join(ROOT, 'screenshots', PLATFORMS[process.platform]), process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
