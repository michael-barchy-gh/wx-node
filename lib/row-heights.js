'use strict';

function checkHeight(height) {
    if (!Number.isInteger(height) || 1 > height) throw new RangeError('A row height must be a positive integer');
    return height;
}

/** The same height for all the rows. */
class FixedHeights {
    constructor(count, height) {
        this.count = count;
        this.height = checkHeight(height);
    }

    offsetOf(index) {
        return index * this.height;
    }

    indexAt(offset) {
        return Math.max(0, Math.min(this.count - 1, Math.floor(offset / this.height)));
    }
}

/** Heights given by a function of the index. */
class ComputedHeights {
    #offsets;

    constructor(count, heightOf) {
        this.count = count;
        this.#offsets = new Float64Array(count + 1);
        for (let i = 0; count > i; i++) this.#offsets[i + 1] = this.#offsets[i] + checkHeight(heightOf(i));
    }

    offsetOf(index) {
        return this.#offsets[index];
    }

    indexAt(offset) {
        let low = 0;
        let high = Math.max(0, this.count - 1);
        while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (this.#offsets[middle] <= offset) low = middle;
            else high = middle - 1;
        }
        return low;
    }
}

/** Heights estimated, then corrected one by one: a Fenwick tree keeps each operation in O(log count). */
class MeasuredHeights {
    #heights;
    #tree;
    #highestBit;

    /** The heights already in `previous` are kept. */
    constructor(count, estimate, previous) {
        this.count = count;
        this.#heights = new Float64Array(count).fill(estimate);
        if (previous) this.#heights.set(previous.#heights.subarray(0, count));
        this.#tree = new Float64Array(count + 1);
        this.#tree.set(this.#heights, 1);
        for (let i = 1; count >= i; i++) {
            const parent = i + (i & -i);
            if (count >= parent) this.#tree[parent] += this.#tree[i];
        }
        this.#highestBit = 0 === count ? 0 : 2 ** Math.floor(Math.log2(count));
    }

    offsetOf(index) {
        let sum = 0;
        for (let i = index; 0 < i; i -= i & -i) sum += this.#tree[i];
        return sum;
    }

    indexAt(offset) {
        let index = 0;
        let rest = offset;
        for (let bit = this.#highestBit; 1 <= bit; bit /= 2) {
            const next = index + bit;
            if (this.count >= next && this.#tree[next] <= rest) {
                index = next;
                rest -= this.#tree[next];
            }
        }
        return Math.max(0, Math.min(this.count - 1, index));
    }

    set(index, height) {
        const change = height - this.#heights[index];
        if (0 === change) return;
        this.#heights[index] = height;
        for (let i = index + 1; this.count >= i; i += i & -i) this.#tree[i] += change;
    }
}

module.exports = { FixedHeights, ComputedHeights, MeasuredHeights, checkHeight };
