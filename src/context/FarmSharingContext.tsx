import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { PUBLIC_APP_URL } from '../utils/appWebUrl';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../utils/googleAuth';

export interface SharedFarm {
  ownerId: string;
  farmName: string;
  plan: 'lifetime' | 'pro';
  periodEndMillis: number;
}

interface Member { userId: string; email: string }
interface Invitation { id: string; email: string; expiresAt: number }
interface SharingState { farms: SharedFarm[]; members: Member[]; invitations: Invitation[] }
interface FarmSharingContextValue extends SharingState {
  userId: string | null;
  available: boolean;
  selectedFarm: SharedFarm | null;
  invitationToken: string | null;
  error: string | null;
  refresh: () => Promise<void>;
  selectFarm: (ownerId: string | null) => void;
  invite: (email: string) => Promise<string>;
  accept: () => Promise<void>;
  removeMember: (userId: string) => Promise<void>;
  revokeInvitation: (id: string) => Promise<void>;
}

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || (Capacitor.isNativePlatform() ? 'https://qklabs.us' : '')
).replace(/\/$/, '');
const INVITATION_KEY = 'qk_pending_farm_invitation';
const cacheKey = (uid: string) => `qk_shared_farms__${uid}`;
const selectedKey = (uid: string) => `qk_selected_farm__${uid}`;
const emptyState: SharingState = { farms: [], members: [], invitations: [] };
const SharingContext = createContext<FarmSharingContextValue | null>(null);

function isSharedFarm(value: unknown): value is SharedFarm {
  if (!value || typeof value !== 'object') return false;
  const farm = value as Record<string, unknown>;
  return typeof farm.ownerId === 'string' && typeof farm.farmName === 'string' &&
    (farm.plan === 'lifetime' || farm.plan === 'pro') && typeof farm.periodEndMillis === 'number';
}

function isMember(value: unknown): value is Member {
  if (!value || typeof value !== 'object') return false;
  const member = value as Record<string, unknown>;
  return typeof member.userId === 'string' && typeof member.email === 'string';
}

function isInvitation(value: unknown): value is Invitation {
  if (!value || typeof value !== 'object') return false;
  const invitation = value as Record<string, unknown>;
  return typeof invitation.id === 'string' && typeof invitation.email === 'string' &&
    typeof invitation.expiresAt === 'number';
}

function parseState(value: unknown): SharingState {
  if (!value || typeof value !== 'object') throw new Error('Invalid shared farm response.');
  const data = value as Record<string, unknown>;
  if (!Array.isArray(data.farms) || !data.farms.every(isSharedFarm) ||
      !Array.isArray(data.members) || !data.members.every(isMember) ||
      !Array.isArray(data.invitations) || !data.invitations.every(isInvitation)) {
    throw new Error('Invalid shared farm response.');
  }
  return { farms: data.farms, members: data.members, invitations: data.invitations };
}

async function request(path: string, method = 'GET', body?: object): Promise<unknown> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google to manage shared farms.');
  const token = await user.getIdToken();
  const response = await fetch(`${API_BASE_URL}/api/farm-sharing${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
      ? data.error : `Farm sharing returned HTTP ${response.status}.`;
    const error = new Error(message);
    if (response.status === 403 && message === 'Farm sharing is not available yet.') error.name = 'SharingDisabled';
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

function readInvitation(): string | null {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const token = hash.get('farmInvite');
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
    sessionStorage.setItem(INVITATION_KEY, token);
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    return token;
  }
  return sessionStorage.getItem(INVITATION_KEY);
}

export const FarmSharingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userId, setUserId] = useState<string | null>(auth.currentUser?.uid ?? null);
  const [data, setData] = useState<SharingState>(emptyState);
  const [available, setAvailable] = useState(false);
  const [selectedFarm, setSelectedFarm] = useState<SharedFarm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invitationToken, setInvitationToken] = useState<string | null>(() => readInvitation());
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    const id = ++requestId.current;
    try {
      const state = parseState(await request(''));
      if (requestId.current !== id || auth.currentUser?.uid !== user.uid) return;
      setAvailable(true);
      setError(null);
      setData(state);
      localStorage.setItem(cacheKey(user.uid), JSON.stringify(state.farms));
      const chosen = localStorage.getItem(selectedKey(user.uid));
      setSelectedFarm(state.farms.find((farm) => farm.ownerId === chosen) ?? null);
    } catch (caught) {
      if (requestId.current !== id || auth.currentUser?.uid !== user.uid) return;
      if (caught instanceof Error && caught.name === 'SharingDisabled') {
        setAvailable(false);
        setData(emptyState);
        setSelectedFarm(null);
        return;
      }
      if (!navigator.onLine) {
        try {
          const cached: unknown = JSON.parse(localStorage.getItem(cacheKey(user.uid)) || '[]');
          if (!Array.isArray(cached) || !cached.every(isSharedFarm)) throw new Error('Invalid shared farm cache.');
          setData({ ...emptyState, farms: cached });
          setAvailable(cached.length > 0);
          const chosen = localStorage.getItem(selectedKey(user.uid));
          setSelectedFarm(cached.find((farm) => farm.ownerId === chosen) ?? null);
          setError('Offline: shared farm access will be checked when you reconnect.');
          return;
        } catch (cacheError) {
          console.error('Could not load shared farm cache:', cacheError);
        }
      }
      console.error('Could not load shared farms:', caught);
      setAvailable(false);
      setData(emptyState);
      setSelectedFarm(null);
      setError('Shared farms could not be verified. Reconnect and try again.');
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, (user) => {
    requestId.current++;
    setUserId(user?.uid ?? null);
    setData(emptyState);
    setSelectedFarm(null);
    setAvailable(false);
    setError(null);
    if (user) void refresh();
  }), [refresh]);

  useEffect(() => {
    const onOnline = () => { void refresh(); };
    window.addEventListener('online', onOnline);
    const interval = window.setInterval(() => { if (navigator.onLine) void refresh(); }, 30_000);
    return () => { window.removeEventListener('online', onOnline); window.clearInterval(interval); };
  }, [refresh]);

  const selectFarm = (ownerId: string | null) => {
    if (!userId) throw new Error('Sign in with Google to select a farm.');
    const farm = ownerId ? data.farms.find((entry) => entry.ownerId === ownerId) : null;
    if (ownerId && !farm) throw new Error('This farm is no longer available.');
    if (farm) localStorage.setItem(selectedKey(userId), farm.ownerId);
    else localStorage.removeItem(selectedKey(userId));
    setSelectedFarm(farm ?? null);
  };
  const invite = async (email: string) => {
    const result = await request('/invitations', 'POST', { email });
    if (!result || typeof result !== 'object' || !('token' in result) || typeof result.token !== 'string') {
      throw new Error('The invitation service returned an invalid response.');
    }
    await refresh();
    return `${PUBLIC_APP_URL}#farmInvite=${encodeURIComponent(result.token)}`;
  };
  const accept = async () => {
    if (!invitationToken) throw new Error('No invitation is available.');
    await request('/accept', 'POST', { token: invitationToken });
    sessionStorage.removeItem(INVITATION_KEY);
    setInvitationToken(null);
    await refresh();
  };
  const removeMember = async (uid: string) => {
    await request(`/members/${encodeURIComponent(uid)}`, 'DELETE');
    await refresh();
  };
  const revokeInvitation = async (id: string) => {
    await request(`/invitations/${encodeURIComponent(id)}`, 'DELETE');
    await refresh();
  };

  return <SharingContext.Provider value={{
    ...data, userId, available, selectedFarm, invitationToken, error,
    refresh, selectFarm, invite, accept, removeMember, revokeInvitation,
  }}>{children}</SharingContext.Provider>;
};

export function useFarmSharing() {
  const context = useContext(SharingContext);
  if (!context) throw new Error('FarmSharingProvider is required.');
  return context;
}
