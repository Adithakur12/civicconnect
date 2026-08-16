import { Router } from 'express';
import { requestOtp, verifyOtp, me } from '../controllers/authController.js';
import { authRequired } from '../middleware/auth.js';

const router = Router();

router.post('/otp/request', requestOtp);
router.post('/otp/verify', verifyOtp);
router.get('/me', authRequired, me);

export default router;
