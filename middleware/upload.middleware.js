import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.mov'];
const IMAGE_MAX_SIZE = 30 * 1024 * 1024; // 30MB
const VIDEO_MAX_SIZE = 4 * 1024 * 1024 * 1024; // 4GB

const fileFilter = (_req, file, cb) => {
  const ext = '.' + file.originalname.split('.').pop().toLowerCase();
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype) || !ALLOWED_EXTENSIONS.includes(ext)) {
    return cb(new AppError('Invalid file type. Only JPG, PNG, MP4, MOV are allowed.', 400), false);
  }
  cb(null, true);
};

const storage = multer.memoryStorage();

export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: { fileSize: VIDEO_MAX_SIZE },
}).single('creative');

export const validateUpload = (req, _res, next) => {
  if (!req.file) return next(new AppError('No file uploaded.', 400));

  const isVideo = req.file.mimetype.startsWith('video/');
  const isImage = req.file.mimetype.startsWith('image/');

  if (isImage && req.file.size > IMAGE_MAX_SIZE) {
    return next(new AppError('Image file too large. Max size is 30MB.', 400));
  }
  if (isVideo && req.file.size > VIDEO_MAX_SIZE) {
    return next(new AppError('Video file too large. Max size is 4GB.', 400));
  }

  req.fileType = isVideo ? 'video' : 'image';
  next();
};
