'use client';

import { useState, useCallback, useEffect } from 'react';
import { usePrivy } from '@privy-io/react-auth';

export function useWallet() {
  const { ready, authenticated, login, logout, getAccessToken } = usePrivy();

  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchWalletInfo = useCallback(async () => {
    if (!authenticated) return;
    try {
      const token = await getAccessToken();
      const res = await fetch('/api/wallet', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAddress(data.address);
        setBalance(data.balance);
      }
    } catch {}
  }, [authenticated, getAccessToken]);

  useEffect(() => {
    if (authenticated) fetchWalletInfo();
    else {
      setAddress(null);
      setBalance(null);
    }
  }, [authenticated, fetchWalletInfo]);

  const connect = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await login();
    } catch (e: any) {
      setError(e?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }, [login]);

  const disconnect = useCallback(async () => {
    await logout();
    setAddress(null);
    setBalance(null);
  }, [logout]);

  const callApi = useCallback(
    async (endpoint: string, body: Record<string, unknown>) => {
      const token = await getAccessToken();
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'API error');
      return data as { hash: string };
    },
    [getAccessToken],
  );

  const createPoll = useCallback(
    (categoryFelt: string, selfScore: number, stakeStrk: string) =>
      callApi('/api/create-poll', { categoryFelt, selfScore, stakeStrk }),
    [callApi],
  );

  const submitRating = useCallback(
    (pollId: string, score: number) => callApi('/api/submit-rating', { pollId, score }),
    [callApi],
  );

  const closePoll = useCallback(
    (pollId: string) => callApi('/api/close-poll', { pollId }),
    [callApi],
  );

  const refreshBalance = useCallback(() => fetchWalletInfo(), [fetchWalletInfo]);

  return {
    isReady: ready,
    isConnected: authenticated,
    address,
    balance,
    connecting: loading,
    error,
    connect,
    disconnect,
    createPoll,
    submitRating,
    closePoll,
    refreshBalance,
  };
}
