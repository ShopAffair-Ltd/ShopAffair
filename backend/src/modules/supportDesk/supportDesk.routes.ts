import { Router } from 'express';
import { requireAuth, requireSupportOrAdmin } from '../../middleware/auth.middleware';
import {
  overview,
  listUsers,
  getUserProfile,
  controlUser,
  listTrades,
  getTradeDetail,
  resumePausedTrade
} from './supportDesk.controller';

const router = Router();

router.use(requireAuth, requireSupportOrAdmin);

router.get('/overview', overview);
router.get('/users', listUsers);
router.get('/users/:userId', getUserProfile);
router.post('/users/:userId/controls', controlUser);
router.get('/trades', listTrades);
router.get('/trades/:tradeId', getTradeDetail);
router.post('/trades/:tradeId/resume', resumePausedTrade);

export default router;
