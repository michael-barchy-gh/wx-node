'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');

const MAX_LENGTH = 3500;
const MAP_FILE = 'build/Release/wx_node.map';

function annotate(title, text) {
    const escaped = text.replaceAll('%', '%25').replaceAll('\r', '').replaceAll('\n', '%0A');
    console.log(`::error title=${title}::${escaped}`);
}

/** The function of the addon at this offset, from the map written by the linker. */
function findFunction(offset) {
    if (!fs.existsSync(MAP_FILE)) return 'unknown function';
    const map = fs.readFileSync(MAP_FILE, 'utf8');
    const base = parseInt(/Preferred load address is ([0-9a-f]+)/i.exec(map)[1], 16);
    let found = null;
    for (const [, name, address] of map.matchAll(/^ [0-9a-f]{4}:[0-9a-f]{8}\s+(\S+)\s+([0-9a-f]{16})/gim)) {
        const start = parseInt(address, 16) - base;
        if (offset >= start && (!found || found.start < start)) found = { name, start };
    }
    return found ? `${found.name} + 0x${(offset - found.start).toString(16)}` : 'unknown function';
}

/** The crash of node in the event log of Windows since this time, in milliseconds. */
function readCrash(since) {
    const command =
        'Start-Sleep 3; ' +
        `$since = [DateTimeOffset]::FromUnixTimeMilliseconds(${since}).LocalDateTime; ` +
        "Get-WinEvent -FilterHashtable @{LogName='Application';Id=1000;StartTime=$since} -ErrorAction SilentlyContinue | " +
        "Where-Object { $_.Message -match 'node.exe' } | Select-Object -First 1 | ForEach-Object { " +
        "'module=' + $_.Properties[3].Value; 'code=' + $_.Properties[6].Value; 'offset=' + $_.Properties[7].Value }";
    const { stdout } = spawnSync('powershell', ['-NoProfile', '-Command', command], { encoding: 'utf8' });
    const { module, code, offset } = Object.fromEntries(stdout.split(/\r?\n/).map((line) => line.split('=')));
    if (!module) return 'No crash in the event log';
    const place = 'wx_node.node' === module ? `, ${findFunction(parseInt(offset, 16))}` : '';
    return `Crash ${code} in ${module} at ${offset}${place}`;
}

/** Runs again a test file whose process has stopped, to tell where. */
function explain(file) {
    const since = Date.now();
    const { status, signal, stdout, stderr } = spawnSync(process.execPath, [file], {
        encoding: 'utf8',
        timeout: 60000,
    });
    const results = stdout.split('\n').filter((line) => /^(not )?ok |^# (Subtest|Error)/.test(line));
    const code = null === status ? signal : `0x${(status >>> 0).toString(16)}`;
    const crash = 'win32' === process.platform && 0 !== status ? readCrash(since) : '';
    annotate(`Alone: ${file}`, [`Exit code ${code}`, crash, ...results, stderr].join('\n').slice(0, MAX_LENGTH));
}

const log = fs.readFileSync(process.argv[2], 'utf8');
const start = log.indexOf('failing tests:');
annotate('Failing tests', 0 > start ? log.slice(-MAX_LENGTH) : log.slice(start, start + MAX_LENGTH));
const stopped = 0 > start ? [] : log.slice(start).matchAll(/^test at (.+):1:1\r?$/gm);
for (const file of new Set([...stopped].map(([, name]) => name))) explain(file);
