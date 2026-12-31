import { it, expect } from 'vitest';
import { buildProjectZipBlob } from './zip';

it.each(['../outside.ts', 'a/../../b', 'a\\..\\b', 'C:\\file', 'a//b', ''])(
  'rejects unsafe generated archive path %s', async path => {
    await expect(buildProjectZipBlob([{ path, content: 'text' }])).rejects.toThrow('unsafe or duplicate');
  }
);

it('rejects two outputs that normalize to the same archive path', async () => {
  const files = ['/source/main.ts', 'source\\main.ts'].map(path => ({ path, content: 'text' }));
  await expect(buildProjectZipBlob(files)).rejects.toThrow('duplicate');
});
