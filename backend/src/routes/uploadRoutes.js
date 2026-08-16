import { Router } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { authRequired } from '../middleware/auth.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const configured =
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET;

if (configured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

router.post('/', authRequired, upload.single('photo'), async (req, res) => {
  try {
    if (!req.file && !req.body.dataUrl) {
      return res.status(400).json({ error: 'No photo provided' });
    }

    // Prefer data URL from Live Scan / AR capture
    if (req.body.dataUrl && typeof req.body.dataUrl === 'string') {
      if (configured && req.body.dataUrl.startsWith('data:')) {
        const result = await cloudinary.uploader.upload(req.body.dataUrl, {
          folder: 'civicconnect',
        });
        return res.json({ url: result.secure_url, provider: 'cloudinary' });
      }
      return res.json({ url: req.body.dataUrl, provider: 'inline' });
    }

    if (configured) {
      const b64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      const result = await cloudinary.uploader.upload(b64, { folder: 'civicconnect' });
      return res.json({ url: result.secure_url, provider: 'cloudinary' });
    }

    // Free-tier fallback: return inline data URL (fine for hackathon demos)
    const dataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    return res.json({
      url: dataUrl,
      provider: 'inline',
      note: 'Cloudinary not configured — using inline data URL',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

export default router;
