import { Router } from 'express';
import {
  getNotificationHistory,
  registerDeviceToken,
  sendNotification,
} from '../controllers/notificationController.js';

const router = Router();

router.post('/register-token', registerDeviceToken);
router.post('/send', sendNotification);
router.get('/history', getNotificationHistory);

export default router;
