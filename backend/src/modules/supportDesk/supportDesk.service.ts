import { prisma } from '../../config/db';
import { ApiError } from '../../utils/ApiError';
import { notify } from '../notifications/notifications.service';
import { createAuditLog, freezeUser, unfreezeUser, resumeTrade } from '../admin/admin.service';
import type { UserControlInput } from './supportDesk.validation';
import { Prisma } from '../../generated/prisma/client.js';

export const getSupportDeskOverview = async () => {
  const [disputedTrades, pausedTrades, openTickets, frozenUsers, restrictedWallets] = await Promise.all([
    prisma.trade.count({ where: { status: 'DISPUTED' } }),
    prisma.trade.count({ where: { pausedByFreeze: true } }),
    prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
    prisma.user.count({ where: { isFrozen: true } }),
    prisma.user.count({
      where: {
        OR: [{ transfersFrozen: true }, { withdrawalsFrozen: true }]
      }
    })
  ]);

  return {
    disputedTrades,
    pausedTrades,
    openTickets,
    frozenUsers,
    restrictedWallets
  };
};

export const searchUsersForSupport = async (params: {
  q?: string;
  filter?: string;
  page?: number;
  limit?: number;
}) => {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 20));
  const q = params.q?.trim();

  const where: Prisma.UserWhereInput = {
    isDraft: false
  };

  if (q) {
    where.OR = [
      { username: { contains: q, mode: 'insensitive' } },
      { name: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { id: { equals: q } }
    ];
  }

  if (params.filter === 'frozen') {
    where.isFrozen = true;
  } else if (params.filter === 'restricted') {
    where.OR = [
      ...(where.OR ? [] : []),
      { transfersFrozen: true },
      { withdrawalsFrozen: true }
    ];
    if (q) {
      where.AND = [
        {
          OR: [
            { username: { contains: q, mode: 'insensitive' } },
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            { id: { equals: q } }
          ]
        },
        { OR: [{ transfersFrozen: true }, { withdrawalsFrozen: true }] }
      ];
      delete where.OR;
    }
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        role: true,
        verificationStatus: true,
        isFrozen: true,
        frozenReason: true,
        transfersFrozen: true,
        transfersFrozenReason: true,
        withdrawalsFrozen: true,
        withdrawalsFrozenReason: true,
        walletBalance: true,
        rating: true,
        reviewsCount: true,
        totalSales: true,
        totalTrades: true,
        completedTrades: true,
        createdAt: true,
        lastSeenAt: true
      }
    }),
    prisma.user.count({ where })
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
  };
};

export const getSupportUserProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      tempId: true,
      name: true,
      username: true,
      email: true,
      phoneNumber: true,
      role: true,
      verificationStatus: true,
      emailVerified: true,
      isFrozen: true,
      frozenReason: true,
      frozenAt: true,
      frozenBy: { select: { username: true } },
      transfersFrozen: true,
      transfersFrozenReason: true,
      withdrawalsFrozen: true,
      withdrawalsFrozenReason: true,
      walletBalance: true,
      promoBalance: true,
      isPro: true,
      storePlan: true,
      storeName: true,
      storeCategory: true,
      location: true,
      bio: true,
      withdrawalBankName: true,
      withdrawalAccountName: true,
      withdrawalAccountNumber: true,
      rating: true,
      reviewsCount: true,
      totalSales: true,
      totalTrades: true,
      completedTrades: true,
      completionRate: true,
      createdAt: true,
      lastSeenAt: true
    }
  });

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const [transactions, trades, reviewsReceived, auditLogs, tickets] = await Promise.all([
    prisma.walletTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 40,
      select: {
        id: true,
        type: true,
        provider: true,
        amount: true,
        status: true,
        reference: true,
        tradeId: true,
        createdAt: true
      }
    }),
    prisma.trade.findMany({
      where: { OR: [{ creatorId: userId }, { buyerId: userId }] },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        title: true,
        amount: true,
        deliveryFee: true,
        status: true,
        type: true,
        pausedByFreeze: true,
        createdAt: true,
        creator: { select: { id: true, username: true, name: true } },
        buyer: { select: { id: true, username: true, name: true } }
      }
    }),
    prisma.review.findMany({
      where: { sellerId: userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        rating: true,
        content: true,
        createdAt: true,
        reviewer: { select: { id: true, username: true, name: true } }
      }
    }),
    prisma.auditLog.findMany({
      where: { targetUserId: userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        actor: { select: { username: true, role: true } }
      }
    }),
    prisma.supportTicket.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: {
        id: true,
        subject: true,
        status: true,
        createdAt: true
      }
    })
  ]);

  return {
    user,
    transactions,
    trades,
    reviewsReceived,
    auditLogs,
    tickets
  };
};

export const applyUserControl = async (
  targetUserId: string,
  actorId: string,
  input: UserControlInput
) => {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) {
    throw new ApiError(404, 'User not found');
  }
  if (target.role === 'admin') {
    throw new ApiError(403, 'Cannot modify restrictions on an admin account');
  }

  const reason = input.reason?.trim() || 'Action taken by Customer Support';

  switch (input.action) {
    case 'freeze_account': {
      if (!input.reason?.trim()) {
        throw new ApiError(400, 'A reason is required to suspend an account');
      }
      const updated = await freezeUser(targetUserId, actorId, reason);
      await createAuditLog(actorId, 'SUPPORT_FREEZE_ACCOUNT', `Account suspended: ${reason}`, targetUserId);
      return updated;
    }

    case 'unfreeze_account': {
      const updated = await unfreezeUser(targetUserId, actorId);
      await createAuditLog(actorId, 'SUPPORT_UNFREEZE_ACCOUNT', 'Account reinstated by Customer Support', targetUserId);
      return updated;
    }

    case 'freeze_transfers': {
      if (target.transfersFrozen) {
        throw new ApiError(409, 'Transfers are already frozen for this user');
      }
      const updated = await prisma.user.update({
        where: { id: targetUserId },
        data: { transfersFrozen: true, transfersFrozenReason: reason }
      });
      await createAuditLog(actorId, 'SUPPORT_FREEZE_TRANSFERS', `Wallet transfers frozen: ${reason}`, targetUserId);
      await notify({
        userId: targetUserId,
        title: 'Wallet transfers frozen',
        message: `Your wallet transfer option has been temporarily frozen. Reason: ${reason}`,
        type: 'WARNING'
      });
      return updated;
    }

    case 'unfreeze_transfers': {
      if (!target.transfersFrozen) {
        throw new ApiError(409, 'Transfers are not frozen for this user');
      }
      const updated = await prisma.user.update({
        where: { id: targetUserId },
        data: { transfersFrozen: false, transfersFrozenReason: null }
      });
      await createAuditLog(actorId, 'SUPPORT_UNFREEZE_TRANSFERS', 'Wallet transfers re-enabled', targetUserId);
      await notify({
        userId: targetUserId,
        title: 'Wallet transfers enabled',
        message: 'Your wallet transfer option has been re-enabled by Customer Support.',
        type: 'SUCCESS'
      });
      return updated;
    }

    case 'freeze_withdrawals': {
      if (target.withdrawalsFrozen) {
        throw new ApiError(409, 'Withdrawals are already frozen for this user');
      }
      const updated = await prisma.user.update({
        where: { id: targetUserId },
        data: { withdrawalsFrozen: true, withdrawalsFrozenReason: reason }
      });
      await createAuditLog(actorId, 'SUPPORT_FREEZE_WITHDRAWALS', `Withdrawals frozen: ${reason}`, targetUserId);
      await notify({
        userId: targetUserId,
        title: 'Withdrawals frozen',
        message: `Your withdrawal option has been temporarily frozen. Reason: ${reason}`,
        type: 'WARNING'
      });
      return updated;
    }

    case 'unfreeze_withdrawals': {
      if (!target.withdrawalsFrozen) {
        throw new ApiError(409, 'Withdrawals are not frozen for this user');
      }
      const updated = await prisma.user.update({
        where: { id: targetUserId },
        data: { withdrawalsFrozen: false, withdrawalsFrozenReason: null }
      });
      await createAuditLog(actorId, 'SUPPORT_UNFREEZE_WITHDRAWALS', 'Withdrawals re-enabled', targetUserId);
      await notify({
        userId: targetUserId,
        title: 'Withdrawals enabled',
        message: 'Your withdrawal option has been re-enabled by Customer Support.',
        type: 'SUCCESS'
      });
      return updated;
    }
  }
};

export const listTradesForSupport = async (params: {
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}) => {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 25));
  const q = params.q?.trim();

  const where: Prisma.TradeWhereInput = {};

  if (params.status && params.status !== 'ALL') {
    if (params.status === 'PAUSED') {
      where.pausedByFreeze = true;
    } else {
      where.status = params.status as Prisma.EnumEscrowStatusFilter['equals'];
    }
  }

  if (q) {
    where.OR = [
      { id: { equals: q } },
      { title: { contains: q, mode: 'insensitive' } },
      { creator: { username: { contains: q, mode: 'insensitive' } } },
      { buyer: { username: { contains: q, mode: 'insensitive' } } }
    ];
  }

  const [items, total] = await Promise.all([
    prisma.trade.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { updatedAt: 'desc' },
      include: {
        creator: {
          select: { id: true, username: true, name: true, isFrozen: true, transfersFrozen: true, withdrawalsFrozen: true, verificationStatus: true }
        },
        buyer: {
          select: { id: true, username: true, name: true, isFrozen: true, transfersFrozen: true, withdrawalsFrozen: true, verificationStatus: true }
        }
      }
    }),
    prisma.trade.count({ where })
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
  };
};

export const getTradeDetailForSupport = async (tradeId: string) => {
  const trade = await prisma.trade.findUnique({
    where: { id: tradeId },
    include: {
      creator: {
        select: {
          id: true, username: true, name: true, email: true, phoneNumber: true,
          verificationStatus: true, isFrozen: true, transfersFrozen: true, withdrawalsFrozen: true,
          rating: true, reviewsCount: true, totalTrades: true, completedTrades: true
        }
      },
      buyer: {
        select: {
          id: true, username: true, name: true, email: true, phoneNumber: true,
          verificationStatus: true, isFrozen: true, transfersFrozen: true, withdrawalsFrozen: true,
          rating: true, reviewsCount: true, totalTrades: true, completedTrades: true
        }
      },
      walletTransactions: {
        orderBy: { createdAt: 'asc' },
        include: {
          user: { select: { id: true, username: true, name: true } }
        }
      }
    }
  });

  if (!trade) {
    throw new ApiError(404, 'Trade not found');
  }

  // Gather chat messages from:
  // 1) Any ChatRoom directly linked to this trade (associatedTradeId)
  // 2) Any DIRECT ChatRoom between creatorId and buyerId (where escrow discussions typically happen)
  const roomWhere: Prisma.ChatRoomWhereInput[] = [{ associatedTradeId: trade.id }];
  if (trade.buyerId) {
    roomWhere.push({
      type: 'DIRECT',
      OR: [
        { initiatorId: trade.creatorId, participantId: trade.buyerId },
        { initiatorId: trade.buyerId, participantId: trade.creatorId }
      ]
    });
  }

  const rooms = await prisma.chatRoom.findMany({
    where: { OR: roomWhere },
    select: { id: true, type: true, associatedTradeId: true }
  });

  const roomIds = rooms.map((r) => r.id);

  const messages = roomIds.length > 0
    ? await prisma.chatMessage.findMany({
        where: { chatRoomId: { in: roomIds } },
        orderBy: { createdAt: 'asc' },
        take: 200,
        include: {
          sender: { select: { id: true, username: true, name: true } }
        }
      })
    : [];

  return {
    trade,
    chatRooms: rooms,
    messages
  };
};

export const resumePausedTradeForSupport = async (tradeId: string, actorId: string) => {
  const updated = await resumeTrade(tradeId);
  await createAuditLog(actorId, 'SUPPORT_RESUME_TRADE', `Resumed paused trade ${tradeId}`, updated.creatorId);
  return updated;
};
