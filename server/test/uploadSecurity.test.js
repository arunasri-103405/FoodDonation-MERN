import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { validateImageFiles } from '../src/middleware/uploadMiddleware.js';
import { errorHandler } from '../src/middleware/errorMiddleware.js';

async function withUploadedBuffer(buffer, mimeType, run) {
  const directory = await mkdtemp(join(tmpdir(), 'food-upload-test-'));
  const path = join(directory, 'upload');
  await writeFile(path, buffer);
  try {
    await run({ path, mimetype: mimeType });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('accepts a decodable WEBP image with a matching declared MIME type', async () => {
  const buffer = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#315d3d' } })
    .webp()
    .toBuffer();
  await withUploadedBuffer(buffer, 'image/webp', async file => {
    await validateImageFiles([file]);
  });
});

test('rejects image bytes that do not match the declared MIME type', async () => {
  const buffer = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#315d3d' } })
    .png()
    .toBuffer();
  await withUploadedBuffer(buffer, 'image/jpeg', async file => {
    await assert.rejects(validateImageFiles([file]), /does not match its file type/);
  });
});

test('rejects corrupt image content even when the declared type is supported', async () => {
  await withUploadedBuffer(Buffer.from('not an image'), 'image/png', async file => {
    await assert.rejects(validateImageFiles([file]), /not a valid supported image/);
  });
});

test('hides unexpected 500 error details in production', () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  try {
    errorHandler(new Error('private filesystem path'), {}, response, () => {});
    assert.equal(response.statusCode, 500);
    assert.deepEqual(response.body, { message: 'Internal server error.' });
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});

test('preserves useful client errors in production', () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  try {
    errorHandler(Object.assign(new Error('Unsupported image type.'), { statusCode: 400 }), {}, response, () => {});
    assert.equal(response.statusCode, 400);
    assert.deepEqual(response.body, { message: 'Unsupported image type.' });
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});
