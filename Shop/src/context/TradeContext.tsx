import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TradeItem, EscrowStatus } from '../types/trade';
import { useAuth } from './AuthContext';
import * as tradeService from '../services/TradeService';

interface TradeContextType {
  trades: TradeItem[];
  loading: boolean;
  error: string | null;
  refreshTrades: () => Promise<void>;
  createTrade: (
    newTrade: tradeService.CreateTradePayload
  ) => Promise<TradeItem>;
  editTrade: (tradeId: string, updates: tradeService.EditTradePayload) => Promise<TradeItem>;
  cancelTrade: (tradeId: string) => Promise<TradeItem>;
  deleteTrade: (tradeId: string) => Promise<void>;
  fundTrade: (tradeId: string) => Promise<TradeItem>;
  buyAgainTrade: (tradeId: string, deliveryLocation?: string) => Promise<TradeItem>;
  verifyPickupCode: (tradeId: string, code: string) => Promise<TradeItem>;
  updateTradeStatus: (id: string, status: EscrowStatus) => Promise<TradeItem>;
  forceCancelTrade: (tradeId: string) => Promise<TradeItem>;
  forceReleaseTrade: (tradeId: string) => Promise<TradeItem>;
  getTradeById: (id: string) => TradeItem | undefined;
  getUserTrades: (username: string) => TradeItem[];
  totalTrades: number;
}

const TradeContext = createContext<TradeContextType | undefined>(undefined);

export function TradeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  const [trades, setTrades] = useState<TradeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshTrades = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [publicResult, mineResult] = await Promise.all([
        tradeService.fetchTrades({ limit: 50 }),
        user?.id
          ? tradeService.fetchTrades({ mine: true, limit: 50 }).catch(() => ({ items: [] }))
          : Promise.resolve({ items: [] })
      ]);
      const seen = new Set<string>();
      const merged: TradeItem[] = [];
      for (const t of [...mineResult.items, ...publicResult.items]) {
        if (seen.has(t.id)) continue;
        seen.add(t.id);
        merged.push(t);
      }
      setTrades(merged);
    } catch (e) {
      console.error(e);
      setError('Failed to load trades');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    refreshTrades();
  }, [refreshTrades, user?.username]);

  const createTrade: TradeContextType['createTrade'] = async (newTrade) => {
    const item = await tradeService.createTrade(newTrade);
    setTrades((prev) => [item, ...prev]);
    return item;
  };

  const editTrade: TradeContextType['editTrade'] = async (tradeId, updates) => {
    const updated = await tradeService.editTrade(tradeId, updates);
    setTrades((prev) => prev.map((t) => (t.id === tradeId ? updated : t)));
    return updated;
  };

  const cancelTrade: TradeContextType['cancelTrade'] = async (tradeId) => {
    const updated = await tradeService.cancelTrade(tradeId);
    setTrades((prev) => prev.map((t) => (t.id === tradeId ? updated : t)));
    return updated;
  };

  const deleteTrade: TradeContextType['deleteTrade'] = async (tradeId) => {
    await tradeService.deleteTrade(tradeId);
    setTrades((prev) => prev.filter((t) => t.id !== tradeId));
  };

  const fundTrade: TradeContextType['fundTrade'] = async (tradeId) => {
    const updated = await tradeService.fundTrade(tradeId);
    setTrades((prev) => prev.map((t) => (t.id === tradeId ? updated : t)));
    return updated;
  };

  const buyAgainTrade: TradeContextType['buyAgainTrade'] = async (tradeId, deliveryLocation) => {
    const created = await tradeService.buyAgainTrade(tradeId, deliveryLocation);
    setTrades((prev) => [created, ...prev]);
    return created;
  };

  const verifyPickupCode: TradeContextType['verifyPickupCode'] = async (tradeId, code) => {
    const updated = await tradeService.verifyPickupCode(tradeId, code);
    setTrades((prev) => prev.map((t) => (t.id === tradeId ? updated : t)));
    return updated;
  };

  const updateTradeStatus: TradeContextType['updateTradeStatus'] = async (id, status) => {
    const updated = await tradeService.updateTradeStatus(id, status);
    setTrades((prev) => prev.map((t) => (t.id === id ? updated : t)));
    return updated;
  };

  const forceCancelTrade: TradeContextType['forceCancelTrade'] = async (tradeId) => {
    const updated = await tradeService.forceCancelTrade(tradeId);
    setTrades((prev) => prev.map((t) => (t.id === tradeId ? updated : t)));
    return updated;
  };

  const forceReleaseTrade: TradeContextType['forceReleaseTrade'] = async (tradeId) => {
    const updated = await tradeService.forceReleaseTrade(tradeId);
    setTrades((prev) => prev.map((t) => (t.id === tradeId ? updated : t)));
    return updated;
  };

  const getTradeById = (id: string) => trades.find((t) => t.id === id);

  const getUserTrades = (username: string) =>
    trades.filter((t) => t.creatorUsername === username || t.buyerUsername === username);

  return (
    <TradeContext.Provider
      value={{
        trades,
        loading,
        error,
        refreshTrades,
        createTrade,
        editTrade,
        cancelTrade,
        deleteTrade,
        fundTrade,
        buyAgainTrade,
        verifyPickupCode,
        updateTradeStatus,
        forceCancelTrade,
        forceReleaseTrade,
        getTradeById,
        getUserTrades,
        totalTrades: trades.length
      }}
    >
      {children}
    </TradeContext.Provider>
  );
}

export function useTrades() {
  const context = useContext(TradeContext);
  if (!context) {
    throw new Error('useTrades must be used within a TradeProvider');
  }
  return context;
}