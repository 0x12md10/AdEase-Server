import cloudinary from '../config/cloudinary.js';
import { AppError } from '../utils/AppError.js';

export const uploadCreative = async (fileBuffer, fileType, folder = 'adease/creatives') => {
  return new Promise((resolve, reject) => {
    const resourceType = fileType === 'video' ? 'video' : 'image';
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        transformation:
          fileType === 'image'
            ? [{ quality: 'auto', fetch_format: 'auto' }]
            : undefined,
      },
      (error, result) => {
        if (error) return reject(new AppError(`Cloudinary upload failed: ${error.message}`, 500));
        resolve(result);
      }
    );
    uploadStream.end(fileBuffer);
  });
};

export const generateThumbnail = async (publicId, resourceType = 'image') => {
  if (resourceType === 'video') {
    return cloudinary.url(publicId, {
      resource_type: 'video',
      transformation: [{ width: 400, height: 400, crop: 'fill', format: 'jpg' }],
    });
  }
  return cloudinary.url(publicId, {
    transformation: [{ width: 400, height: 400, crop: 'fill' }],
  });
};

export const deleteCreative = async (publicId, resourceType = 'image') => {
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
};
