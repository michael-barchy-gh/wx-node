'use strict';
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const FOLDER = 'prebuilds';
const SOURCES = ['src', 'cmake', 'CMakeLists.txt', 'binding-options.js', 'scripts/build.js', 'package-lock.json'];

function git(...args) {
    return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

/** Whether what the binaries are made from differs between two commits. */
function haveSourcesChanged(from, to) {
    const { status } = spawnSync('git', ['diff', '--quiet', from, to, '--', ...SOURCES], { stdio: 'inherit' });
    if (1 < status || null === status) throw new Error(`Could not compare ${from} and ${to}`);
    return 1 === status;
}

function list(folder) {
    return fs.existsSync(folder) ? fs.readdirSync(folder) : [];
}

/**
 * Commits and pushes the binaries of the platforms which have none, or an outdated one. An outdated binary without
 * replacement is removed, so that the module is built from source instead.
 * @param built The folder of the new binaries, one folder per platform
 * @param commit The commit they were built from
 * @param branch The branch to update, which must be checked out with its history
 */
function publish(built, commit, branch) {
    if (haveSourcesChanged(commit, 'HEAD')) {
        console.log(`${branch} has newer sources: their own build will publish the binaries`);
        return;
    }
    const isCurrent = (platform) => {
        const last = git('log', '-1', '--format=%H', '--', `${FOLDER}/${platform}`);
        return '' !== last && !haveSourcesChanged(last, 'HEAD');
    };
    const current = list(FOLDER).filter(isCurrent);
    for (const platform of list(FOLDER)) {
        if (!current.includes(platform)) fs.rmSync(path.join(FOLDER, platform), { recursive: true });
    }
    for (const platform of list(built)) {
        if (current.includes(platform)) continue;
        fs.cpSync(path.join(built, platform), path.join(FOLDER, platform), { recursive: true });
    }
    if (0 === list(FOLDER).length && '' === git('ls-files', FOLDER)) return;
    git('add', '--force', '--all', FOLDER);
    if ('' === git('diff', '--cached', '--name-only')) {
        console.log('The binaries are already up to date');
        return;
    }
    git('commit', '--message', 'Update the prebuilt binaries');
    git('push', 'origin', `HEAD:${branch}`);
    console.log(git('show', '--stat', '--format=%h %s'));
}

publish(...process.argv.slice(2));
