import { api } from './api';

export interface SupportDeskOverview {
  disputedTrades: number;
  pausedTrades: number;
  openTickets: number;
  frozenUsers: number;
  restrictedWallets: number;
}

export interface SupportUserSummary {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'buyer' | 'seller' | 'support' | 'admin';
  verificationStatus: string;
  isFrozen: boolean;
  frozenReason: string | null;
  transfersFrozen: boolean;
  transfersFrozenReason: string | null;
  withdrawalsFrozen: boolean;
  withdrawalsFrozenReason: string | null;
  walletBalance: string | number;
  rating: number;
  reviewsCount: number;
  totalSales: number;
  totalTrades: number | null;
  completedTrades: number | null;
  createdAt: string;
  lastSeenAt: string | null;
}

export interface SupportUserDetail {
  user: SupportUserSummary & {
    tempId: string;
    phoneNumber: string | null;
    emailVerified: boolean;
    frozenAt: string | null;
    frozenBy: { username: string } | null;
    promoBalance: string | number;
    isPro: boolean;
    storePlan: string | null;
    storeName: string | null;
    storeCategory: string | null;
    location: string | null;
    bio: string | null;
    withdrawalBankName: string | null;
    withdrawalAccountName: string | null;
    withdrawalAccountNumber: string | null;
    completionRate: number | null;
  };
  transactions: Array<{
    id: string;
    type: string;
    provider: string;
    amount: string | number;
    status: string;
    reference: string | null;
    tradeId: string | null;
    createdAt: string;
  }>;
  trades: Array<{
    id: string;
    title: string;
    amount: string | number;
    deliveryFee: string | number;
    status: string;
    type: string;
    pausedByFreeze: boolean;
    createdAt: string;
    creator: { id: string; username: string; name: string };
    buyer: { id: string; username: string; name: string } | null;
  }>;
  reviewsReceived: Array<{
    id: string;
    rating: number;
    content: string;
    createdAt: string;
    reviewer: { id: string; username: string; name: string };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    details: string;
    createdAt: string;
    actor: { username: string; role: string } | null;
  }>;
  tickets: Array<{
    id: string;
    subject: string;
    status: string;
    createdAt: string;
  }>;
}

export type UserControlAction =
  | 'freeze_account'
  | 'unfreeze_account'
  | 'freeze_transfers'
  | 'unfreeze_transfers'
  | 'freeze_withdrawals'
  | 'unfreeze_withdrawals';

export interface SupportTradeParty {
  id: string;
  username: string;
  name: string;
  email?: string;
  phoneNumber?: string | null;
  verificationStatus: string;
  isFrozen: boolean;
  transfersFrozen: boolean;
  withdrawalsFrozen: boolean;
  rating?: number;
  reviewsCount?: number;
  totalTrades?: number | null;
  completedTrades?: number | null;
}

export interface SupportTradeItem {
  id: string;
  title: string;
  amount: string | number;
  deliveryFee: string | number;
  status: string;
  type: string;
  category: string;
  description: string | null;
  pickupAttempts: number;
  pausedByFreeze: boolean;
  createdAt: string;
  updatedAt: string;
  creator: SupportTradeParty;
  buyer: SupportTradeParty | null;
}

export interface SupportTradeDetail {
  trade: SupportTradeItem & {
    walletTransactions: Array<{
      id: string;
      type: string;
      provider: string;
      amount: string | number;
      status: string;
      reference: string | null;
      createdAt: string;
      user: { id: string; username: string; name: string };
    }>;
  };
  chatRooms: Array<{ id: string; type: string; associatedTradeId: string | null }>;
  messages: Array<{
    id: string;
    chatRoomId: string;
    content: string;
    attachmentName: string | null;
    isSystem: boolean;
    isDeleted: boolean;
    createdAt: string;
    sender: { id: string; username: string; name: string } | null;
  }>;
}

export const fetchSupportOverview = async (): Promise<SupportDeskOverview> => {
  const { data } = await api.get<SupportDeskOverview>('/support-desk/overview');
  return data;
};

export const searchSupportUsers = async (params: {
  q?: string;
  filter?: string;
  page?: number;
  limit?: number;
}) => {
  const { data } = await api.get<{
    items: SupportUserSummary[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>('/support-desk/users', { params });
  return data;
};

export const fetchSupportUserProfile = async (userId: string): Promise<SupportUserDetail> => {
  const { data } = await api.get<SupportUserDetail>(`/support-desk/users/${userId}`);
  return data;
};

export const applySupportUserControl = async (
  userId: string,
  action: UserControlAction,
  reason?: string
) => {
  const { data } = await api.post(`/support-desk/users/${userId}/controls`, { action, reason });
  return data;
};

export const fetchSupportTrades = async (params: {
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}) => {
  const { data } = await api.get<{
    items: SupportTradeItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>('/support-desk/trades', { params });
  return data;
};

export const fetchSupportTradeDetail = async (tradeId: string): Promise<SupportTradeDetail> => {
  const { data } = await api.get<SupportTradeDetail>(`/support-desk/trades/${tradeId}`);
  return data;
};

export const resumeSupportPausedTrade = async (tradeId: string) => {
  const { data } = await api.post(`/support-desk/trades/${tradeId}/resume`);
  return data;
};

export const resolveDisputeRefundBuyer = async (tradeId: string) => {
  const { data } = await api.post(`/trades/${tradeId}/force-cancel`);
  return data;
};

export const resolveDisputeReleaseSeller = async (tradeId: string) => {
  const { data } = await api.post(`/trades/${tradeId}/force-release`);
  return data;
};
