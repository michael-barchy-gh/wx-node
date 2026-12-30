'use strict';
const path = require('node:path');
const { isMainThread } = require('node:worker_threads');

if (!isMainThread) throw new Error('wx-node can only be used from the main thread');

module.exports = require('pkg-prebuilds')(path.join(__dirname, '..'), require('../binding-options'));
