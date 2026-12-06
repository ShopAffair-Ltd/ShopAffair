import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { ApiError } from '../../utils/ApiError';
import { userControlSchema } from './supportDesk.validation';
import {
  getSupportDeskOverview,
  searchUsersForSupport,
  getSupportUserProfile,
  applyUserControl,
  listTradesForSupport,
  getTradeDetailForSupport,
  resumePausedTradeForSupport
} from './supportDesk.service';

const requireActor = (req: Request) => {
  if (!req.user) {
    throw new ApiError(401, 'Not authenticated');
  }
  return req.user;
};

export const overview = asyncHandler(async (_req: Request, res: Response) => {
  const data = await getSupportDeskOverview();
  res.status(200).json(data);
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const filter = typeof req.query.filter === 'string' ? req.query.filter : undefined;
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const data = await searchUsersForSupport({ q, filter, page, limit });
  res.status(200).json(data);
});

export const getUserProfile = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.params.userId as string;
  const data = await getSupportUserProfile(userId);
  res.status(200).json(data);
});

export const controlUser = asyncHandler(async (req: Request, res: Response) => {
  const actor = requireActor(req);
  const userId = req.params.userId as string;
  const input = userControlSchema.parse(req.body);
  const user = await applyUserControl(userId, actor.id, input);
  res.status(200).json({ user });
});

export const listTrades = asyncHandler(async (req: Request, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : 'DISPUTED';
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 25);
  const data = await listTradesForSupport({ status, q, page, limit });
  res.status(200).json(data);
});

export const getTradeDetail = asyncHandler(async (req: Request, res: Response) => {
  const tradeId = req.params.tradeId as string;
  const data = await getTradeDetailForSupport(tradeId);
  res.status(200).json(data);
});

export const resumePausedTrade = asyncHandler(async (req: Request, res: Response) => {
  const actor = requireActor(req);
  const tradeId = req.params.tradeId as string;
  const trade = await resumePausedTradeForSupport(tradeId, actor.id);
  res.status(200).json({ trade });
});
