import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createImageCache } from './image-cache.mjs';

test('変換結果と変換不要の判定を再利用し、入力や設定が変わったら再変換する', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'image-cache-test-'));
    try {
        const generator = path.join(root, 'generator.mjs');
        await writeFile(generator, 'generator v1');
        const original = Buffer.from('original');
        const unchanged = Buffer.from('no conversion needed');
        const output = Buffer.from('converted');
        let conversions = 0;
        const convert = async input => {
            conversions++;
            return input.equals(unchanged) ? null : output;
        };
        const cache = await createImageCache('test-images', generator, { sharp: 'v1' }, root);
        assert.deepEqual(await cache(original, convert, 'wide'), output);
        assert.equal(await cache(unchanged, convert), null);

        const restored = await createImageCache('test-images', generator, { sharp: 'v1' }, root);
        assert.deepEqual(await restored(original, convert, 'wide'), output);
        assert.equal(await restored(unchanged, convert), null);
        assert.equal(conversions, 2);

        await restored(original, convert, 'narrow');
        await restored(Buffer.from('updated image'), convert, 'wide');
        await writeFile(generator, 'generator v2');
        const updated = await createImageCache('test-images', generator, { sharp: 'v1' }, root);
        await updated(original, convert, 'wide');
        const upgraded = await createImageCache('test-images', generator, { sharp: 'v2' }, root);
        await upgraded(original, convert, 'wide');
        assert.equal(conversions, 6);
    } finally {
        await rm(root, { recursive: true, force: true });
    }
});
