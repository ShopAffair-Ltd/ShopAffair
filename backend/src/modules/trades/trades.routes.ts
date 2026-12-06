import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { create, update, cancel, remove, list, getOne, fund, buyAgain, verifyPickup, updateStatus, forceCancel, forceRelease } from './trades.controller';
import { requireAuth, optionalAuth } from '../../middleware/auth.middleware';
import { requireRole } from '../../middleware/role.middleware';

const router = Router();

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please slow down' }
});

const pickupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many pickup verification attempts, please slow down' }
});

router.get('/', optionalAuth, list);
router.get('/:id', optionalAuth, getOne);

router.post('/', requireAuth, writeLimiter, create);
router.patch('/:id', requireAuth, writeLimiter, update);
router.post('/:id/cancel', requireAuth, writeLimiter, cancel);
router.delete('/:id', requireAuth, writeLimiter, remove);
router.post('/:id/fund', requireAuth, writeLimiter, fund);
router.post('/:id/buy-again', requireAuth, writeLimiter, buyAgain);
router.post('/:id/verify-pickup', requireAuth, pickupLimiter, verifyPickup);
router.patch('/:id/status', requireAuth, writeLimiter, updateStatus);
router.post('/:id/force-cancel', requireAuth, requireRole('admin', 'support'), forceCancel);
router.post('/:id/force-release', requireAuth, requireRole('admin', 'support'), forceRelease);

export default router;