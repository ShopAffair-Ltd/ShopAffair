import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  Users,
  Scale,
  MessageSquare,
  Search,
  Lock,
  Unlock,
  Ban,
  CheckCircle2,
  ArrowLeft,
  Star,
  Wallet,
  ArrowRightLeft,
  ArrowDownToLine,
  RefreshCw,
  Clock,
  AlertTriangle,
  LifeBuoy,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchSupportOverview,
  searchSupportUsers,
  fetchSupportUserProfile,
  applySupportUserControl,
  fetchSupportTrades,
  fetchSupportTradeDetail,
  resumeSupportPausedTrade,
  resolveDisputeRefundBuyer,
  resolveDisputeReleaseSeller,
  SupportDeskOverview,
  SupportUserSummary,
  SupportUserDetail,
  SupportTradeItem,
  SupportTradeDetail,
  UserControlAction
} from '../services/supportDeskService';
import {
  fetchAllTickets,
  replyToTicket,
  setTicketStatus,
  SupportTicket
} from '../services/supportService';

type DeskTab = 'disputes' | 'users' | 'tickets';

interface SupportDeskPortalProps {
  embedded?: boolean;
}

const formatCurrency = (val: string | number) => `₦${Number(val || 0).toLocaleString()}`;
const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export default function SupportDeskPortal({ embedded = false }: SupportDeskPortalProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<DeskTab>('disputes');
  const [overview, setOverview] = useState<SupportDeskOverview | null>(null);

  // ---- Disputes & Trades State ----
  const [tradeStatusFilter, setTradeStatusFilter] = useState<string>('DISPUTED');
  const [tradeQuery, setTradeQuery] = useState('');
  const [trades, setTrades] = useState<SupportTradeItem[]>([]);
  const [tradesLoading, setTradesLoading] = useState(false);
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [tradeDetail, setTradeDetail] = useState<SupportTradeDetail | null>(null);
  const [tradeDetailLoading, setTradeDetailLoading] = useState(false);
  const [tradeActionBusy, setTradeActionBusy] = useState(false);
  const [tradeFeedback, setTradeFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ---- Users & Controls State ----
  const [userFilter, setUserFilter] = useState<string>('all');
  const [userQuery, setUserQuery] = useState('');
  const [users, setUsers] = useState<SupportUserSummary[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetail, setUserDetail] = useState<SupportUserDetail | null>(null);
  const [userDetailLoading, setUserDetailLoading] = useState(false);
  const [userSubTab, setUserSubTab] = useState<'transactions' | 'trades' | 'reviews' | 'logs'>('transactions');
  const [controlReason, setControlReason] = useState('');
  const [controlBusy, setControlBusy] = useState<string | null>(null);
  const [controlFeedback, setControlFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ---- Support Tickets State ----
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketReply, setTicketReply] = useState('');
  const [ticketBusy, setTicketBusy] = useState(false);

  const loadOverview = useCallback(() => {
    fetchSupportOverview().then(setOverview).catch(() => {});
  }, []);

  const loadTrades = useCallback(() => {
    setTradesLoading(true);
    fetchSupportTrades({ status: tradeStatusFilter, q: tradeQuery || undefined })
      .then((res) => setTrades(res.items))
      .catch(() => setTrades([]))
      .finally(() => setTradesLoading(false));
  }, [tradeStatusFilter, tradeQuery]);

  const loadTradeDetail = useCallback((tradeId: string) => {
    setTradeDetailLoading(true);
    setTradeFeedback(null);
    fetchSupportTradeDetail(tradeId)
      .then(setTradeDetail)
      .catch(() => setTradeDetail(null))
      .finally(() => setTradeDetailLoading(false));
  }, []);

  const loadUsers = useCallback(() => {
    setUsersLoading(true);
    searchSupportUsers({
      q: userQuery || undefined,
      filter: userFilter === 'all' ? undefined : userFilter
    })
      .then((res) => setUsers(res.items))
      .catch(() => setUsers([]))
      .finally(() => setUsersLoading(false));
  }, [userQuery, userFilter]);

  const loadUserDetail = useCallback((userId: string) => {
    setUserDetailLoading(true);
    setControlFeedback(null);
    fetchSupportUserProfile(userId)
      .then(setUserDetail)
      .catch(() => setUserDetail(null))
      .finally(() => setUserDetailLoading(false));
  }, []);

  const loadTickets = useCallback(() => {
    setTicketsLoading(true);
    fetchAllTickets()
      .then((r) => setTickets(r.items))
      .catch(() => setTickets([]))
      .finally(() => setTicketsLoading(false));
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'disputes') loadTrades();
  }, [activeTab, loadTrades]);

  useEffect(() => {
    if (activeTab === 'users') loadUsers();
  }, [activeTab, loadUsers]);

  useEffect(() => {
    if (activeTab === 'tickets') loadTickets();
  }, [activeTab, loadTickets]);

  const openUserInspector = (userId: string) => {
    setActiveTab('users');
    setSelectedUserId(userId);
    loadUserDetail(userId);
  };

  const openTradeInspector = (tradeId: string) => {
    setActiveTab('disputes');
    setSelectedTradeId(tradeId);
    loadTradeDetail(tradeId);
  };

  const handleUserControl = async (action: UserControlAction) => {
    if (!userDetail) return;
    const isFreezeAction = action.startsWith('freeze_');
    if (isFreezeAction && !controlReason.trim()) {
      setControlFeedback({ type: 'error', text: 'Please enter a reason before applying a restriction.' });
      return;
    }

    setControlBusy(action);
    setControlFeedback(null);
    try {
      await applySupportUserControl(userDetail.user.id, action, controlReason.trim() || undefined);
      setControlReason('');
      setControlFeedback({ type: 'success', text: 'Account control updated successfully.' });
      loadUserDetail(userDetail.user.id);
      loadUsers();
      loadOverview();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not update user control.';
      setControlFeedback({ type: 'error', text: msg });
    } finally {
      setControlBusy(null);
    }
  };

  const handleResolveTrade = async (mode: 'refund' | 'release' | 'resume') => {
    if (!tradeDetail) return;
    setTradeActionBusy(true);
    setTradeFeedback(null);
    try {
      if (mode === 'refund') {
        await resolveDisputeRefundBuyer(tradeDetail.trade.id);
        setTradeFeedback({ type: 'success', text: 'Dispute resolved: Buyer refunded.' });
      } else if (mode === 'release') {
        await resolveDisputeReleaseSeller(tradeDetail.trade.id);
        setTradeFeedback({ type: 'success', text: 'Dispute resolved: Escrow released to seller.' });
      } else {
        await resumeSupportPausedTrade(tradeDetail.trade.id);
        setTradeFeedback({ type: 'success', text: 'Paused trade has been resumed.' });
      }
      loadTradeDetail(tradeDetail.trade.id);
      loadTrades();
      loadOverview();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to perform trade action.';
      setTradeFeedback({ type: 'error', text: msg });
    } finally {
      setTradeActionBusy(false);
    }
  };

  const handleTicketReply = async () => {
    if (!selectedTicketId || !ticketReply.trim()) return;
    setTicketBusy(true);
    try {
      await replyToTicket(selectedTicketId, ticketReply.trim());
      setTicketReply('');
      loadTickets();
    } finally {
      setTicketBusy(false);
    }
  };

  const handleTicketResolve = async () => {
    if (!selectedTicketId) return;
    setTicketBusy(true);
    try {
      await setTicketStatus(selectedTicketId, 'RESOLVED');
      loadTickets();
      loadOverview();
    } finally {
      setTicketBusy(false);
    }
  };

  const handleSignOut = () => {
    logout();
    navigate('/');
  };

  if (!user || (user.role !== 'support' && user.role !== 'admin')) {
    return null;
  }

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;

  return (
    <div className={embedded ? 'space-y-4' : 'min-h-screen bg-slate-50 text-slate-900 flex flex-col'}>
      {!embedded && (
        <header className="bg-white border-b border-purple-100 px-4 md:px-6 py-3 flex items-center justify-between shrink-0 shadow-xs">
          <div className="flex items-center gap-3">
            <img src="/Image/logo.png" alt="ShopAffair logo" className="w-8 h-8 object-contain" />
            <div>
              <span className="block text-[9px] font-black text-purple-600 uppercase tracking-widest">
                Customer Service Desk
              </span>
              <h1 className="text-sm font-black text-slate-900">Dispute & Control Panel</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] bg-purple-50 border border-purple-100 px-3 py-1 rounded-lg text-purple-800 font-bold">
              <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
              @{user.username} • Support Agent
            </span>
            <button
              onClick={handleSignOut}
              className="text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-xs"
            >
              Sign Out
            </button>
          </div>
        </header>
      )}

      <div className={embedded ? 'space-y-4' : 'flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-5'}>
        {/* Overview KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('disputes');
              setTradeStatusFilter('DISPUTED');
            }}
            className="bg-white p-3 rounded-xl border border-rose-100 text-left hover:border-rose-300 transition-colors cursor-pointer shadow-2xs"
          >
            <span className="text-[10px] font-bold uppercase text-rose-600 block">Active Disputes</span>
            <span className="text-xl font-black text-slate-900">{overview?.disputedTrades ?? 0}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('disputes');
              setTradeStatusFilter('PAUSED');
            }}
            className="bg-white p-3 rounded-xl border border-amber-100 text-left hover:border-amber-300 transition-colors cursor-pointer shadow-2xs"
          >
            <span className="text-[10px] font-bold uppercase text-amber-600 block">Paused Trades</span>
            <span className="text-xl font-black text-slate-900">{overview?.pausedTrades ?? 0}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className="bg-white p-3 rounded-xl border border-purple-100 text-left hover:border-purple-300 transition-colors cursor-pointer shadow-2xs"
          >
            <span className="text-[10px] font-bold uppercase text-purple-600 block">Open Tickets</span>
            <span className="text-xl font-black text-slate-900">{overview?.openTickets ?? 0}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('users');
              setUserFilter('frozen');
            }}
            className="bg-white p-3 rounded-xl border border-slate-200 text-left hover:border-slate-300 transition-colors cursor-pointer shadow-2xs"
          >
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Suspended Accounts</span>
            <span className="text-xl font-black text-slate-900">{overview?.frozenUsers ?? 0}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('users');
              setUserFilter('restricted');
            }}
            className="bg-white p-3 rounded-xl border border-indigo-100 text-left hover:border-indigo-300 transition-colors cursor-pointer shadow-2xs col-span-2 sm:col-span-1"
          >
            <span className="text-[10px] font-bold uppercase text-indigo-600 block">Wallet Restricted</span>
            <span className="text-xl font-black text-slate-900">{overview?.restrictedWallets ?? 0}</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('disputes')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
              activeTab === 'disputes'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            Disputes & Trades
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
              activeTab === 'users'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Users & Controls
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
              activeTab === 'tickets'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            Support Tickets
          </button>
        </div>

        {/* TAB 1: DISPUTES & TRADES */}
        {activeTab === 'disputes' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left List */}
            <div className={`lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 ${selectedTradeId ? 'hidden lg:block' : ''}`}>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={tradeQuery}
                    onChange={(e) => setTradeQuery(e.target.value)}
                    placeholder="Search trade ID, title, @username..."
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-purple-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={loadTrades}
                  className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {['DISPUTED', 'PAUSED', 'FUNDED', 'DELIVERED', 'ALL'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTradeStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer shrink-0 ${
                      tradeStatusFilter === st
                        ? 'bg-purple-100 text-purple-700 border border-purple-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
                {tradesLoading ? (
                  <p className="text-xs text-slate-400 text-center py-8">Loading trades...</p>
                ) : trades.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">No trades match this filter.</p>
                ) : (
                  trades.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedTradeId(t.id);
                        loadTradeDetail(t.id);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                        selectedTradeId === t.id
                          ? 'border-purple-500 bg-purple-50/50 shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-purple-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{t.title}</span>
                        <span
                          className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase shrink-0 ${
                            t.status === 'DISPUTED'
                              ? 'bg-rose-100 text-rose-700'
                              : t.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-700'
                              : t.status === 'REFUNDED'
                              ? 'bg-slate-200 text-slate-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate">
                          @{t.creator.username} ↔ {t.buyer ? `@${t.buyer.username}` : 'No buyer'}
                        </span>
                        <span className="font-bold text-slate-900 shrink-0">{formatCurrency(t.amount)}</span>
                      </div>
                      {t.pausedByFreeze && (
                        <span className="inline-block text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                          Paused by Freeze
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Right Case Inspector */}
            <div className={`lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 md:p-5 ${!selectedTradeId ? 'hidden lg:flex lg:items-center lg:justify-center' : ''}`}>
              {!selectedTradeId ? (
                <div className="text-center py-16 text-slate-400 space-y-2">
                  <Scale className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="text-xs font-medium">Select a trade or dispute to inspect details, transactions, and chat.</p>
                </div>
              ) : tradeDetailLoading ? (
                <p className="text-xs text-slate-400 text-center py-16">Loading case details...</p>
              ) : !tradeDetail ? (
                <p className="text-xs text-rose-500 text-center py-16">Could not load trade details.</p>
              ) : (
                <div className="space-y-5 w-full">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedTradeId(null)}
                        className="lg:hidden p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-slate-900 truncate">{tradeDetail.trade.title}</h3>
                        <p className="text-[10px] font-mono text-slate-500 truncate">ID: {tradeDetail.trade.id}</p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase shrink-0 ${
                        tradeDetail.trade.status === 'DISPUTED'
                          ? 'bg-rose-100 text-rose-700'
                          : tradeDetail.trade.status === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {tradeDetail.trade.status}
                    </span>
                  </div>

                  {tradeFeedback && (
                    <div
                      className={`p-3 rounded-xl text-xs font-semibold border ${
                        tradeFeedback.type === 'success'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {tradeFeedback.text}
                    </div>
                  )}

                  {/* Escrow & Trade Meta */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Escrow Amount</span>
                      <strong className="text-slate-900">{formatCurrency(tradeDetail.trade.amount)}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Delivery Fee</span>
                      <strong className="text-slate-900">{formatCurrency(tradeDetail.trade.deliveryFee)}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Type / Category</span>
                      <strong className="text-slate-900">{tradeDetail.trade.type} • {tradeDetail.trade.category}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Pickup Attempts</span>
                      <strong className="text-slate-900">{tradeDetail.trade.pickupAttempts}</strong>
                    </div>
                  </div>

                  {/* Parties Involved */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { label: 'Seller / Creator', party: tradeDetail.trade.creator },
                      { label: 'Buyer', party: tradeDetail.trade.buyer }
                    ].map(({ label, party }) => (
                      <div key={label} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase text-slate-400">{label}</span>
                          {party && (
                            <button
                              type="button"
                              onClick={() => openUserInspector(party.id)}
                              className="text-[10px] font-bold text-purple-600 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              Inspect Profile <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                        {party ? (
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {party.name} <span className="text-slate-500 font-mono">@{party.username}</span>
                            </p>
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                                {party.verificationStatus}
                              </span>
                              {party.isFrozen && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                                  Suspended
                                </span>
                              )}
                              {party.transfersFrozen && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                  Transfers Frozen
                                </span>
                              )}
                              {party.withdrawalsFrozen && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                  Withdrawals Frozen
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">No buyer assigned</p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Transaction History for Trade */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase text-slate-600 flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-purple-600" />
                      Trade Transaction History ({tradeDetail.trade.walletTransactions.length})
                    </h4>
                    {tradeDetail.trade.walletTransactions.length === 0 ? (
                      <p className="text-xs text-slate-400 bg-slate-50 p-3 rounded-xl">No wallet transactions recorded for this trade.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {tradeDetail.trade.walletTransactions.map((tx) => (
                          <div key={tx.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-[11px]">
                            <div>
                              <span className="font-bold text-slate-900">{tx.type}</span>
                              <span className="text-slate-500 ml-1.5">@{tx.user.username}</span>
                              <span className="block text-[10px] text-slate-400">{formatDate(tx.createdAt)}</span>
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-slate-900 block">{formatCurrency(tx.amount)}</span>
                              <span className="text-[9px] font-bold uppercase text-emerald-600">{tx.status}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Trade Chat Transcript */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase text-slate-600 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-purple-600" />
                      Trade Chat Conversation ({tradeDetail.messages.length} messages)
                    </h4>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 max-h-64 overflow-y-auto space-y-2">
                      {tradeDetail.messages.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-6">No chat messages found between these parties.</p>
                      ) : (
                        tradeDetail.messages.map((m) => {
                          const isSeller = m.sender?.id === tradeDetail.trade.creator.id;
                          return (
                            <div
                              key={m.id}
                              className={`p-2.5 rounded-xl text-xs ${
                                m.isSystem
                                  ? 'bg-amber-50 border border-amber-200 text-amber-900 text-center text-[11px]'
                                  : isSeller
                                  ? 'bg-white border border-slate-200'
                                  : 'bg-purple-50 border border-purple-100'
                              }`}
                            >
                              {!m.isSystem && (
                                <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                                  <span className="font-bold text-slate-800">
                                    @{m.sender?.username ?? 'system'}{' '}
                                    <span className="font-normal text-purple-600">
                                      ({isSeller ? 'Seller' : 'Buyer'})
                                    </span>
                                  </span>
                                  <span>{formatDate(m.createdAt)}</span>
                                </div>
                              )}
                              <p className="text-slate-800 whitespace-pre-wrap break-words">
                                {m.isDeleted ? '[Message deleted]' : m.content}
                              </p>
                              {m.attachmentName && (
                                <span className="inline-block mt-1 text-[10px] font-mono text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">
                                  Attachment: {m.attachmentName}
                                </span>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Resolution Actions */}
                  {(tradeDetail.trade.status === 'DISPUTED' ||
                    tradeDetail.trade.status === 'FUNDED' ||
                    tradeDetail.trade.pausedByFreeze) && (
                    <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-2">
                      {(tradeDetail.trade.status === 'DISPUTED' || tradeDetail.trade.status === 'FUNDED') && (
                        <>
                          <button
                            type="button"
                            disabled={tradeActionBusy}
                            onClick={() => handleResolveTrade('refund')}
                            className="flex-1 min-w-[140px] py-2.5 px-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors"
                          >
                            {tradeActionBusy ? 'Processing...' : 'Rule: Refund Buyer'}
                          </button>
                          <button
                            type="button"
                            disabled={tradeActionBusy}
                            onClick={() => handleResolveTrade('release')}
                            className="flex-1 min-w-[140px] py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors"
                          >
                            {tradeActionBusy ? 'Processing...' : 'Rule: Release to Seller'}
                          </button>
                        </>
                      )}
                      {tradeDetail.trade.pausedByFreeze && (
                        <button
                          type="button"
                          disabled={tradeActionBusy}
                          onClick={() => handleResolveTrade('resume')}
                          className="py-2.5 px-4 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors"
                        >
                          Resume Paused Trade
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: USERS & INDEPENDENT CONTROLS */}
        {activeTab === 'users' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left User Search List */}
            <div className={`lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 ${selectedUserId ? 'hidden lg:block' : ''}`}>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="Search name, @username, email, ID..."
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-purple-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={loadUsers}
                  className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {[
                  { id: 'all', label: 'All Users' },
                  { id: 'frozen', label: 'Suspended' },
                  { id: 'restricted', label: 'Wallet Restricted' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUserFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer shrink-0 ${
                      userFilter === f.id
                        ? 'bg-purple-100 text-purple-700 border border-purple-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
                {usersLoading ? (
                  <p className="text-xs text-slate-400 text-center py-8">Searching users...</p>
                ) : users.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">No users found.</p>
                ) : (
                  users.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelectedUserId(u.id);
                        loadUserDetail(u.id);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                        selectedUserId === u.id
                          ? 'border-purple-500 bg-purple-50/50 shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-purple-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-900 block truncate">{u.name}</span>
                          <span className="text-[11px] font-mono text-slate-500">@{u.username}</span>
                        </div>
                        <span className="text-xs font-bold text-slate-900 shrink-0">
                          {formatCurrency(u.walletBalance)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold uppercase">
                          {u.role}
                        </span>
                        {u.isFrozen && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                            Suspended
                          </span>
                        )}
                        {u.transfersFrozen && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            Transfers Frozen
                          </span>
                        )}
                        {u.withdrawalsFrozen && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            Withdrawals Frozen
                          </span>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Right User Profile & Independent Controls */}
            <div className={`lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 md:p-5 ${!selectedUserId ? 'hidden lg:flex lg:items-center lg:justify-center' : ''}`}>
              {!selectedUserId ? (
                <div className="text-center py-16 text-slate-400 space-y-2">
                  <Users className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="text-xs font-medium">Select a user to view their profile, reputation, history, and independent controls.</p>
                </div>
              ) : userDetailLoading ? (
                <p className="text-xs text-slate-400 text-center py-16">Loading user profile...</p>
              ) : !userDetail ? (
                <p className="text-xs text-rose-500 text-center py-16">Could not load user profile.</p>
              ) : (
                <div className="space-y-5 w-full">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedUserId(null)}
                        className="lg:hidden p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer mt-0.5"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-black text-slate-900">{userDetail.user.name}</h3>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 uppercase">
                            {userDetail.user.role}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {userDetail.user.verificationStatus}
                          </span>
                        </div>
                        <p className="text-xs font-mono text-slate-500">
                          @{userDetail.user.username} • {userDetail.user.email}
                          {userDetail.user.phoneNumber ? ` • ${userDetail.user.phoneNumber}` : ''}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Joined: {formatDate(userDetail.user.createdAt)} • Last seen: {formatDate(userDetail.user.lastSeenAt)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Stats & Wallet */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Wallet Balance</span>
                      <strong className="text-slate-900">{formatCurrency(userDetail.user.walletBalance)}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Rating & Reviews</span>
                      <strong className="text-slate-900 flex items-center gap-1">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        {userDetail.user.rating.toFixed(1)} ({userDetail.user.reviewsCount})
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Completed Trades</span>
                      <strong className="text-slate-900">
                        {userDetail.user.completedTrades ?? 0} / {userDetail.user.totalTrades ?? 0}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Bank Account</span>
                      <strong className="text-slate-900 text-[11px] block truncate">
                        {userDetail.user.withdrawalBankName
                          ? `${userDetail.user.withdrawalBankName} (${userDetail.user.withdrawalAccountNumber})`
                          : 'Not linked'}
                      </strong>
                    </div>
                  </div>

                  {/* Independent Permission Controls */}
                  <div className="p-3.5 rounded-xl border border-purple-200 bg-purple-50/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-extrabold uppercase text-purple-950">
                        Independent Account & Transaction Controls
                      </h4>
                      <span className="text-[10px] text-slate-500">Each control operates independently</span>
                    </div>

                    {controlFeedback && (
                      <div
                        className={`p-2.5 rounded-lg text-xs font-semibold border ${
                          controlFeedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {controlFeedback.text}
                      </div>
                    )}

                    <input
                      type="text"
                      value={controlReason}
                      onChange={(e) => setControlReason(e.target.value)}
                      placeholder="Enter reason for suspension / transfer freeze / withdrawal freeze..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-purple-500"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* 1. Account Suspension */}
                      <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                              <Ban className="w-3.5 h-3.5 text-rose-600" />
                              Account Access
                            </span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${userDetail.user.isFrozen ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                              {userDetail.user.isFrozen ? 'Suspended' : 'Active'}
                            </span>
                          </div>
                          {userDetail.user.isFrozen && userDetail.user.frozenReason && (
                            <p className="text-[10px] text-rose-600 mt-1">{userDetail.user.frozenReason}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={controlBusy !== null || userDetail.user.role === 'admin'}
                          onClick={() =>
                            handleUserControl(userDetail.user.isFrozen ? 'unfreeze_account' : 'freeze_account')
                          }
                          className={`w-full py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50 ${
                            userDetail.user.isFrozen
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : 'bg-rose-600 hover:bg-rose-700'
                          }`}
                        >
                          {userDetail.user.isFrozen ? 'Reinstate Account' : 'Suspend Account'}
                        </button>
                      </div>

                      {/* 2. Transfer Freeze */}
                      <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                              <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600" />
                              Transfers
                            </span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${userDetail.user.transfersFrozen ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}>
                              {userDetail.user.transfersFrozen ? 'Frozen' : 'Allowed'}
                            </span>
                          </div>
                          {userDetail.user.transfersFrozen && userDetail.user.transfersFrozenReason && (
                            <p className="text-[10px] text-amber-700 mt-1">{userDetail.user.transfersFrozenReason}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={controlBusy !== null || userDetail.user.role === 'admin'}
                          onClick={() =>
                            handleUserControl(userDetail.user.transfersFrozen ? 'unfreeze_transfers' : 'freeze_transfers')
                          }
                          className={`w-full py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50 ${
                            userDetail.user.transfersFrozen
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : 'bg-amber-600 hover:bg-amber-700'
                          }`}
                        >
                          {userDetail.user.transfersFrozen ? 'Enable Transfers' : 'Freeze Transfers'}
                        </button>
                      </div>

                      {/* 3. Withdrawal Freeze */}
                      <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                              <ArrowDownToLine className="w-3.5 h-3.5 text-amber-600" />
                              Withdrawals
                            </span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${userDetail.user.withdrawalsFrozen ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}>
                              {userDetail.user.withdrawalsFrozen ? 'Frozen' : 'Allowed'}
                            </span>
                          </div>
                          {userDetail.user.withdrawalsFrozen && userDetail.user.withdrawalsFrozenReason && (
                            <p className="text-[10px] text-amber-700 mt-1">{userDetail.user.withdrawalsFrozenReason}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={controlBusy !== null || userDetail.user.role === 'admin'}
                          onClick={() =>
                            handleUserControl(userDetail.user.withdrawalsFrozen ? 'unfreeze_withdrawals' : 'freeze_withdrawals')
                          }
                          className={`w-full py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50 ${
                            userDetail.user.withdrawalsFrozen
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : 'bg-amber-600 hover:bg-amber-700'
                          }`}
                        >
                          {userDetail.user.withdrawalsFrozen ? 'Enable Withdrawals' : 'Freeze Withdrawals'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* User History Sub-tabs */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2 overflow-x-auto no-scrollbar">
                      {[
                        { id: 'transactions', label: `Transactions (${userDetail.transactions.length})` },
                        { id: 'trades', label: `Trades (${userDetail.trades.length})` },
                        { id: 'reviews', label: `Reviews (${userDetail.reviewsReceived.length})` },
                        { id: 'logs', label: `Activity & Logs (${userDetail.auditLogs.length})` }
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setUserSubTab(t.id as typeof userSubTab)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 ${
                            userSubTab === t.id
                              ? 'bg-purple-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {userSubTab === 'transactions' && (
                      <div className="space-y-1.5 max-h-64 overflow-y-auto">
                        {userDetail.transactions.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-6">No transactions found.</p>
                        ) : (
                          userDetail.transactions.map((tx) => (
                            <div key={tx.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-[11px]">
                              <div>
                                <span className="font-bold text-slate-900">{tx.type}</span>
                                <span className="text-slate-400 ml-1.5">• {tx.provider}</span>
                                <span className="block text-[10px] text-slate-400">{formatDate(tx.createdAt)}</span>
                              </div>
                              <div className="text-right">
                                <span className="font-bold text-slate-900 block">{formatCurrency(tx.amount)}</span>
                                <span className="text-[9px] font-bold uppercase text-slate-500">{tx.status}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {userSubTab === 'trades' && (
                      <div className="space-y-1.5 max-h-64 overflow-y-auto">
                        {userDetail.trades.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-6">No trades found.</p>
                        ) : (
                          userDetail.trades.map((tr) => (
                            <div key={tr.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-[11px] gap-2">
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900 block truncate">{tr.title}</span>
                                <span className="text-[10px] text-slate-500">
                                  @{tr.creator.username} ↔ {tr.buyer ? `@${tr.buyer.username}` : 'No buyer'} • {tr.status}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-bold text-slate-900">{formatCurrency(tr.amount)}</span>
                                <button
                                  type="button"
                                  onClick={() => openTradeInspector(tr.id)}
                                  className="px-2 py-1 bg-purple-100 text-purple-700 hover:bg-purple-200 rounded font-bold text-[10px] cursor-pointer"
                                >
                                  Inspect
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {userSubTab === 'reviews' && (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {userDetail.reviewsReceived.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-6">No reviews received yet.</p>
                        ) : (
                          userDetail.reviewsReceived.map((r) => (
                            <div key={r.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-slate-800">@{r.reviewer.username}</span>
                                <span className="text-amber-500 font-bold">★ {r.rating}/5</span>
                              </div>
                              <p className="text-slate-600 text-[11px]">{r.content}</p>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {userSubTab === 'logs' && (
                      <div className="space-y-1.5 max-h-64 overflow-y-auto">
                        {userDetail.auditLogs.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-6">No support/admin logs recorded for this user.</p>
                        ) : (
                          userDetail.auditLogs.map((log) => (
                            <div key={log.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-[11px]">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-purple-700">{log.action}</span>
                                <span className="text-[10px] text-slate-400">{formatDate(log.createdAt)}</span>
                              </div>
                              <p className="text-slate-700 mt-0.5">{log.details}</p>
                              {log.actor && (
                                <span className="text-[10px] text-slate-400">By @{log.actor.username}</span>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SUPPORT TICKETS */}
        {activeTab === 'tickets' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-2 max-h-[70vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase text-slate-700">Customer Tickets</h3>
                <span className="text-[10px] text-slate-400">{tickets.length} total</span>
              </div>
              {ticketsLoading ? (
                <p className="text-xs text-slate-400 text-center py-8">Loading tickets...</p>
              ) : tickets.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No support tickets yet.</p>
              ) : (
                tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`w-full text-left p-3 rounded-xl border cursor-pointer transition-all ${
                      selectedTicketId === t.id
                        ? 'border-purple-500 bg-purple-50/50'
                        : 'border-slate-200 bg-white hover:border-purple-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-xs text-slate-900 truncate">{t.subject}</strong>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 uppercase shrink-0">
                        {t.status}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 block mt-0.5">@{t.user.username}</span>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 md:p-5">
              {selectedTicket ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">{selectedTicket.subject}</h3>
                      <p className="text-xs text-slate-500 mt-1">{selectedTicket.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('users');
                        setUserFilter('all');
                        setSelectedUserId(null);
                        setUserQuery(selectedTicket.user.username);
                      }}
                      className="text-[11px] font-bold text-purple-600 hover:underline shrink-0 cursor-pointer"
                    >
                      Inspect @{selectedTicket.user.username}
                    </button>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {selectedTicket.replies.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">No replies yet.</p>
                    ) : (
                      selectedTicket.replies.map((r) => (
                        <div
                          key={r.id}
                          className={`p-2.5 rounded-xl text-xs ${
                            r.isAdminReply
                              ? 'bg-purple-100/70 text-purple-950 ml-4'
                              : 'bg-white border border-slate-200 text-slate-800 mr-4'
                          }`}
                        >
                          <span className="font-mono text-[10px] block text-slate-500 mb-0.5">
                            {r.isAdminReply ? 'Support Agent' : `@${r.author?.username}`}
                          </span>
                          {r.content}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="flex gap-2">
                    <input
                      value={ticketReply}
                      onChange={(e) => setTicketReply(e.target.value)}
                      placeholder="Type your response..."
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-purple-500"
                    />
                    <button
                      type="button"
                      disabled={ticketBusy || !ticketReply.trim()}
                      onClick={handleTicketReply}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Reply
                    </button>
                    {selectedTicket.status !== 'RESOLVED' && (
                      <button
                        type="button"
                        disabled={ticketBusy}
                        onClick={handleTicketResolve}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-16 text-slate-400 space-y-2">
                  <LifeBuoy className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="text-xs">Select a support ticket to view details and reply.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
