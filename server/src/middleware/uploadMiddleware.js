import { mkdirSync } from 'node:fs';
import { readFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';

const uploadDirectory = fileURLToPath(new URL('../../uploads/', import.meta.url));
const extensionsByMimeType = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};
const formatsByMimeType = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp'
};

mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDirectory,
  filename: (_req, file, callback) => {
    callback(null, `${randomUUID()}${extensionsByMimeType[file.mimetype]}`);
  }
});

export const uploadImages = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, callback) => {
    if (!extensionsByMimeType[file.mimetype]) {
      const error = new Error('Images must be JPEG, PNG, or WEBP.');
      error.statusCode = 400;
      callback(error);
      return;
    }
    callback(null, true);
  }
}).array('images', 3);

async function removeFiles(files) {
  await Promise.all(files.map(async file => {
    try {
      await unlink(file.path);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }));
}

export async function validateImageFiles(files) {
  await Promise.all(files.map(async file => {
    let metadata;
    try {
      const contents = await readFile(file.path);
      const image = sharp(contents, { limitInputPixels: 40_000_000, failOn: 'error' });
      metadata = await image.metadata();
      if (metadata.format !== formatsByMimeType[file.mimetype]) {
        const error = new Error('Image content does not match its file type.');
        error.statusCode = 400;
        throw error;
      }
      await image.stats();
    } catch (error) {
      if (error.statusCode) throw error;
      const invalidImage = new Error('The uploaded file is not a valid supported image.');
      invalidImage.statusCode = 400;
      throw invalidImage;
    }
  }));
}

export function validateUploadedImages(req, _res, next) {
  validateImageFiles(req.files || [])
    .then(() => next())
    .catch(async error => {
      try {
        await removeFiles(req.files || []);
      } catch (cleanupError) {
        console.error('Failed to remove invalid uploaded image files.', cleanupError);
      }
      next(error);
    });
}
