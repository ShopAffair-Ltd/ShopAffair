import React, { useEffect, useState, useCallback } from 'react';
import {
  fetchAllUsers,
  AdminDirectoryUser,
  fetchPendingKyc,
  approveKyc,
  rejectKyc,
  KycUser,
  updateUserRole
} from '../../services/adminService';
import {
  applySupportUserControl,
  fetchSupportUserProfile,
  SupportUserDetail,
  UserControlAction
} from '../../services/supportDeskService';

export const UsersTab: React.FC = () => {
  // ---- Full Registered Users Directory ----
  const [users, setUsers] = useState<AdminDirectoryUser[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetail, setUserDetail] = useState<SupportUserDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [controlReason, setControlReason] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ---- KYC Verification Queue ----
  const [pendingUsers, setPendingUsers] = useState<KycUser[]>([]);
  const [loadingKyc, setLoadingKyc] = useState(true);
  const [selectedKycUser, setSelectedKycUser] = useState<KycUser | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);

  const loadUsers = useCallback(() => {
    setLoadingUsers(true);
    fetchAllUsers({
      q: searchQuery || undefined,
      role: roleFilter === 'all' ? undefined : roleFilter,
      status: statusFilter === 'all' ? undefined : statusFilter,
      limit: 50
    })
      .then((res) => {
        setUsers(res.items);
        setTotalUsers(res.pagination.total);
      })
      .catch(() => {
        setUsers([]);
        setTotalUsers(0);
      })
      .finally(() => setLoadingUsers(false));
  }, [searchQuery, roleFilter, statusFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const loadUserDetail = useCallback((userId: string) => {
    setSelectedUserId(userId);
    setLoadingDetail(true);
    setActionFeedback(null);
    fetchSupportUserProfile(userId)
      .then(setUserDetail)
      .catch(() => setUserDetail(null))
      .finally(() => setLoadingDetail(false));
  }, []);

  const loadKyc = () => {
    setLoadingKyc(true);
    fetchPendingKyc()
      .then(setPendingUsers)
      .catch(() => setPendingUsers([]))
      .finally(() => setLoadingKyc(false));
  };
  useEffect(() => {
    loadKyc();
  }, []);

  const handleControl = async (userId: string, action: UserControlAction) => {
    if (action.startsWith('freeze_') && !controlReason.trim()) {
      setActionFeedback({ type: 'error', text: 'Please enter a reason before applying a freeze or suspension.' });
      return;
    }
    setActionBusy(action);
    setActionFeedback(null);
    try {
      await applySupportUserControl(userId, action, controlReason.trim() || undefined);
      setControlReason('');
      setActionFeedback({ type: 'success', text: 'User control updated.' });
      loadUserDetail(userId);
      loadUsers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Action failed.';
      setActionFeedback({ type: 'error', text: msg });
    } finally {
      setActionBusy(null);
    }
  };

  const handleRoleChange = async (userId: string, newRole: 'buyer' | 'seller' | 'support') => {
    setActionBusy('role');
    setActionFeedback(null);
    try {
      await updateUserRole(userId, newRole);
      setActionFeedback({ type: 'success', text: `Role updated to ${newRole}.` });
      loadUserDetail(userId);
      loadUsers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Could not update role.';
      setActionFeedback({ type: 'error', text: msg });
    } finally {
      setActionBusy(null);
    }
  };

  const onApproveUser = async (userId: string) => {
    await approveKyc(userId).catch(() => {});
    setPendingUsers((prev) => prev.filter((u) => u.id !== userId));
    loadUsers();
  };

  const onRejectUser = async (userId: string, reason: string) => {
    await rejectKyc(userId, reason).catch(() => {});
    setPendingUsers((prev) => prev.filter((u) => u.id !== userId));
    loadUsers();
  };

  return (
    <div className="space-y-4">
      {/* FULL REGISTERED USERS DIRECTORY & CONTROLS */}
      <div className="bg-[#020617] p-5 rounded-2xl border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-xs font-bold uppercase text-white">All Registered Users ({totalUsers})</h3>
            <span className="text-[10px] text-slate-400">
              Click any user to inspect their sales, trades, wallet, and apply independent controls
            </span>
          </div>
          <button
            type="button"
            onClick={loadUsers}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-[10px] rounded cursor-pointer"
          >
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, @username, email, or user ID..."
            className="flex-1 min-w-[200px] px-3 py-2 bg-slate-950 border border-slate-800 rounded text-xs text-white focus:outline-none focus:border-purple-500"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-2.5 py-2 bg-slate-950 border border-slate-800 rounded text-xs text-white focus:outline-none"
          >
            <option value="all">All Roles</option>
            <option value="buyer">Buyers</option>
            <option value="seller">Sellers</option>
            <option value="support">Support Agents</option>
            <option value="admin">Admins</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-2 bg-slate-950 border border-slate-800 rounded text-xs text-white focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="verified">KYC Verified</option>
            <option value="frozen">Suspended</option>
            <option value="restricted">Wallet Restricted</option>
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Users List */}
          <div className="lg:col-span-6 space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {loadingUsers ? (
              <p className="text-[11px] text-slate-500 text-center py-8">Loading users...</p>
            ) : users.length === 0 ? (
              <p className="text-[11px] text-slate-500 text-center py-8">No users match your search/filters.</p>
            ) : (
              users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => loadUserDetail(u.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    selectedUserId === u.id
                      ? 'border-purple-500 bg-purple-950/20'
                      : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="text-xs text-white block truncate">
                        {u.name || 'Unnamed'}{' '}
                        <span className="text-slate-400 font-mono font-normal">@{u.username}</span>
                      </strong>
                      <span className="text-[10px] text-slate-400 block truncate">{u.email}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-emerald-400 block">
                        ₦{Number(u.walletBalance || 0).toLocaleString()}
                      </span>
                      <span className="text-[9px] text-slate-400 font-mono">
                        {u.completedTrades ?? 0} trades • {u.totalSales} sales
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded uppercase bg-purple-500/15 text-purple-300">
                      {u.role}
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                      {u.verificationStatus}
                    </span>
                    {u.isPro && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                        {u.storePlan || 'PRO'}
                      </span>
                    )}
                    {u.isFrozen && (
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                        SUSPENDED
                      </span>
                    )}
                    {u.transfersFrozen && (
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                        TRANSFERS FROZEN
                      </span>
                    )}
                    {u.withdrawalsFrozen && (
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                        WITHDRAWALS FROZEN
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Selected User Inspector & Controls */}
          <div className="lg:col-span-6 bg-slate-900/40 p-4 rounded-xl border border-slate-800">
            {!selectedUserId ? (
              <div className="text-center py-16 text-slate-500 text-xs">
                Select any user on the left to view their full profile, sales, transactions, and controls.
              </div>
            ) : loadingDetail ? (
              <div className="text-center py-16 text-slate-500 text-xs">Loading user profile...</div>
            ) : !userDetail ? (
              <div className="text-center py-16 text-rose-400 text-xs">Could not load user profile.</div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
                  <div className="min-w-0">
                    <strong className="text-sm text-white block truncate">{userDetail.user.name}</strong>
                    <span className="text-[11px] font-mono text-slate-400 block truncate">
                      @{userDetail.user.username} • {userDetail.user.email}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 block mt-0.5">ID: {userDetail.user.id}</span>
                  </div>
                  {userDetail.user.role !== 'admin' && (
                    <select
                      value={userDetail.user.role}
                      disabled={actionBusy !== null}
                      onChange={(e) => handleRoleChange(userDetail.user.id, e.target.value as 'buyer' | 'seller' | 'support')}
                      className="px-2 py-1 bg-slate-950 border border-slate-700 rounded text-[11px] text-white font-bold cursor-pointer"
                    >
                      <option value="buyer">Role: Buyer</option>
                      <option value="seller">Role: Seller</option>
                      <option value="support">Role: Support Agent</option>
                    </select>
                  )}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
                    <span className="text-[9px] text-slate-400 uppercase block">Wallet Balance</span>
                    <strong className="text-xs text-emerald-400">
                      ₦{Number(userDetail.user.walletBalance || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
                    <span className="text-[9px] text-slate-400 uppercase block">Sales / Trades</span>
                    <strong className="text-xs text-white">
                      {userDetail.user.totalSales} sales • {userDetail.user.completedTrades ?? 0} trades
                    </strong>
                  </div>
                  <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
                    <span className="text-[9px] text-slate-400 uppercase block">Rating</span>
                    <strong className="text-xs text-amber-400">
                      ★ {userDetail.user.rating.toFixed(1)} ({userDetail.user.reviewsCount})
                    </strong>
                  </div>
                </div>

                {actionFeedback && (
                  <div
                    className={`p-2 rounded-lg text-[11px] font-semibold border ${
                      actionFeedback.type === 'success'
                        ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800'
                        : 'bg-rose-950/40 text-rose-300 border-rose-800'
                    }`}
                  >
                    {actionFeedback.text}
                  </div>
                )}

                {/* Independent Controls */}
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={controlReason}
                    onChange={(e) => setControlReason(e.target.value)}
                    placeholder="Reason (required for suspending / freezing)..."
                    className="w-full px-2.5 py-2 bg-slate-950 border border-slate-800 rounded text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={actionBusy !== null || userDetail.user.role === 'admin'}
                      onClick={() =>
                        handleControl(
                          userDetail.user.id,
                          userDetail.user.isFrozen ? 'unfreeze_account' : 'freeze_account'
                        )
                      }
                      className={`py-2 px-2 rounded font-bold text-[10px] text-white cursor-pointer disabled:opacity-50 ${
                        userDetail.user.isFrozen ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                      }`}
                    >
                      {userDetail.user.isFrozen ? 'Reinstate Account' : 'Suspend Account'}
                    </button>

                    <button
                      type="button"
                      disabled={actionBusy !== null || userDetail.user.role === 'admin'}
                      onClick={() =>
                        handleControl(
                          userDetail.user.id,
                          userDetail.user.transfersFrozen ? 'unfreeze_transfers' : 'freeze_transfers'
                        )
                      }
                      className={`py-2 px-2 rounded font-bold text-[10px] text-white cursor-pointer disabled:opacity-50 ${
                        userDetail.user.transfersFrozen
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-amber-600 hover:bg-amber-700'
                      }`}
                    >
                      {userDetail.user.transfersFrozen ? 'Enable Transfers' : 'Freeze Transfers'}
                    </button>

                    <button
                      type="button"
                      disabled={actionBusy !== null || userDetail.user.role === 'admin'}
                      onClick={() =>
                        handleControl(
                          userDetail.user.id,
                          userDetail.user.withdrawalsFrozen ? 'unfreeze_withdrawals' : 'freeze_withdrawals'
                        )
                      }
                      className={`py-2 px-2 rounded font-bold text-[10px] text-white cursor-pointer disabled:opacity-50 ${
                        userDetail.user.withdrawalsFrozen
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-amber-600 hover:bg-amber-700'
                      }`}
                    >
                      {userDetail.user.withdrawalsFrozen ? 'Enable Withdrawals' : 'Freeze Withdrawals'}
                    </button>
                  </div>
                </div>

                {/* Recent Transactions */}
                <div className="space-y-1.5 border-t border-slate-800 pt-2">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Recent Transactions ({userDetail.transactions.length})
                  </span>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {userDetail.transactions.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No wallet transactions yet.</p>
                    ) : (
                      userDetail.transactions.slice(0, 8).map((tx) => (
                        <div key={tx.id} className="flex justify-between items-center text-[10px] p-2 bg-slate-950/60 rounded border border-slate-800">
                          <span className="text-slate-300 font-mono">{tx.type}</span>
                          <span className="text-white font-bold">
                            ₦{Number(tx.amount).toLocaleString()} ({tx.status})
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KYC verification queue */}
      <div className="bg-[#020617] p-5 rounded-2xl border border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-xs font-bold uppercase text-white">KYC Document Verification Queue</h3>
          <span className="text-[10px] text-slate-400 font-mono">{pendingUsers.length} pending reviews</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1 space-y-2">
            {loadingKyc ? (
              <p className="text-xs text-slate-500 text-center py-6">Loading...</p>
            ) : pendingUsers.length > 0 ? (
              pendingUsers.map((u) => (
                <div
                  key={u.id}
                  onClick={() => {
                    setSelectedKycUser(u);
                    setShowRejectForm(false);
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition-all text-left space-y-1 ${
                    selectedKycUser?.id === u.id ? 'border-purple-600 bg-purple-950/10' : 'border-slate-800 bg-slate-900/60'
                  }`}
                >
                  <div className="flex justify-between items-center text-xs font-bold text-white">
                    <span>{u.name}</span>
                    <span className="text-[10px] text-purple-400 font-mono">@{u.username}</span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono">Doc: {u.verificationDocumentName || 'National ID'}</p>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-slate-500 text-xs">Zero pending verification documents.</div>
            )}
          </div>

          <div className="lg:col-span-2 bg-slate-900/40 p-4 rounded-xl border border-slate-800">
            {selectedKycUser ? (
              <div className="space-y-4 text-left text-xs">
                <div className="flex justify-between items-start border-b border-slate-800 pb-3">
                  <div>
                    <h4 className="font-bold text-white text-sm">{selectedKycUser.name}</h4>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {selectedKycUser.email} • @{selectedKycUser.username}
                    </p>
                  </div>
                  <span className="bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[10px] px-2 py-0.5 rounded font-bold uppercase">
                    Pending Review
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div className="p-2.5 bg-slate-950/50 rounded-lg border border-slate-800">
                    <span className="text-slate-500 block uppercase text-[9px] font-bold">Phone</span>
                    <span className="text-slate-200 font-mono">{selectedKycUser.phoneNumber || '—'}</span>
                  </div>
                  <div className="p-2.5 bg-slate-950/50 rounded-lg border border-slate-800">
                    <span className="text-slate-500 block uppercase text-[9px] font-bold">Bank Account</span>
                    <span className="text-slate-200 font-mono">
                      {selectedKycUser.bankName ? `${selectedKycUser.bankName} • ${selectedKycUser.accountNumber}` : 'Not linked'}
                    </span>
                  </div>
                </div>

                {!showRejectForm ? (
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => {
                        onApproveUser(selectedKycUser.id);
                        setSelectedKycUser(null);
                      }}
                      className="flex-1 py-2 bg-green-600 hover:bg-green-700 text-white font-bold text-xs rounded-lg cursor-pointer transition-colors"
                    >
                      Approve KYC Verification
                    </button>
                    <button
                      onClick={() => setShowRejectForm(true)}
                      className="flex-1 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/30 font-bold text-xs rounded-lg cursor-pointer transition-colors"
                    >
                      Reject with Reason
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 p-3 bg-red-950/20 border border-red-900/40 rounded-lg">
                    <label className="text-[10px] font-bold text-red-400 block uppercase">Reason for Rejection</label>
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="e.g., Mismatched document spelling"
                      className="w-full px-2 py-1.5 bg-slate-950 border border-slate-800 rounded text-xs focus:outline-none focus:border-red-500 text-white"
                    />
                    <div className="flex gap-1">
                      <button
                        onClick={() => {
                          if (rejectionReason.trim()) {
                            onRejectUser(selectedKycUser.id, rejectionReason);
                            setSelectedKycUser(null);
                            setShowRejectForm(false);
                            setRejectionReason('');
                          }
                        }}
                        className="flex-1 py-1.5 bg-red-600 text-white font-bold text-[10px] rounded cursor-pointer"
                      >
                        Submit Reject
                      </button>
                      <button
                        onClick={() => setShowRejectForm(false)}
                        className="px-2 py-1.5 bg-slate-800 text-slate-300 font-bold text-[10px] rounded cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-500 text-[11px]">
                Select a user queue item to inspect bank identity credentials.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
