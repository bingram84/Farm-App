/**
 * Google Auth, Access Token Manager & Firestore Database Service for QK Farm Management
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
  setPersistence,
  browserLocalPersistence
} from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import firebaseConfig from '../../firebase-applet-config.json';
import { authDomainFor } from './authDomain';
import { reportError } from './errorReporting';

// Reuse existing app if already initialized
const app = getApps().length > 0 ? getApp() : initializeApp({
  ...firebaseConfig,
  authDomain: authDomainFor(
    Capacitor.getPlatform(),
    window.location.hostname,
    import.meta.env.VITE_BRANDED_AUTH === 'true',
    firebaseConfig.authDomain,
  ),
});

export const auth = getAuth(app);

// Enforce long-term cross-platform session persistence for desktop & mobile
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Firebase Auth persistence notice:', err?.message || err);
  reportError(err, 'auth', 'set-persistence');
});

export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);

// Enable Firestore offline persistent cache
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn('Firestore persistence warning: Multiple tabs open');
  } else if (err.code === 'unimplemented') {
    console.warn('Firestore persistence warning: Browser lacks IndexedDB support');
  } else {
    reportError(err, 'database', 'enable-offline-persistence');
  }
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  reportError(error, 'database', operationType);
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Friendly error messages for Firebase Authentication
 */
export function formatAuthErrorMessage(error: any): string {
  if (!error) return 'An unknown error occurred during Google Sign-In.';
  const code = error.code || '';
  const message = error.message || '';

  if (code === 'auth/popup-blocked') {
    return 'The sign-in popup was blocked by your browser or app. Please allow popups or tap retry to sign in.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google Sign-In was closed before completion. Tap Sign In when you are ready.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Sign-in was cancelled due to a newer request.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network connection issue. Your farm records are safe offline and will sync once reconnected.';
  }
  if (code === 'auth/unauthorized-domain') {
    const hostname = typeof window !== 'undefined' ? window.location.hostname : 'this app domain';
    return `This app address (${hostname}) is not authorized for Firebase sign-in. Add it under Firebase Console > Authentication > Settings > Authorized domains.`;
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return 'Google Sign-In is not supported in this browser environment. Open the app in Microsoft Edge or try again from the hosted website.';
  }
  return message || 'Google Sign-In could not be completed. Please try again.';
}

/**
 * Initializes Firebase Auth listener and checks for redirect sign-in results.
 */
export const initAuth = (
  onAuthSuccess?: (user: User | null, token: string | null) => void,
  onAuthFailure?: () => void,
  onAuthError?: (error: unknown) => void
) => {
  // Check for returning redirect result
  getRedirectResult(auth)
    .then((result) => {
      if (result) {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          cachedAccessToken = credential.accessToken;
        }
        if (onAuthSuccess) {
          onAuthSuccess(result.user, cachedAccessToken);
        }
      }
    })
    .catch((err) => {
      console.warn('Firebase getRedirectResult info:', err?.message || err);
      reportError(err, 'auth', 'redirect-result');
      onAuthError?.(err);
    });

  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      if (onAuthSuccess) onAuthSuccess(null, null);
      if (onAuthFailure) onAuthFailure();
    }
  });
};

/**
 * Creates GoogleAuthProvider with requested scopes.
 * Default includes basic profile and email. Specific features (e.g. Docs, Drive, Calendar)
 * can pass extra scopes when invoked.
 */
export function createGoogleProvider(extraScopes?: string[]): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: 'select_account'
  });
  
  // Standard scopes
  provider.addScope('email');
  provider.addScope('profile');
  provider.addScope('openid');

  if (extraScopes && extraScopes.length > 0) {
    extraScopes.forEach((scope) => {
      provider.addScope(scope);
    });
  }

  return provider;
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const navigatorWithStandalone = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches ||
    navigatorWithStandalone.standalone === true;
}

/**
 * Uses a redirect in installed PWAs and a popup in regular browser tabs.
 */
export const googleSignIn = async (
  extraScopes?: string[]
): Promise<{ user: User; accessToken: string } | null> => {
  if (isSigningIn) {
    return null;
  }
  try {
    isSigningIn = true;
    const provider = createGoogleProvider(extraScopes);

    if (isStandalonePwa()) {
      await signInWithRedirect(auth, provider);
      return null;
    }

    let result;
    try {
      result = await signInWithPopup(auth, provider);
    } catch (popupErr: any) {
      console.warn('signInWithPopup attempt encountered:', popupErr?.code || popupErr);
      
      // If popup is blocked or unsupported in this webview environment, attempt redirect
      const isPopupIssue =
        popupErr.code === 'auth/popup-blocked' ||
        popupErr.code === 'auth/operation-not-supported-in-this-environment' ||
        popupErr.code === 'auth/internal-error';

      if (isPopupIssue) {
        try {
          await signInWithRedirect(auth, provider);
          return null;
        } catch (redirectErr) {
          throw redirectErr;
        }
      }

      throw popupErr;
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
    }

    return { user: result.user, accessToken: cachedAccessToken || '' };
  } catch (error: any) {
    const code = error?.code || '';
    const message = error?.message || '';
    const isUserCancellation =
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      message.includes('pollUserCancellation') ||
      message.includes('popup-closed-by-user');

    if (isUserCancellation) {
      console.info('Google Sign-In popup closed or cancelled by user.');
      return null;
    }

    console.warn('Google Sign-In Notice:', code || message || error);
    reportError(error, 'auth', 'google-sign-in');
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logoutGoogle = async () => {
  try {
    await signOut(auth);
    cachedAccessToken = null;
  } catch (error) {
    reportError(error, 'auth', 'google-sign-out');
    throw error;
  }
};
