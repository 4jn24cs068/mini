import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import type { UserProfile, UserRole } from '../types/security';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncUserProfile = useCallback(async (user: User): Promise<UserProfile> => {
    const userPath = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    const isBootAdmin = Boolean(user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL);

    let existingRole: UserRole = isBootAdmin ? 'admin' : 'user';
    let exists = false;

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        exists = true;
        const data = snap.data() as Partial<UserProfile>;
        if (data.role === 'admin' || data.role === 'user') {
          existingRole = isBootAdmin ? 'admin' : data.role;
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Security Analyst').slice(0, 120);
    const email = (user.email || 'analyst@example.com').slice(0, 200);

    try {
      if (!exists) {
        const createPayload: Record<string, unknown> = {
          uid: user.uid,
          email,
          displayName,
          role: existingRole,
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        };
        if (user.photoURL) {
          createPayload.photoURL = user.photoURL.slice(0, 500);
        }
        await setDoc(userRef, createPayload);
      } else {
        const updatePayload: Record<string, unknown> = {
          displayName,
          lastLoginAt: serverTimestamp(),
        };
        if (user.photoURL) {
          updatePayload.photoURL = user.photoURL.slice(0, 500);
        }
        await setDoc(userRef, updatePayload, { merge: true });
      }
    } catch (error) {
      handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, userPath);
    }

    return {
      uid: user.uid,
      email,
      displayName,
      role: existingRole,
      photoURL: user.photoURL || undefined,
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const synced = await syncUserProfile(user);
        setProfile(synced);
      } catch (err) {
        console.error('Failed to synchronize user profile:', err);
        const fallbackRole: UserRole =
          user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : 'user';
        setProfile({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'Analyst',
          role: fallbackRole,
          photoURL: user.photoURL || undefined,
          lastLoginAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [syncUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in was cancelled before completing authentication.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup was blocked by your browser. Please allow popups for this workspace and retry.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network connectivity error during Firebase authentication. Please check your connection.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Unable to authenticate with Google Sign-In.');
      }
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        isAdmin: profile?.role === 'admin',
        signInWithGoogle,
        logout,
        getIdToken,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
