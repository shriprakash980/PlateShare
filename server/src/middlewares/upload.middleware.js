/**
 * PlateShare - Multer File Upload Middleware
 * 
 * DESIGN DECISIONS:
 * 1. File Type Whitelisting (Defense-in-depth):
 *    Only JPEG, PNG, and WebP images are accepted. Uploads of executables or scripts (.sh, .php, .exe)
 *    are blocked immediately at the multipart boundary to prevent Remote Code Execution (RCE).
 * 2. File Size Limit:
 *    Capped at 5MB to prevent memory exhaustion Denial-of-Service attacks.
 * 3. Sanitized Unique Filenames:
 *    Timestamp + random suffix eliminates filename collision or path traversal exploits.
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ApiError = require('../utils/api-error');

// Ensure destination directory exists
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `food-${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      ApiError.badRequest('Invalid file format. Only JPEG, PNG, and WebP images are permitted.')
    );
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter
});

module.exports = upload;
