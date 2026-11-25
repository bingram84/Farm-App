/**
 * Offline Synchronization Manager for QK Farm Management
 * Handles persistent offline queueing, connection monitoring, and automatic Firestore background sync.
 */

import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { db, auth } from './googleAuth';
import { reportError } from './errorReporting';
import { writeAnimals } from './animalWrites';
import { combineQueuedMutation, legacyQueuedMutationAction, mutationBelongsToFarm } from './farmScope';

export interface PendingMutation {
  id: string;
  collectionName: string;
  docId: string;
  type: 'set' | 'update' | 'delete';
  data?: any;
  timestamp: string;
  retryCount?: number;
  ownerId: string | null;
  actorId?: string;
  actorName?: string;
  activityId?: string;
}

const STORAGE_KEY = 'agricore_offline_sync_queue_v1';
const LAST_SYNC_KEY = 'agricore_last_synced_at_v1';
const FARM_PROFILE_KEY = 'qk_farm_local_operator';

export const getActorName = (useGoogleName = false) => {
  try {
    const savedProfile = useGoogleName ? null : localStorage.getItem(FARM_PROFILE_KEY);
    if (savedProfile) {
      const profile = JSON.parse(savedProfile) as { displayName?: string };
      if (profile.displayName?.trim()) return profile.displayName.trim();
    }
  } catch (error) {
    console.error('Failed to read the farm operator profile for activity tracking:', error);
  }
  return auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0] || 'Farm user';
};

export type SyncListener = (status: {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
}) => void;

class OfflineSyncManager {
  private queue: PendingMutation[] = [];
  private listeners: Set<SyncListener> = new Set();
  private isOnline: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private isSyncing: boolean = false;
  private activeFarmId: string | null = auth.currentUser?.uid ?? null;
  private lastSyncedAt: string | null = null;

  constructor() {
    this.loadQueue();
    this.loadLastSynced();
    this.initNetworkListeners();
    onAuthStateChanged(auth, (user) => {
      this.activeFarmId = user?.uid ?? null;
      this.notifyListeners();
      if (user && this.isOnline) {
        this.flushQueue();
      }
    });
  }

  private loadQueue() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      this.queue = saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Failed to load offline sync queue:', e);
      this.queue = [];
    }
  }

  private saveQueue() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.queue));
      this.notifyListeners();
    } catch (e) {
      console.error('Failed to save offline sync queue:', e);
    }
  }

  private loadLastSynced() {
    try {
      this.lastSyncedAt = localStorage.getItem(LAST_SYNC_KEY);
    } catch {
      this.lastSyncedAt = null;
    }
  }

  private setLastSynced(isoString: string) {
    this.lastSyncedAt = isoString;
    try {
      localStorage.setItem(LAST_SYNC_KEY, isoString);
    } catch {}
    this.notifyListeners();
  }

  private initNetworkListeners() {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', () => {
      this.isOnline = true;
      this.notifyListeners();
      this.flushQueue();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.notifyListeners();
    });

    // Initial check on load
    if (this.isOnline && this.queue.length > 0) {
      setTimeout(() => this.flushQueue(), 1500);
    }
  }

  public subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    // Initial notification
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getStatus() {
    const actorId = auth.currentUser?.uid ?? null;
    const pendingCount = this.queue.filter((mutation) =>
      mutationBelongsToFarm(mutation, this.activeFarmId, actorId)).length;
    return {
      isOnline: this.isOnline,
      isSyncing: this.isSyncing,
      pendingCount,
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  public getPendingQueue(): PendingMutation[] {
    const actorId = auth.currentUser?.uid ?? null;
    return this.queue.filter((mutation) =>
      mutationBelongsToFarm(mutation, this.activeFarmId, actorId));
  }

  public setActiveFarm(ownerId: string | null) {
    this.activeFarmId = ownerId;
    this.notifyListeners();
    if (ownerId && this.isOnline) void this.flushQueue();
  }

  public enqueueMutation(
    collectionName: string,
    docId: string,
    type: 'set' | 'update' | 'delete',
    data?: any
  ) {
    const actorId = auth.currentUser?.uid ?? null;
    const ownerId = this.activeFarmId;
    if (!actorId || !ownerId) return;
    const mutationId = `${type}-${collectionName}-${docId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    
    // Replace existing pending mutation for same docId if present
    const existingIdx = this.queue.findIndex(
      (m) => mutationBelongsToFarm(m, ownerId, actorId) &&
        m.collectionName === collectionName && m.docId === docId
    );

    const mutation: PendingMutation = {
      id: mutationId,
      collectionName,
      docId,
      type,
      data,
      timestamp: new Date().toISOString(),
      retryCount: 0,
      ownerId,
      actorId,
      actorName: getActorName(actorId !== ownerId),
      activityId: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };

    if (existingIdx >= 0) {
      this.queue[existingIdx] = combineQueuedMutation(this.queue[existingIdx], mutation);
    } else {
      this.queue.push(mutation);
    }

    this.saveQueue();

    // If online, immediately attempt to flush
    if (this.isOnline && ownerId) {
      this.flushQueue();
    }
  }

  public async flushQueue(): Promise<{ success: boolean; syncedCount: number }> {
    const actorId = auth.currentUser?.uid ?? null;
    const ownerId = this.activeFarmId;
    const belongsToFarm = (mutation: PendingMutation) =>
      mutationBelongsToFarm(mutation, ownerId, actorId);
    if (!ownerId || !actorId || this.isSyncing || !this.queue.some(belongsToFarm)) {
      return { success: true, syncedCount: 0 };
    }

    this.isSyncing = true;
    this.notifyListeners();

    let syncedCount = 0;
    let failed = false;
    const itemsToProcess = this.queue.filter(belongsToFarm);

    for (const item of itemsToProcess) {
      if (auth.currentUser?.uid !== actorId || this.activeFarmId !== ownerId) break;
      try {
        const legacyAction = legacyQueuedMutationAction(item);
        if (legacyAction.discard) {
          console.warn('Removed an obsolete queued subscription write; subscriptions are managed by the server.');
          this.queue = this.queue.filter((m) => m.id !== item.id);
          this.saveQueue();
          continue;
        }
        const docRef = doc(db, item.collectionName, legacyAction.docId);

        if (item.type === 'delete') {
          await deleteDoc(docRef);
        } else if (item.collectionName === 'animals') {
          const user: User | null = auth.currentUser;
          if (!user || user.uid !== actorId) throw new Error('The signed-in account changed during synchronization.');
          await writeAnimals(user, [{ ...item.data, id: item.docId }], 'restore', item.type === 'update', undefined, ownerId);
        } else {
          const payload = {
            ...item.data,
            ownerId,
            syncedAt: new Date().toISOString(),
          };
          await setDoc(docRef, payload, { merge: item.type === 'update' });
        }

        await setDoc(doc(db, 'activityLog', item.activityId || item.id), {
          action: item.type,
          collectionName: item.collectionName,
          docId: legacyAction.docId,
          actorName: item.actorName || 'Farm user',
          timestamp: item.timestamp,
          ownerId,
          actorId,
        });

        // Remove from queue upon successful write
        this.queue = this.queue.filter((m) => m.id !== item.id);
        this.saveQueue();
        syncedCount++;
      } catch (error) {
        failed = true;
        console.warn(`Offline sync attempt for mutation ${item.id}:`, error);
        reportError(error, 'sync', 'offline-queue-flush');
        // Increment retry count
        const target = this.queue.find((m) => m.id === item.id);
        if (target) {
          target.retryCount = (target.retryCount || 0) + 1;
          this.saveQueue();
        }
        break; // Pause queue processing if connection drops mid-flush
      }
    }

    this.isSyncing = false;
    if (syncedCount > 0) {
      this.setLastSynced(new Date().toISOString());
    } else {
      this.notifyListeners();
    }

    const nextOwnerId = this.activeFarmId;
    const nextActorId = auth.currentUser?.uid ?? null;
    if (
      nextOwnerId && nextActorId &&
      (nextOwnerId !== ownerId || nextActorId !== actorId || (!failed && syncedCount > 0)) &&
      this.isOnline &&
      this.queue.some((mutation) => mutationBelongsToFarm(mutation, nextOwnerId, nextActorId))
    ) {
      setTimeout(() => {
        void this.flushQueue();
      }, 0);
    }

    return {
      success: !this.queue.some(belongsToFarm),
      syncedCount,
    };
  }

  public clearQueue() {
    const actorId = auth.currentUser?.uid ?? null;
    this.queue = this.queue.filter((mutation) =>
      !mutationBelongsToFarm(mutation, this.activeFarmId, actorId));
    this.saveQueue();
  }

  private notifyListeners() {
    const status = this.getStatus();
    this.listeners.forEach((listener) => listener(status));
  }
}

export const syncManager = new OfflineSyncManager();
