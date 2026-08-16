import { Router } from 'express';
import {
  createComplaint,
  listComplaints,
  getComplaint,
  updateComplaintStatus,
  submitFeedback,
  upvoteComplaint,
  mapComplaints,
  officerRoute,
  liveStats,
  transparency,
  leaderboard,
} from '../controllers/complaintController.js';
import { authRequired, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/stats/live', liveStats);
router.get('/stats/transparency', transparency);
router.get('/stats/leaderboard', leaderboard);
router.get('/map', mapComplaints);

router.use(authRequired);

router.post('/', createComplaint);
router.get('/', listComplaints);
router.get('/route/optimize', requireRole('officer', 'admin'), officerRoute);
router.get('/:id', getComplaint);
router.patch('/:id/status', requireRole('officer', 'admin'), updateComplaintStatus);
router.post('/:id/feedback', submitFeedback);
router.post('/:id/upvote', upvoteComplaint);

export default router;
