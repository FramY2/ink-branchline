import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import { compareStories } from '../src/compare.js';

const maxBytes = 8 * 1024 * 1024;
function readInput(file, kind) {
  let fd;
  try {
    fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK);
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new Error('a regular file is required');
    if (stat.size > maxBytes) throw new Error('file exceeds the 8 MiB limit');
    if (!stat.size) throw new Error('file is empty');

    // Keep the advertised cap even if an editor replaces a file mid-read.
    const data = Buffer.alloc(stat.size + 1);
    let used = 0;
    while (used < data.length) {
      const n = readSync(fd, data, used, data.length - used, null);
      if (!n) break;
      used += n;
    }
    if (used !== stat.size) throw new Error('file changed while reading. Please retry');
    return new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, used));
  } catch (error) {
    throw new Error(
      'Cannot read ' + kind + ' file ' + JSON.stringify(file) + ' (' + error.message + ').',
    );
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

try {
  const { before, after, save, options } = workerData;
  const report = compareStories({
    before: readInput(before, 'before'),
    after: readInput(after, 'after'),
    ...(save === undefined ? {} : { save: readInput(save, 'save') }),
    options,
  });
  parentPort.postMessage({ report });
} catch (error) {
  parentPort.postMessage({ error: error.message || 'The comparison could not be completed.' });
}
