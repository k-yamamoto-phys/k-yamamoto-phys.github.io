import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

// 元画像、変換処理、エンコーダーが同じなら前回の結果を使う。
export async function createImageCache(name, generator, versions, cacheRoot) {
    const directory = path.join(cacheRoot, name);
    const generatorHash = createHash('sha256')
        .update(await readFile(new URL(import.meta.url)))
        .update(await readFile(generator))
        .update(JSON.stringify(versions))
        .digest('hex');

    return async (input, convert, options = '') => {
        const key = createHash('sha256').update(generatorHash).update(options).update('\0').update(input).digest('hex');
        const file = path.join(directory, key);
        try {
            const cached = await readFile(file);
            // サイズが縮まなかった画像なども、再処理しないよう空ファイルで記録する。
            return cached.length ? cached : null;
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
        }

        const output = await convert(input);
        await mkdir(directory, { recursive: true });
        const temporary = `${file}.${randomUUID()}.tmp`;
        try {
            await writeFile(temporary, output ?? Buffer.alloc(0));
            await rename(temporary, file);
        } finally {
            await rm(temporary, { force: true });
        }
        return output;
    };
}
