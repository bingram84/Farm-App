/**
 * Google Account Login & Profile Component for QK Farm Management
 * Allows each user to log in with their own Google account.
 */

import React, { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { auth, googleSignIn, logoutGoogle, initAuth } from '../utils/googleAuth';
import { LogIn, LogOut, User as UserIcon, CheckCircle2, ChevronDown, FileText, Sparkles } from 'lucide-react';

interface GoogleAccountButtonProps {
  onOpenReportModal?: () => void;
  className?: string;
}

export const GoogleAccountButton: React.FC<GoogleAccountButtonProps> = ({
  onOpenReportModal,
  className = '',
}) => {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [loading, setLoading] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = initAuth((user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignIn = async () => {
    setLoading(true);
    try {
      const res = await googleSignIn();
      if (res?.user) {
        setCurrentUser(res.user);
      }
    } catch (err: any) {
      console.error('Sign in failed:', err);
      alert('Google Sign-In was cancelled or encountered an error. Please try again.');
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
    }
  };

  if (!currentUser) {
    return (
      <button
        onClick={handleSignIn}
        disabled={loading}
        title="Sign in with your Google Account"
        className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-stone-800 bg-white hover:bg-stone-50 border border-stone-300 rounded-lg shadow-2xs transition-all hover:border-stone-400 disabled:opacity-50 ${className}`}
      >
        {/* Google 'G' Logo SVG */}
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
        <span>{loading ? 'Signing in...' : 'Google Sign-In'}</span>
      </button>
    );
  }

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        onClick={() => setDropdownOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 p-1 sm:px-2.5 sm:py-1 text-xs font-medium text-stone-800 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors shadow-2xs"
      >
        {currentUser.photoURL ? (
          <img
            src={currentUser.photoURL}
            alt={currentUser.displayName || 'Google User'}
            className="w-6 h-6 rounded-full border border-purple-300 object-cover"
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-purple-700 text-yellow-300 font-bold flex items-center justify-center text-[11px]">
            {currentUser.displayName ? currentUser.displayName[0].toUpperCase() : 'G'}
          </div>
        )}

        <span className="hidden sm:inline font-semibold max-w-[110px] truncate text-stone-900">
          {currentUser.displayName || currentUser.email?.split('@')[0]}
        </span>

        <ChevronDown className="w-3.5 h-3.5 text-stone-500" />
      </button>

      {dropdownOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-stone-200 py-2 z-50 text-left">
          {/* User Profile Header */}
          <div className="px-4 py-3 border-b border-stone-100 bg-stone-50/80 rounded-t-xl">
            <div className="flex items-center gap-3">
              {currentUser.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={currentUser.displayName || 'User'}
                  className="w-10 h-10 rounded-full border border-purple-300 object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-purple-900 text-yellow-300 font-bold flex items-center justify-center text-sm">
                  {currentUser.displayName ? currentUser.displayName[0].toUpperCase() : 'G'}
                </div>
              )}
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-stone-900 truncate">
                  {currentUser.displayName || 'Google User'}
                </p>
                <p className="text-[11px] text-stone-500 truncate">{currentUser.email}</p>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Google Drive & Docs Connected</span>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="py-1">
            {onOpenReportModal && (
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  onOpenReportModal();
                }}
                className="w-full text-left px-4 py-2 text-xs text-purple-950 font-medium hover:bg-purple-50 flex items-center gap-2"
              >
                <FileText className="w-4 h-4 text-purple-800" />
                <span>Create Google Docs Report</span>
              </button>
            )}

            <button
              onClick={handleSignIn}
              className="w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-stone-50 flex items-center gap-2"
            >
              <LogIn className="w-4 h-4 text-stone-500" />
              <span>Switch Google Account</span>
            </button>

            <div className="border-t border-stone-100 my-1" />

            <button
              onClick={handleSignOut}
              className="w-full text-left px-4 py-2 text-xs text-rose-700 hover:bg-rose-50 flex items-center gap-2"
            >
              <LogOut className="w-4 h-4 text-rose-600" />
              <span>Sign Out of Google</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
