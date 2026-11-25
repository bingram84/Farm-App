/**
 * Google Account Login & Profile Component for QK Farm Management
 * Allows each user to log in with their own Google account or manage their farm operator profile.
 */

import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { auth, db, googleSignIn, logoutGoogle, initAuth, formatAuthErrorMessage } from '../utils/googleAuth';
import { LogIn, LogOut, ChevronDown, FileText, CheckCircle2, User as UserIcon, RefreshCw } from 'lucide-react';
import { CenteredOverlay } from './CenteredOverlay';
import { reportError } from '../utils/errorReporting';
import { useFarmSharing } from '../context/FarmSharingContext';
import { FarmSharingModal } from './FarmSharingModal';

interface GoogleAccountButtonProps {
  onOpenReportModal?: () => void;
  className?: string;
}

interface LocalOperator {
  displayName: string;
}

const LOCAL_OPERATOR_KEY = 'qk_farm_local_operator';

interface ActivityEntry {
  id: string;
  action: 'set' | 'update' | 'delete';
  collectionName: string;
  docId: string;
  actorName: string;
  timestamp: string;
}

export const GoogleAccountButton: React.FC<GoogleAccountButtonProps> = ({
  onOpenReportModal,
  className = '',
}) => {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [farmProfile, setFarmProfile] = useState<LocalOperator | null>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_OPERATOR_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved) as { displayName?: string };
      return parsed.displayName?.trim() ? { displayName: parsed.displayName.trim() } : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [profileNameInput, setProfileNameInput] = useState<string>('');
  const [recentActivity, setRecentActivity] = useState<ActivityEntry[]>([]);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [showSharing, setShowSharing] = useState(false);
  const { available: sharingAvailable, selectedFarm } = useFarmSharing();

  useEffect(() => {
    const unsubscribe = initAuth((user) => {
      setCurrentUser(user);
      if (user) {
        setAuthError(null);
      }
    }, undefined, (error) => setAuthError(formatAuthErrorMessage(error)));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!dropdownOpen || !currentUser) {
      setRecentActivity([]);
      return;
    }
    return onSnapshot(
      query(
        collection(db, 'activityLog'),
        where('ownerId', '==', selectedFarm?.ownerId ?? currentUser.uid),
        orderBy('timestamp', 'desc'),
        limit(8)
      ),
      snapshot => setRecentActivity(snapshot.docs.map(entry => ({
        ...entry.data(),
        id: entry.id
      } as ActivityEntry))),
      error => {
        console.error('Could not load recent farm activity:', error);
        reportError(error, 'database', 'activity-log-listen');
        setActivityError('Recent activity is unavailable. Firestore activity indexes may still be deploying.');
      }
    );
  }, [dropdownOpen, currentUser, selectedFarm?.ownerId]);

  const handleSignIn = async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const res = await googleSignIn();
      if (res?.user) {
        setCurrentUser(res.user);
      }
    } catch (err: any) {
      const code = err?.code || '';
      const msg = err?.message || '';
      const isCancellation =
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        msg.includes('pollUserCancellation');

      if (!isCancellation) {
        console.warn('Sign in notice:', err);
        const friendlyMsg = formatAuthErrorMessage(err);
        setAuthError(friendlyMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutGoogle();
      setCurrentUser(null);
      setDropdownOpen(false);
    } catch (err) {
      console.error('Sign out error:', err);
      reportError(err, 'auth', 'google-sign-out');
    }
  };

  const handleSaveFarmProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const name = profileNameInput.trim();
    if (!name) return;
    const profile = { displayName: name };
    setFarmProfile(profile);
    try {
      localStorage.setItem(LOCAL_OPERATOR_KEY, JSON.stringify(profile));
    } catch (error) {
      console.error('Could not save the farm profile on this device:', error);
      reportError(error, 'storage', 'save-operator-profile');
      setAuthError('Could not save the farm profile on this device. Check available storage and try again.');
      return;
    }
    setShowProfileModal(false);
  };

  if (!currentUser) {
    return (
      <div className="relative inline-flex items-center">
        <button
          onClick={handleSignIn}
          disabled={loading}
          title="Sign in with your Google Account"
          className={`inline-flex items-center justify-center gap-1.5 p-1.5 sm:px-3 sm:py-1.5 text-xs font-semibold text-stone-200 bg-[#12161f] hover:bg-[#1a202c] border border-stone-800 hover:border-emerald-500/40 rounded-lg shadow-2xs transition-all disabled:opacity-50 shrink-0 ${className}`}
        >
          {loading ? (
            <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          )}
          <span className="hidden sm:inline whitespace-nowrap">
            {loading ? 'Connecting...' : 'Google Sign-In'}
          </span>
        </button>

        {/* Auth Error / Firebase Notice Modal */}
        <CenteredOverlay
          isOpen={Boolean(authError)}
          onClose={() => setAuthError(null)}
          ariaLabel="Google sign-in error"
          panelClassName="max-w-md bg-[#12161f] border border-stone-800 p-5 text-left space-y-4 animate-in fade-in zoom-in-95"
        >
          {authError && (
            <>
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 shrink-0 mt-0.5">
                  <UserIcon className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">Google Sign-In Could Not Complete</h4>
                  <p className="mt-1 text-xs text-stone-300 leading-relaxed">
                    {authError}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-stone-800/80 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setAuthError(null)} className="px-3 py-1.5 text-xs text-stone-400 hover:text-stone-200">Dismiss</button>
                <button type="button" onClick={handleSignIn} disabled={loading} className="px-3 py-1.5 text-xs font-semibold text-stone-200 bg-stone-800 hover:bg-stone-700 rounded-lg border border-stone-700">Try again</button>
              </div>
            </>
          )}
        </CenteredOverlay>
      </div>
    );
  }

  const displayName = farmProfile?.displayName || currentUser.displayName || currentUser.email?.split('@')[0] || 'Farm Manager';

  return (
    <div className="relative inline-block text-left shrink-0">
      <button
        onClick={() => setDropdownOpen(prev => !prev)}
        className="inline-flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1 text-xs font-medium text-stone-200 bg-[#12161f] hover:bg-[#1a202c] border border-stone-800 hover:border-emerald-500/40 rounded-lg transition-colors shadow-2xs shrink-0"
        title={displayName}
      >
        {currentUser.photoURL ? (
          <img
            src={currentUser.photoURL}
            alt={displayName}
            className="w-5 h-5 sm:w-6 sm:h-6 rounded-full border border-emerald-500/40 object-cover"
          />
        ) : (
          <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-emerald-500 text-stone-950 font-black flex items-center justify-center text-[10px] sm:text-[11px]">
            {displayName[0].toUpperCase()}
          </div>
        )}

        <span className="hidden sm:inline font-semibold max-w-[110px] truncate text-stone-200">
          {displayName}
        </span>

        <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
      </button>

      <CenteredOverlay
        isOpen={dropdownOpen}
        onClose={() => setDropdownOpen(false)}
        ariaLabel="Google account menu"
        panelClassName="max-w-sm bg-[#0d0f12] text-white border border-stone-800 py-2 text-left animate-in fade-in zoom-in-95 duration-150"
      >
        {dropdownOpen && (
          <>
          {/* User Profile Header */}
          <div className="px-4 py-3 border-b border-stone-800 bg-[#090b0e] rounded-t-xl">
            <div className="flex items-center gap-3">
              {currentUser.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={displayName}
                  className="w-10 h-10 rounded-full border border-emerald-500/40 object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-emerald-500 text-stone-950 font-black flex items-center justify-center text-sm">
                  {displayName[0].toUpperCase()}
                </div>
              )}
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-white truncate">
                  {displayName}
                </p>
                <p className="text-[11px] text-stone-400 truncate">{currentUser.email || 'Google account'}</p>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 bg-emerald-950/40 px-2 py-1 rounded-md border border-emerald-500/30">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Google Account Connected</span>
            </div>
            <p className="mt-2 text-[10px] text-stone-400">
              Recording as: <strong className="text-stone-200">{farmProfile?.displayName || currentUser.displayName || 'Google account user'}</strong>
            </p>
          </div>

          {/* Quick Actions */}
          <div className="py-1">
            {sharingAvailable && (
              <button type="button" onClick={() => { setDropdownOpen(false); setShowSharing(true); }}
                className="w-full text-left px-4 py-2 text-xs text-stone-200 font-medium hover:bg-stone-850 hover:text-emerald-300">
                Shared farms{selectedFarm ? `: ${selectedFarm.farmName}` : ''}
              </button>
            )}
            <button
              onClick={() => {
                setDropdownOpen(false);
                setProfileNameInput(farmProfile?.displayName || '');
                setShowProfileModal(true);
              }}
              className="w-full text-left px-4 py-2 text-xs text-stone-200 font-medium hover:bg-stone-850 hover:text-emerald-300 flex items-center gap-2 transition-colors"
            >
              <UserIcon className="w-4 h-4 text-emerald-400" />
              <span>{farmProfile ? 'Edit farm profile' : 'Add optional farm profile'}</span>
            </button>
            {onOpenReportModal && (
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  onOpenReportModal();
                }}
                className="w-full text-left px-4 py-2 text-xs text-stone-200 font-medium hover:bg-stone-850 hover:text-emerald-300 flex items-center gap-2 transition-colors"
              >
                <FileText className="w-4 h-4 text-emerald-400" />
                <span>Farm Reports (Docs & PDF)</span>
              </button>
            )}

            <button
              onClick={() => {
                setDropdownOpen(false);
                handleSignIn();
              }}
              className="w-full text-left px-4 py-2 text-xs text-stone-300 hover:bg-stone-850 hover:text-white flex items-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4 text-stone-400" />
              <span>Switch / Re-authenticate Google</span>
            </button>

            <div className="border-t border-stone-800 my-1" />

            <button
              onClick={handleSignOut}
              className="w-full text-left px-4 py-2 text-xs text-rose-400 hover:bg-stone-850 hover:text-rose-300 flex items-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span>Sign Out</span>
            </button>
          </div>

          <div className="border-t border-stone-800 px-4 py-3">
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-stone-400 mb-2">Recent farm activity</h4>
            {recentActivity.length ? (
              <ul className="space-y-2 max-h-48 overflow-y-auto">
                {recentActivity.map(activity => (
                  <li key={activity.id} className="text-[10px] leading-snug">
                    <span className="font-semibold text-emerald-300">{activity.actorName}</span>
                    <span className="text-stone-300"> {activity.action === 'set' ? 'added' : activity.action === 'delete' ? 'removed' : 'updated'} {activity.collectionName.replace(/([A-Z])/g, ' $1').toLowerCase()}</span>
                    <time className="block text-stone-500">{new Date(activity.timestamp).toLocaleString()}</time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={`text-[10px] ${activityError ? 'text-amber-300' : 'text-stone-500'}`}>
                {activityError || 'New changes will show here with the active farm profile or Google account name.'}
              </p>
            )}
          </div>

          </>
        )}
      </CenteredOverlay>
      <FarmSharingModal isOpen={showSharing} onClose={() => setShowSharing(false)} />
      <CenteredOverlay
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        ariaLabel="Optional farm profile"
        panelClassName="max-w-sm border border-stone-700 bg-[#12161f] p-5"
      >
        {showProfileModal && (
          <form onSubmit={handleSaveFarmProfile}>
            <h3 className="text-sm font-bold text-white">Optional farm profile</h3>
            <p className="mt-1 text-xs text-stone-400">This name is saved on this device and appears on activity recorded here. Google sign-in remains tied to your Google account.</p>
            <label htmlFor="farm-profile-name" className="mt-4 block text-xs font-semibold text-stone-200">Name to show on farm activity</label>
            <input id="farm-profile-name" autoFocus maxLength={80} value={profileNameInput} onChange={event => setProfileNameInput(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-sm text-white" placeholder="e.g. Alex" />
            <div className="mt-4 flex justify-end gap-2">
              {farmProfile && <button type="button" onClick={() => {
                setFarmProfile(null);
                localStorage.removeItem(LOCAL_OPERATOR_KEY);
                setShowProfileModal(false);
              }} className="mr-auto px-3 py-2 text-xs text-rose-300 hover:text-rose-200">Remove profile</button>}
              <button type="button" onClick={() => setShowProfileModal(false)} className="px-3 py-2 text-xs text-stone-300">Cancel</button>
              <button type="submit" disabled={!profileNameInput.trim()} className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-bold text-stone-950 disabled:opacity-50">Save profile</button>
            </div>
          </form>
        )}
      </CenteredOverlay>
    </div>
  );
};
