import React, { createContext, useContext, useState, useEffect, useMemo, useRef, ReactNode } from 'react';
import { db, auth } from '../utils/googleAuth';
import { collection, onSnapshot, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { syncManager, getActorName, PendingMutation } from '../utils/syncManager';
import { 
  Animal, 
  AnimalStatusRecord,
  MedicalRecord, 
  HarvestYield, 
  BreedingRecord, 
  FieldPlot, 
  Species,
  FarmSummary,
  AnimalHarvest,
  Pasture,
  LivestockGroup,
  GrazingRotation,
  FieldNote
} from '../types/farm';
import { 
  INITIAL_ANIMALS, 
  INITIAL_MEDICAL_RECORDS, 
  INITIAL_HARVEST_YIELDS, 
  INITIAL_BREEDING_RECORDS, 
  INITIAL_FIELDS,
  INITIAL_ANIMAL_HARVESTS,
  INITIAL_PASTURES,
  INITIAL_LIVESTOCK_GROUPS,
  INITIAL_GRAZING_ROTATIONS,
  INITIAL_FIELD_NOTES
} from '../data/seedData';

interface PedigreeNode {
  animal: Animal | null;
  tag: string;
  name?: string;
  breed?: string;
  dam?: PedigreeNode;
  sire?: PedigreeNode;
}

import { updateDynamicFavicon, FarmIconConfig } from '../utils/dynamicFavicon';
import { reportError } from '../utils/errorReporting';
import { useSubscription } from './SubscriptionContext';
import { useFarmSharing } from './FarmSharingContext';
import { writeAnimals } from '../utils/animalWrites';
import { farmCacheKey, overlayPendingRecords } from '../utils/farmScope';
import { currentStatusRecord, localDate, recordStatus } from '../utils/animalStatus';

export interface BatchAnimalImportResult {
  added: number;
  updated: number;
  skipped: number;
  totalProcessed: number;
  newAnimals: Animal[];
}

export interface FarmIconData {
  type: 'preset' | 'image' | 'text';
  value: string;
}

export interface SyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  forceSync: () => Promise<void>;
  pendingQueue: PendingMutation[];
}

interface FarmContextType {
  animals: Animal[];
  medicalRecords: MedicalRecord[];
  harvestYields: HarvestYield[];
  animalHarvests: AnimalHarvest[];
  breedingRecords: BreedingRecord[];
  fields: FieldPlot[];
  pastures: Pasture[];
  livestockGroups: LivestockGroup[];
  grazingRotations: GrazingRotation[];
  fieldNotes: FieldNote[];
  
  // Offline Sync Status
  syncStatus: SyncStatus;

  // Field Notes CRUD
  addFieldNote: (note: Omit<FieldNote, 'id' | 'createdAt' | 'status'>) => FieldNote;
  updateFieldNote: (id: string, updates: Partial<FieldNote>) => void;
  deleteFieldNote: (id: string) => void;
  markNoteMigrated: (noteId: string, animalId: string, animalTag: string) => void;

  // Animal CRUD
  addAnimal: (animal: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Animal>;
  batchAddAnimals: (
    animalsData: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'>[],
    options?: { updateExistingOnTagMatch?: boolean }
  ) => Promise<BatchAnimalImportResult>;
  updateAnimal: (id: string, updates: Partial<Animal>, statusDetails?: Omit<AnimalStatusRecord, 'status'>) => void;
  deleteAnimal: (id: string) => void;
  addWeightRecord: (animalId: string, weightLbs: number, date?: string) => void;

  // Medical CRUD
  addMedicalRecord: (record: Omit<MedicalRecord, 'id'>) => MedicalRecord;
  updateMedicalRecord: (id: string, updates: Partial<MedicalRecord>) => void;
  deleteMedicalRecord: (id: string) => void;
  endIsolation: (animalIdOrTag: string, returnPasture?: string) => void;

  // Harvest CRUD
  addHarvestYield: (data: Omit<HarvestYield, 'id'>) => HarvestYield;
  updateHarvestYield: (id: string, updates: Partial<HarvestYield>) => void;
  deleteHarvestYield: (id: string) => void;

  // Animal Harvest CRUD (Wool, Fleece, Fiber)
  addAnimalHarvest: (data: Omit<AnimalHarvest, 'id'>) => AnimalHarvest;
  updateAnimalHarvest: (id: string, updates: Partial<AnimalHarvest>) => void;
  deleteAnimalHarvest: (id: string) => void;
  getAnimalHarvestsForAnimal: (tagOrId: string) => AnimalHarvest[];
  exportAnimalHarvestCSV: () => string;

  // Breeding CRUD
  addBreedingRecord: (record: Omit<BreedingRecord, 'id'>) => BreedingRecord;
  updateBreedingRecord: (id: string, updates: Partial<BreedingRecord>) => void;
  deleteBreedingRecord: (id: string) => void;

  // Grazing Rotation CRUD
  addGrazingRotation: (rotation: Omit<GrazingRotation, 'id' | 'createdAt'>) => GrazingRotation;
  updateGrazingRotation: (id: string, updates: Partial<GrazingRotation>) => void;
  deleteGrazingRotation: (id: string) => void;
  addPasture: (pasture: Omit<Pasture, 'id'>) => Pasture;
  addLivestockGroup: (group: Omit<LivestockGroup, 'id'>) => LivestockGroup;
  quickMoveGroup: (groupId: string, toPastureId: string, durationDays?: number, notes?: string) => GrazingRotation;
  exportGrazingCSV: () => string;

  // Query helpers
  getProgenyForAnimal: (tagOrId: string) => Animal[];
  getParentsForAnimal: (animal: Animal) => { dam?: Animal; sire?: Animal };
  getPedigreeTree: (animal: Animal) => PedigreeNode;
  getMedicalRecordsForAnimal: (animalIdOrTag: string) => MedicalRecord[];
  getActiveWithdrawals: () => MedicalRecord[];
  getUpcomingMedicalTasks: () => MedicalRecord[];

  // Data management
  resetToDemoData: () => void;
  clearAllData: (options?: { keepPastures?: boolean; newFarmName?: string }) => Promise<void>;
  exportDataJSON: () => string;
  importDataJSON: (jsonStr: string) => boolean;
  exportLivestockCSV: () => string;
  exportHarvestCSV: () => string;
  exportMedicalCSV: () => string;

  // Customizable Farm Name & Logo Icon
  farmName: string;
  setFarmName: (name: string) => void;
  farmIcon: FarmIconData;
  setFarmIcon: (icon: FarmIconData) => void;

  // Summary
  summary: FarmSummary;
}

const FarmContext = createContext<FarmContextType | undefined>(undefined);

const STORAGE_KEYS = {
  FARM_NAME: 'agricore_farm_name_v1',
  FARM_ICON: 'agricore_farm_icon_v1',
  ANIMALS: 'agricore_animals_v2',
  MEDICAL: 'agricore_medical_v2',
  HARVESTS: 'agricore_harvests_v1',
  ANIMAL_HARVESTS: 'agricore_animal_harvests_v1',
  BREEDING: 'agricore_breeding_v2',
  FIELDS: 'agricore_fields_v1',
  PASTURES: 'agricore_pastures_v1',
  LIVESTOCK_GROUPS: 'agricore_groups_v1',
  GRAZING: 'agricore_grazing_v2',
  FIELD_NOTES: 'agricore_field_notes_v1',
  IS_CLEARED_FRESH: 'agricore_is_cleared_fresh_v1'
};

const readStoredValue = <T,>(key: string, fallback: T, ownerId: string | null, viewerId: string | null): T => {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(farmCacheKey(key, ownerId, viewerId));
    if (!saved) return fallback;
    return JSON.parse(saved) as T;
  } catch (error) {
    if (typeof fallback === 'string' && saved) return saved as T;
    console.error(`Failed to load local data for ${key}:`, error);
    reportError(error, 'storage', 'read-farm-cache');
    return fallback;
  }
};

const STARTER_PASTURES: Pasture[] = [
  { 
    id: 'pasture-1', 
    name: 'Pasture 1 (North)', 
    acres: 25, 
    forageType: 'Pasture Grass & Clover', 
    targetRestDays: 28,
    waterSource: 'Automatic Trough' 
  },
  { 
    id: 'pasture-2', 
    name: 'Pasture 2 (South)', 
    acres: 20, 
    forageType: 'Mixed Meadow Forage', 
    targetRestDays: 28,
    waterSource: 'Automatic Trough' 
  }
];

const checkIsClearedFresh = (ownerId: string | null, viewerId: string | null): boolean => {
  try {
    return localStorage.getItem(farmCacheKey(STORAGE_KEYS.IS_CLEARED_FRESH, ownerId, viewerId)) === 'true';
  } catch {
    return false;
  }
};

const readFarmData = (ownerId: string | null, viewerId: string | null) => {
  const readCollection = <T,>(key: string, seed: T[], empty: T[] = []) => {
    try {
      const saved = localStorage.getItem(farmCacheKey(key, ownerId, viewerId));
      if (saved) return JSON.parse(saved) as T[];
    } catch (error) {
      console.error(`Failed to load local data for ${key}:`, error);
      reportError(error, 'storage', 'read-farm-cache');
    }
    return (ownerId !== viewerId) || checkIsClearedFresh(ownerId, viewerId) ? empty : seed;
  };

  return {
    farmName: readStoredValue(STORAGE_KEYS.FARM_NAME, 'QK Farm', ownerId, viewerId),
    farmIcon: readStoredValue<FarmIconData>(STORAGE_KEYS.FARM_ICON, { type: 'text', value: 'QK' }, ownerId, viewerId),
    fieldNotes: readCollection(STORAGE_KEYS.FIELD_NOTES, INITIAL_FIELD_NOTES),
    animals: readCollection(STORAGE_KEYS.ANIMALS, INITIAL_ANIMALS),
    medicalRecords: readCollection(STORAGE_KEYS.MEDICAL, INITIAL_MEDICAL_RECORDS),
    harvestYields: readCollection(STORAGE_KEYS.HARVESTS, INITIAL_HARVEST_YIELDS),
    animalHarvests: readCollection(STORAGE_KEYS.ANIMAL_HARVESTS, INITIAL_ANIMAL_HARVESTS),
    breedingRecords: readCollection(STORAGE_KEYS.BREEDING, INITIAL_BREEDING_RECORDS),
    fields: readCollection(STORAGE_KEYS.FIELDS, INITIAL_FIELDS),
    pastures: readCollection(STORAGE_KEYS.PASTURES, ownerId ? STARTER_PASTURES : INITIAL_PASTURES, STARTER_PASTURES),
    livestockGroups: readCollection(STORAGE_KEYS.LIVESTOCK_GROUPS, INITIAL_LIVESTOCK_GROUPS),
    grazingRotations: readCollection(STORAGE_KEYS.GRAZING, INITIAL_GRAZING_ROTATIONS),
  };
};

export const FarmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isPro, isLifetimeAccess, subscription, maxAnimals, subscriptionLoading, subscriptionError } = useSubscription();
  const { selectedFarm, userId } = useFarmSharing();
  const viewerId = auth.currentUser?.uid ?? null;
  const initialOwnerId = viewerId && viewerId === userId ? selectedFarm?.ownerId ?? viewerId : viewerId;
  const [initialData] = useState(() => readFarmData(initialOwnerId, viewerId));
  const [activeOwnerId, setActiveOwnerId] = useState<string | null>(initialOwnerId);
  const activeOwnerIdRef = useRef<string | null>(initialOwnerId);
  const [authReady, setAuthReady] = useState(false);
  const [syncState, setSyncState] = useState(() => syncManager.getStatus());

  React.useLayoutEffect(() => {
    syncManager.setActiveFarm(initialOwnerId);
  }, [initialOwnerId]);

  const requireFarmOwner = () => {
    if (selectedFarm) {
      const message = 'Only the farm owner can delete records or replace farm data.';
      window.alert(message);
      throw new Error(message);
    }
  };

  useEffect(() => {
    return syncManager.subscribe((status) => {
      setSyncState(status);
    });
  }, []);

  const forceSync = async () => {
    await syncManager.flushQueue();
  };

  const syncStatus: SyncStatus = useMemo(() => ({
    ...syncState,
    forceSync,
    pendingQueue: syncManager.getPendingQueue()
  }), [syncState]);

  const [farmName, setFarmNameState] = useState<string>(() => initialData.farmName);
  const [farmIcon, setFarmIconState] = useState<FarmIconData>(() => initialData.farmIcon);

  const setFarmName = (name: string) => {
    const trimmed = name.trim() || 'QK Farm';
    setFarmNameState(trimmed);
    localStorage.setItem(farmCacheKey(STORAGE_KEYS.FARM_NAME, activeOwnerId, viewerId), JSON.stringify(trimmed));
    syncManager.enqueueMutation('farmSettings', `${activeOwnerId}__general`, 'set', { farmName: trimmed });
  };

  const setFarmIcon = (icon: FarmIconData) => {
    setFarmIconState(icon);
    localStorage.setItem(farmCacheKey(STORAGE_KEYS.FARM_ICON, activeOwnerId, viewerId), JSON.stringify(icon));
    syncManager.enqueueMutation('farmSettings', `${activeOwnerId}__icon`, 'set', icon);
  };

  useEffect(() => {
    updateDynamicFavicon(farmName, farmIcon);
  }, [farmName, farmIcon]);

  const [fieldNotes, setFieldNotes] = useState<FieldNote[]>(() => initialData.fieldNotes);
  const [animals, setAnimals] = useState<Animal[]>(() => initialData.animals);
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>(() => initialData.medicalRecords);
  const [harvestYields, setHarvestYields] = useState<HarvestYield[]>(() => initialData.harvestYields);
  const [animalHarvests, setAnimalHarvests] = useState<AnimalHarvest[]>(() => initialData.animalHarvests);
  const [breedingRecords, setBreedingRecords] = useState<BreedingRecord[]>(() => initialData.breedingRecords);
  const [fields, setFields] = useState<FieldPlot[]>(() => initialData.fields);
  const [pastures, setPastures] = useState<Pasture[]>(() => initialData.pastures);
  const [livestockGroups, setLivestockGroups] = useState<LivestockGroup[]>(() => initialData.livestockGroups);
  const [grazingRotations, setGrazingRotations] = useState<GrazingRotation[]>(() => initialData.grazingRotations);

  useEffect(() => onAuthStateChanged(auth, (user) => {
    const ownerId = user && user.uid === userId ? selectedFarm?.ownerId ?? user.uid : user?.uid ?? null;
    if (activeOwnerIdRef.current !== ownerId) {
      activeOwnerIdRef.current = ownerId;
      setActiveOwnerId(ownerId);
      const data = readFarmData(ownerId, user?.uid ?? null);
      setFarmNameState(data.farmName);
      setFarmIconState(data.farmIcon);
      setFieldNotes(data.fieldNotes);
      setAnimals(data.animals);
      setMedicalRecords(data.medicalRecords);
      setHarvestYields(data.harvestYields);
      setAnimalHarvests(data.animalHarvests);
      setBreedingRecords(data.breedingRecords);
      setFields(data.fields);
      setPastures(data.pastures);
      setLivestockGroups(data.livestockGroups);
      setGrazingRotations(data.grazingRotations);
    }
    syncManager.setActiveFarm(ownerId);
    setAuthReady(true);
  }), [selectedFarm?.ownerId, userId]);

  // Every account listens only to documents its Firestore rules permit it to read.
  useEffect(() => {
    if (!authReady || !activeOwnerId) return;

    const subscribeCollection = <T extends { id: string },>(
      collectionName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => onSnapshot(
      query(collection(db, collectionName), where('ownerId', '==', activeOwnerId)),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (activeOwnerIdRef.current !== activeOwnerId) return;
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const records = snapshot.docs.map((docSnap) => ({ ...docSnap.data(), id: docSnap.id } as T));
        const pending = syncManager.getPendingQueue().filter((mutation) => mutation.collectionName === collectionName);
        setter((previous) => overlayPendingRecords(records, previous, pending));
      },
      (error) => {
        console.error(`Firestore ${collectionName} sync failed for the signed-in account:`, error);
        reportError(error, 'database', 'collection-listen');
      }
    );

    const unsubscribers = [
      subscribeCollection<Animal>('animals', setAnimals),
      subscribeCollection<MedicalRecord>('medicalRecords', setMedicalRecords),
      subscribeCollection<HarvestYield>('harvests', setHarvestYields),
      subscribeCollection<AnimalHarvest>('animalHarvests', setAnimalHarvests),
      subscribeCollection<BreedingRecord>('breedingRecords', setBreedingRecords),
      subscribeCollection<FieldNote>('fieldNotes', setFieldNotes),
      subscribeCollection<FieldPlot>('fields', setFields),
      subscribeCollection<Pasture>('pastures', setPastures),
      subscribeCollection<LivestockGroup>('livestockGroups', setLivestockGroups),
      subscribeCollection<GrazingRotation>('grazingRotations', setGrazingRotations),
    ];

    const unsubscribeSettings = onSnapshot(
      query(collection(db, 'farmSettings'), where('ownerId', '==', activeOwnerId)),
      (snapshot) => {
        if (activeOwnerIdRef.current !== activeOwnerId) return;
        const general = snapshot.docs.find((entry) => entry.id === `${activeOwnerId}__general`) ??
          snapshot.docs.find((entry) => entry.id === 'general');
        const icon = snapshot.docs.find((entry) => entry.id === `${activeOwnerId}__icon`) ??
          snapshot.docs.find((entry) => entry.id === 'icon');
        if (general?.data().farmName) setFarmNameState(general.data().farmName);
        if (icon?.data().type && icon?.data().value) {
          setFarmIconState({ type: icon.data().type, value: icon.data().value });
        }
      },
      (error) => {
        console.error('Firestore farm settings sync failed for the signed-in account:', error);
        reportError(error, 'database', 'settings-listen');
      }
    );

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      unsubscribeSettings();
    };
  }, [activeOwnerId, authReady]);

  // Keep each account's offline cache separate from every other account on this device.
  useEffect(() => {
    if (!authReady) return;
    const persist = (key: string, value: unknown) => {
      try {
        localStorage.setItem(farmCacheKey(key, activeOwnerId, viewerId), JSON.stringify(value));
      } catch (error) {
        console.error(`Failed to save local farm data for ${key}:`, error);
        reportError(error, 'storage', 'persist-farm-cache');
      }
    };
    persist(STORAGE_KEYS.FARM_NAME, farmName);
    persist(STORAGE_KEYS.FARM_ICON, farmIcon);
    persist(STORAGE_KEYS.FIELD_NOTES, fieldNotes);
    persist(STORAGE_KEYS.ANIMALS, animals);
    persist(STORAGE_KEYS.MEDICAL, medicalRecords);
    persist(STORAGE_KEYS.HARVESTS, harvestYields);
    persist(STORAGE_KEYS.ANIMAL_HARVESTS, animalHarvests);
    persist(STORAGE_KEYS.BREEDING, breedingRecords);
    persist(STORAGE_KEYS.FIELDS, fields);
    persist(STORAGE_KEYS.PASTURES, pastures);
    persist(STORAGE_KEYS.LIVESTOCK_GROUPS, livestockGroups);
    persist(STORAGE_KEYS.GRAZING, grazingRotations);
  }, [
    activeOwnerId, authReady, farmName, farmIcon, fieldNotes, animals, medicalRecords,
    harvestYields, animalHarvests, breedingRecords, fields, pastures, livestockGroups, grazingRotations
  ]);

  // Field Notes CRUD
  const addFieldNote = (data: Omit<FieldNote, 'id' | 'createdAt' | 'status'>): FieldNote => {
    const now = new Date().toISOString();
    const newNote: FieldNote = {
      ...data,
      id: `fn-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      status: 'Pending',
      createdAt: now,
    };
    setFieldNotes(prev => [newNote, ...prev]);
    syncManager.enqueueMutation('fieldNotes', newNote.id, 'set', newNote);
    return newNote;
  };

  const updateFieldNote = (id: string, updates: Partial<FieldNote>) => {
    const now = new Date().toISOString();
    setFieldNotes(prev => prev.map(n => n.id === id ? { ...n, ...updates, updatedAt: now } : n));
    syncManager.enqueueMutation('fieldNotes', id, 'update', updates);
  };

  const deleteFieldNote = (id: string) => {
    requireFarmOwner();
    setFieldNotes(prev => prev.filter(n => n.id !== id));
    syncManager.enqueueMutation('fieldNotes', id, 'delete');
  };

  const markNoteMigrated = (noteId: string, animalId: string, animalTag: string) => {
    updateFieldNote(noteId, {
      status: 'Migrated',
      migratedAnimalId: animalId,
      migratedAnimalTag: animalTag,
    });
  };

  // Animal CRUD
  const saveNewAnimals = async (newAnimals: Animal[]) => {
    if (!newAnimals.length) return;
    const user = auth.currentUser;
    if (!user || !activeOwnerIdRef.current || user.uid !== viewerId) {
      throw new Error('Sign in with Google and connect to add animals.');
    }
    const farmOwnerId = activeOwnerIdRef.current;
    if (subscriptionLoading || subscriptionError) {
      throw new Error('Your subscription could not be verified. Connect and try again.');
    }
    if (!navigator.onLine) {
      if (!isPro || (!selectedFarm && subscription.plan === 'trial' && !isLifetimeAccess)) {
        throw new Error('Connect to the internet to add animals on your current plan.');
      }
      if (maxAnimals !== Infinity && animals.length + newAnimals.length > maxAnimals) {
        throw new Error(`Your plan allows up to ${maxAnimals} animals.`);
      }
      newAnimals.forEach((animal) => syncManager.enqueueMutation('animals', animal.id, 'set', animal));
      return;
    }
    for (let offset = 0; offset < newAnimals.length; offset += 100) {
      try {
        await writeAnimals(user, newAnimals.slice(offset, offset + 100), 'create', false, getActorName(user.uid !== farmOwnerId), farmOwnerId);
      } catch (error) {
        if (offset > 0) {
          throw new Error('Some animals may already have been saved. Check your herd before retrying.');
        }
        throw error;
      }
      if (auth.currentUser?.uid !== user.uid) {
        throw new Error('The signed-in account changed while animals were being saved.');
      }
    }
  };

  const addAnimal = async (animalData: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'>): Promise<Animal> => {
    const ownerId = activeOwnerIdRef.current;
    const now = new Date().toISOString();
    const newAnimal: Animal = {
      ...animalData,
      id: `anim-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      updatedAt: now,
      weights: animalData.currentWeightLbs ? [
        {
          id: `w-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          weightLbs: animalData.currentWeightLbs
        }
      ] : []
    };
    await saveNewAnimals([newAnimal]);
    if (activeOwnerIdRef.current !== ownerId || (auth.currentUser?.uid ?? null) !== viewerId) {
      throw new Error('The signed-in account changed while the animal was being saved.');
    }
    setAnimals(prev => prev.some((animal) => animal.id === newAnimal.id) ? prev : [newAnimal, ...prev]);
    return newAnimal;
  };

  const batchAddAnimals = async (
    animalsData: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'>[],
    options: { updateExistingOnTagMatch?: boolean } = {}
  ): Promise<BatchAnimalImportResult> => {
    const ownerId = activeOwnerIdRef.current;
    const updateExisting = options.updateExistingOnTagMatch ?? false;
    const now = new Date().toISOString();
    const today = now.split('T')[0];

    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const createdOrUpdatedList: Animal[] = [];

    const newAnimals: Animal[] = [];
    const changedAnimals: Animal[] = [];
    const buildList = (prev: Animal[]) => {
      // Build lookup map of existing animals by trimmed upper-case tag
      const existingByTag = new Map<string, Animal>();
      prev.forEach(a => existingByTag.set(a.tagNumber.trim().toUpperCase(), a));

      // Map of all animals to resolve parent references
      const allByTag = new Map<string, Animal>(existingByTag);
      const nextList = [...prev];

      animalsData.forEach((data, index) => {
        const rawTag = (data.tagNumber || '').trim();
        const tagUpper = rawTag.toUpperCase();

        if (!tagUpper) {
          skippedCount++;
          return;
        }

        const existing = existingByTag.get(tagUpper);

        if (existing) {
          if (updateExisting) {
            const history = data.status !== existing.status
              ? recordStatus(existing, data.status, { date: '' }) : existing.statusHistory;
            const updatedAnimal: Animal = {
              ...existing,
              ...data,
              ...(history ? { statusHistory: history } : {}),
              id: existing.id,
              tagNumber: existing.tagNumber, // preserve exact original casing if present
              createdAt: existing.createdAt,
              updatedAt: now,
              currentWeightLbs: data.currentWeightLbs ?? existing.currentWeightLbs,
              weights: data.currentWeightLbs ? [
                ...(existing.weights || []),
                {
                  id: `w-${Date.now()}-${index}`,
                  date: today,
                  weightLbs: data.currentWeightLbs
                }
              ] : existing.weights
            };

            const idx = nextList.findIndex(a => a.id === existing.id);
            if (idx !== -1) {
              nextList[idx] = updatedAnimal;
            }
            existingByTag.set(tagUpper, updatedAnimal);
            allByTag.set(tagUpper, updatedAnimal);
            createdOrUpdatedList.push(updatedAnimal);
            changedAnimals.push(updatedAnimal);
            updatedCount++;
          } else {
            skippedCount++;
          }
        } else {
          // Brand new animal
          const newId = `anim-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 6)}`;
          const newAnimal: Animal = {
            ...data,
            tagNumber: rawTag,
            id: newId,
            createdAt: now,
            updatedAt: now,
            weights: data.currentWeightLbs ? [
              {
                id: `w-${Date.now()}-${index}`,
                date: today,
                weightLbs: data.currentWeightLbs
              }
            ] : []
          };

          nextList.unshift(newAnimal);
          existingByTag.set(tagUpper, newAnimal);
          allByTag.set(tagUpper, newAnimal);
          createdOrUpdatedList.push(newAnimal);
          newAnimals.push(newAnimal);
          addedCount++;
        }
      });

      // Pass 2: Automatically link damId and sireId if matching parent tags exist in herd
      const finalizedList = nextList.map(animal => {
        let changed = false;
        let damId = animal.damId;
        let sireId = animal.sireId;

        if (animal.damTag && !damId) {
          const dam = allByTag.get(animal.damTag.trim().toUpperCase());
          if (dam && dam.id !== animal.id) {
            damId = dam.id;
            changed = true;
          }
        }

        if (animal.sireTag && !sireId) {
          const sire = allByTag.get(animal.sireTag.trim().toUpperCase());
          if (sire && sire.id !== animal.id) {
            sireId = sire.id;
            changed = true;
          }
        }

        if (changed) {
          const updated = { ...animal, damId, sireId, updatedAt: now };
          changedAnimals.push(updated);
          return updated;
        }

        return animal;
      });
      return finalizedList;
    };

    buildList(animals);
    await saveNewAnimals(newAnimals);
    if (activeOwnerIdRef.current !== ownerId || (auth.currentUser?.uid ?? null) !== viewerId) {
      throw new Error('The signed-in account changed while animals were being saved.');
    }
    const changedById = new Map([...newAnimals, ...changedAnimals].map((animal) => [animal.id, animal]));
    setAnimals(prev => {
      const currentIds = new Set(prev.map((animal) => animal.id));
      return [
        ...newAnimals.filter((animal) => !currentIds.has(animal.id)).map((animal) => changedById.get(animal.id) || animal),
        ...prev.map((animal) => changedById.get(animal.id) || animal),
      ];
    });
    changedAnimals.forEach((animal) => syncManager.enqueueMutation('animals', animal.id, 'update', animal));

    return {
      added: addedCount,
      updated: updatedCount,
      skipped: skippedCount,
      totalProcessed: animalsData.length,
      newAnimals: createdOrUpdatedList
    };
  };

  const updateAnimal = (id: string, updates: Partial<Animal>, statusDetails?: Omit<AnimalStatusRecord, 'status'>) => {
    const now = new Date().toISOString();
    setAnimals(prev => prev.map(a => {
      if (a.id === id) {
        const history = updates.statusHistory ?? recordStatus(a, updates.status ?? a.status, statusDetails);
        const updated = { ...a, ...updates, ...(history ? { statusHistory: history } : {}), updatedAt: now };
        syncManager.enqueueMutation('animals', id, 'update', updated);
        return updated;
      }
      return a;
    }));
  };

  const deleteAnimal = (id: string) => {
    requireFarmOwner();
    setAnimals(prev => prev.filter(a => a.id !== id));
    syncManager.enqueueMutation('animals', id, 'delete');
  };

  const addWeightRecord = (animalId: string, weightLbs: number, dateStr?: string) => {
    const date = dateStr || new Date().toISOString().split('T')[0];
    const newWeight = {
      id: `w-${Date.now()}`,
      date,
      weightLbs
    };
    setAnimals(prev => prev.map(a => {
      if (a.id === animalId) {
        const weights = a.weights ? [...a.weights, newWeight] : [newWeight];
        const updated = {
          ...a,
          currentWeightLbs: weightLbs,
          weights,
          updatedAt: new Date().toISOString()
        };
        syncManager.enqueueMutation('animals', a.id, 'update', updated);
        return updated;
      }
      return a;
    }));
  };

  // Medical CRUD
  const addMedicalRecord = (recordData: Omit<MedicalRecord, 'id'>): MedicalRecord => {
    const newRecord: MedicalRecord = {
      ...recordData,
      id: `med-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    };
    setMedicalRecords(prev => [newRecord, ...prev]);
    syncManager.enqueueMutation('medicalRecords', newRecord.id, 'set', newRecord);

    if (recordData.moveToIsolation && recordData.isolationLocation) {
      setAnimals(prev => prev.map(a => {
        if (a.id === recordData.animalId || a.tagNumber === recordData.animalTag) {
          const updatedAnimal = {
            ...a,
            status: 'Quarantined' as const,
            ...(a.status !== 'Quarantined' ? { statusHistory: recordStatus(a, 'Quarantined', { date: recordData.date }) } : {}),
            pasture: recordData.isolationLocation || a.pasture,
            notes: a.notes 
              ? `${a.notes} | Isolated in ${recordData.isolationLocation} (${recordData.estimatedIsolationDays || 7}d)` 
              : `Isolated in ${recordData.isolationLocation} (${recordData.estimatedIsolationDays || 7}d)`,
            updatedAt: new Date().toISOString()
          };
          syncManager.enqueueMutation('animals', a.id, 'update', updatedAnimal);
          return updatedAnimal;
        }
        return a;
      }));
    }

    return newRecord;
  };

  const updateMedicalRecord = (id: string, updates: Partial<MedicalRecord>) => {
    setMedicalRecords(prev => prev.map(m => m.id === id ? { ...m, ...updates } : m));
    syncManager.enqueueMutation('medicalRecords', id, 'update', updates);

    if (updates.moveToIsolation && updates.isolationLocation) {
      const targetMed = medicalRecords.find(m => m.id === id);
      if (targetMed) {
        setAnimals(prev => prev.map(a => {
          if (a.id === targetMed.animalId || a.tagNumber === targetMed.animalTag) {
            const updatedAnimal = {
              ...a,
              status: 'Quarantined' as const,
              ...(a.status !== 'Quarantined' ? { statusHistory: recordStatus(a, 'Quarantined', { date: updates.date || localDate() }) } : {}),
              pasture: updates.isolationLocation || a.pasture,
              updatedAt: new Date().toISOString()
            };
            syncManager.enqueueMutation('animals', a.id, 'update', updatedAnimal);
            return updatedAnimal;
          }
          return a;
        }));
      }
    }
  };

  const deleteMedicalRecord = (id: string) => {
    requireFarmOwner();
    setMedicalRecords(prev => prev.filter(m => m.id !== id));
    syncManager.enqueueMutation('medicalRecords', id, 'delete');
  };

  const endIsolation = (animalIdOrTag: string, returnPasture: string = 'North Ridge Pasture') => {
    setAnimals(prev => prev.map(a => {
      if (a.id === animalIdOrTag || a.tagNumber === animalIdOrTag) {
        const updatedAnimal = {
          ...a,
          status: 'Active' as const,
          ...(a.status !== 'Active' ? { statusHistory: recordStatus(a, 'Active') } : {}),
          pasture: returnPasture,
          updatedAt: new Date().toISOString()
        };
        syncManager.enqueueMutation('animals', a.id, 'update', updatedAnimal);
        return updatedAnimal;
      }
      return a;
    }));

    setMedicalRecords(prev => prev.map(m => {
      if ((m.animalId === animalIdOrTag || m.animalTag === animalIdOrTag) && m.moveToIsolation) {
        const updatedMed = { ...m, resolved: true };
        syncManager.enqueueMutation('medicalRecords', m.id, 'update', updatedMed);
        return updatedMed;
      }
      return m;
    }));
  };

  // Harvest CRUD
  const addHarvestYield = (data: Omit<HarvestYield, 'id'>): HarvestYield => {
    const newYield: HarvestYield = {
      ...data,
      id: `h-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    };
    setHarvestYields(prev => [newYield, ...prev]);
    syncManager.enqueueMutation('harvests', newYield.id, 'set', newYield);
    return newYield;
  };

  const updateHarvestYield = (id: string, updates: Partial<HarvestYield>) => {
    setHarvestYields(prev => prev.map(h => h.id === id ? { ...h, ...updates } : h));
    syncManager.enqueueMutation('harvests', id, 'update', updates);
  };

  const deleteHarvestYield = (id: string) => {
    requireFarmOwner();
    setHarvestYields(prev => prev.filter(h => h.id !== id));
    syncManager.enqueueMutation('harvests', id, 'delete');
  };

  // Animal Harvest (Wool, Fleece, Fiber) CRUD
  const addAnimalHarvest = (data: Omit<AnimalHarvest, 'id'>): AnimalHarvest => {
    const newAnimalHarvest: AnimalHarvest = {
      ...data,
      id: `ah-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    };
    setAnimalHarvests(prev => [newAnimalHarvest, ...prev]);
    syncManager.enqueueMutation('animalHarvests', newAnimalHarvest.id, 'set', newAnimalHarvest);
    return newAnimalHarvest;
  };

  const updateAnimalHarvest = (id: string, updates: Partial<AnimalHarvest>) => {
    setAnimalHarvests(prev => prev.map(ah => ah.id === id ? { ...ah, ...updates } : ah));
    syncManager.enqueueMutation('animalHarvests', id, 'update', updates);
  };

  const deleteAnimalHarvest = (id: string) => {
    requireFarmOwner();
    setAnimalHarvests(prev => prev.filter(ah => ah.id !== id));
    syncManager.enqueueMutation('animalHarvests', id, 'delete');
  };

  const getAnimalHarvestsForAnimal = (tagOrId: string): AnimalHarvest[] => {
    const normalized = tagOrId.trim().toUpperCase();
    return animalHarvests.filter(ah => 
      ah.animalId === tagOrId || 
      ah.animalTag.toUpperCase() === normalized
    );
  };

  // Breeding CRUD
  const addBreedingRecord = (recordData: Omit<BreedingRecord, 'id'>): BreedingRecord => {
    const newRecord: BreedingRecord = {
      ...recordData,
      id: `brd-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    };
    setBreedingRecords(prev => [newRecord, ...prev]);
    syncManager.enqueueMutation('breedingRecords', newRecord.id, 'set', newRecord);
    return newRecord;
  };

  const updateBreedingRecord = (id: string, updates: Partial<BreedingRecord>) => {
    setBreedingRecords(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
    syncManager.enqueueMutation('breedingRecords', id, 'update', updates);
  };

  const deleteBreedingRecord = (id: string) => {
    requireFarmOwner();
    setBreedingRecords(prev => prev.filter(b => b.id !== id));
    syncManager.enqueueMutation('breedingRecords', id, 'delete');
  };

  // Grazing Rotation CRUD
  const addGrazingRotation = (data: Omit<GrazingRotation, 'id' | 'createdAt'>): GrazingRotation => {
    const newRotation: GrazingRotation = {
      ...data,
      id: `rot-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString()
    };
    setGrazingRotations(prev => [newRotation, ...prev]);
    syncManager.enqueueMutation('grazingRotations', newRotation.id, 'set', newRotation);

    if (newRotation.status === 'Active') {
      const group = livestockGroups.find(g => g.id === newRotation.groupId);
      if (group) {
        setAnimals(prev => prev.map(a => {
          if (group.animalIds && group.animalIds.includes(a.id)) {
            const updatedAnimal = { ...a, pasture: newRotation.pastureName, updatedAt: new Date().toISOString() };
            syncManager.enqueueMutation('animals', a.id, 'update', updatedAnimal);
            return updatedAnimal;
          }
          return a;
        }));
      }
    }

    return newRotation;
  };

  const updateGrazingRotation = (id: string, updates: Partial<GrazingRotation>) => {
    setGrazingRotations(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
    syncManager.enqueueMutation('grazingRotations', id, 'update', updates);
  };

  const deleteGrazingRotation = (id: string) => {
    requireFarmOwner();
    setGrazingRotations(prev => prev.filter(r => r.id !== id));
    syncManager.enqueueMutation('grazingRotations', id, 'delete');
  };

  const addPasture = (pastureData: Omit<Pasture, 'id'>): Pasture => {
    const newPasture: Pasture = {
      ...pastureData,
      id: `pas-${Date.now()}`
    };
    setPastures(prev => [...prev, newPasture]);
    syncManager.enqueueMutation('pastures', newPasture.id, 'set', newPasture);
    return newPasture;
  };

  const addLivestockGroup = (groupData: Omit<LivestockGroup, 'id'>): LivestockGroup => {
    const newGroup: LivestockGroup = {
      ...groupData,
      id: `grp-${Date.now()}`
    };
    setLivestockGroups(prev => [...prev, newGroup]);
    syncManager.enqueueMutation('livestockGroups', newGroup.id, 'set', newGroup);
    return newGroup;
  };

  const quickMoveGroup = (groupId: string, toPastureId: string, durationDays: number = 7, notes?: string): GrazingRotation => {
    const group = livestockGroups.find(g => g.id === groupId);
    const targetPasture = pastures.find(p => p.id === toPastureId);
    const today = new Date().toISOString().split('T')[0];

    const endDate = new Date();
    endDate.setDate(endDate.getDate() + durationDays);
    const endDateStr = endDate.toISOString().split('T')[0];

    setGrazingRotations(prev => prev.map(r => {
      if (r.groupId === groupId && r.status === 'Active') {
        const updated = { ...r, status: 'Completed' as const, endDate: today };
        syncManager.enqueueMutation('grazingRotations', r.id, 'update', updated);
        return updated;
      }
      return r;
    }));

    const newRotation: GrazingRotation = {
      id: `rot-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      pastureId: toPastureId,
      pastureName: targetPasture ? targetPasture.name : 'Assigned Pasture',
      groupId: groupId,
      groupName: group ? group.name : 'Livestock Group',
      species: group ? group.species : 'Cattle',
      headCount: group ? group.headCount : 1,
      startDate: today,
      endDate: endDateStr,
      status: 'Active',
      entryForageHeightInches: 10,
      exitForageHeightInches: 4,
      notes: notes || `Quick rotated to ${targetPasture?.name || 'pasture'} on ${today}`,
      createdAt: new Date().toISOString()
    };

    setGrazingRotations(prev => [newRotation, ...prev]);
    syncManager.enqueueMutation('grazingRotations', newRotation.id, 'set', newRotation);

    if (group && targetPasture) {
      setAnimals(prev => prev.map(a => {
        if (group.animalIds && group.animalIds.includes(a.id)) {
          const updatedAnimal = { ...a, pasture: targetPasture.name, updatedAt: new Date().toISOString() };
          syncManager.enqueueMutation('animals', a.id, 'update', updatedAnimal);
          return updatedAnimal;
        }
        return a;
      }));
    }

    return newRotation;
  };

  const exportGrazingCSV = (): string => {
    const headers = ['Rotation ID', 'Pasture', 'Livestock Group', 'Species', 'Head Count', 'Start Date', 'End Date', 'Status', 'Entry Height (in)', 'Exit Height (in)', 'Notes'];
    const rows = grazingRotations.map(r => [
      `"${r.id}"`,
      `"${r.pastureName}"`,
      `"${r.groupName}"`,
      `"${r.species}"`,
      r.headCount,
      `"${r.startDate}"`,
      `"${r.endDate}"`,
      `"${r.status}"`,
      r.entryForageHeightInches || '',
      r.exitForageHeightInches || '',
      `"${(r.notes || '').replace(/"/g, '""')}"`
    ].join(','));
    return [headers.join(','), ...rows].join('\n');
  };

  // Progeny and Lineage helpers
  const getProgenyForAnimal = (tagOrId: string): Animal[] => {
    const normalized = tagOrId.trim().toUpperCase();
    return animals.filter(a => {
      const matchDam = (a.damTag && a.damTag.toUpperCase() === normalized) || a.damId === tagOrId;
      const matchSire = (a.sireTag && a.sireTag.toUpperCase() === normalized) || a.sireId === tagOrId;
      return matchDam || matchSire;
    });
  };

  const getParentsForAnimal = (animal: Animal): { dam?: Animal; sire?: Animal } => {
    const dam = animals.find(a => 
      (animal.damId && a.id === animal.damId) || 
      (animal.damTag && a.tagNumber.toUpperCase() === animal.damTag.toUpperCase())
    );
    const sire = animals.find(a => 
      (animal.sireId && a.id === animal.sireId) || 
      (animal.sireTag && a.tagNumber.toUpperCase() === animal.sireTag.toUpperCase())
    );
    return { dam, sire };
  };

  const getPedigreeTree = (animal: Animal): PedigreeNode => {
    const { dam, sire } = getParentsForAnimal(animal);

    let damNode: PedigreeNode | undefined;
    if (dam) {
      const damParents = getParentsForAnimal(dam);
      damNode = {
        animal: dam,
        tag: dam.tagNumber,
        name: dam.name,
        breed: dam.breed,
        dam: damParents.dam ? {
          animal: damParents.dam,
          tag: damParents.dam.tagNumber,
          name: damParents.dam.name,
          breed: damParents.dam.breed
        } : (dam.damTag || animal.maternalGrandDam ? {
          animal: null,
          tag: dam.damTag || animal.maternalGrandDam || 'Unknown Granddam',
          breed: dam.breed
        } : undefined),
        sire: damParents.sire ? {
          animal: damParents.sire,
          tag: damParents.sire.tagNumber,
          name: damParents.sire.name,
          breed: damParents.sire.breed
        } : (dam.sireTag || animal.maternalGrandSire ? {
          animal: null,
          tag: dam.sireTag || animal.maternalGrandSire || 'Unknown Grandsire',
          breed: dam.breed
        } : undefined)
      };
    } else if (animal.damTag) {
      damNode = {
        animal: null,
        tag: animal.damTag,
        name: animal.damName,
        breed: animal.breed,
        dam: animal.maternalGrandDam ? { animal: null, tag: animal.maternalGrandDam } : undefined,
        sire: animal.maternalGrandSire ? { animal: null, tag: animal.maternalGrandSire } : undefined
      };
    }

    let sireNode: PedigreeNode | undefined;
    if (sire) {
      const sireParents = getParentsForAnimal(sire);
      sireNode = {
        animal: sire,
        tag: sire.tagNumber,
        name: sire.name,
        breed: sire.breed,
        dam: sireParents.dam ? {
          animal: sireParents.dam,
          tag: sireParents.dam.tagNumber,
          name: sireParents.dam.name,
          breed: sireParents.dam.breed
        } : (sire.damTag || animal.paternalGrandDam ? {
          animal: null,
          tag: sire.damTag || animal.paternalGrandDam || 'Unknown Granddam',
          breed: sire.breed
        } : undefined),
        sire: sireParents.sire ? {
          animal: sireParents.sire,
          tag: sireParents.sire.tagNumber,
          name: sireParents.sire.name,
          breed: sireParents.sire.breed
        } : (sire.sireTag || animal.paternalGrandSire ? {
          animal: null,
          tag: sire.sireTag || animal.paternalGrandSire || 'Unknown Grandsire',
          breed: sire.breed
        } : undefined)
      };
    } else if (animal.sireTag) {
      sireNode = {
        animal: null,
        tag: animal.sireTag,
        name: animal.sireName,
        breed: animal.breed,
        dam: animal.paternalGrandDam ? { animal: null, tag: animal.paternalGrandDam } : undefined,
        sire: animal.paternalGrandSire ? { animal: null, tag: animal.paternalGrandSire } : undefined
      };
    }

    return {
      animal,
      tag: animal.tagNumber,
      name: animal.name,
      breed: animal.breed,
      dam: damNode,
      sire: sireNode
    };
  };

  const getMedicalRecordsForAnimal = (animalIdOrTag: string): MedicalRecord[] => {
    const normalized = animalIdOrTag.trim().toUpperCase();
    return medicalRecords.filter(m => 
      m.animalId === animalIdOrTag || 
      m.animalTag.toUpperCase() === normalized
    );
  };

  const getActiveWithdrawals = (): MedicalRecord[] => {
    const today = new Date().toISOString().split('T')[0];
    return medicalRecords.filter(m => {
      if (!m.withdrawalEndDate || m.withdrawalDays <= 0) return false;
      return m.withdrawalEndDate >= today;
    });
  };

  const getUpcomingMedicalTasks = (): MedicalRecord[] => {
    return medicalRecords.filter(m => Boolean(m.nextDueDate));
  };

  // Reset & Backup tools
  const resetToDemoData = () => {
    requireFarmOwner();
    localStorage.removeItem(farmCacheKey(STORAGE_KEYS.IS_CLEARED_FRESH, activeOwnerId, viewerId));
    setAnimals(INITIAL_ANIMALS);
    setMedicalRecords(INITIAL_MEDICAL_RECORDS);
    setHarvestYields(INITIAL_HARVEST_YIELDS);
    setAnimalHarvests(INITIAL_ANIMAL_HARVESTS);
    setBreedingRecords(INITIAL_BREEDING_RECORDS);
    setFields(INITIAL_FIELDS);
    setPastures(INITIAL_PASTURES);
    setLivestockGroups(INITIAL_LIVESTOCK_GROUPS);
    setGrazingRotations(INITIAL_GRAZING_ROTATIONS);
    setFieldNotes(INITIAL_FIELD_NOTES);

    [
      STORAGE_KEYS.ANIMALS,
      STORAGE_KEYS.MEDICAL,
      STORAGE_KEYS.HARVESTS,
      STORAGE_KEYS.ANIMAL_HARVESTS,
      STORAGE_KEYS.BREEDING,
      STORAGE_KEYS.FIELDS,
      STORAGE_KEYS.PASTURES,
      STORAGE_KEYS.LIVESTOCK_GROUPS,
      STORAGE_KEYS.GRAZING,
      STORAGE_KEYS.FIELD_NOTES
    ].forEach((key) => localStorage.removeItem(farmCacheKey(key, activeOwnerId, viewerId)));

    syncManager.clearQueue();
  };

  const clearAllData = async (options: { keepPastures?: boolean; newFarmName?: string } = {}) => {
    requireFarmOwner();
    const keepPastures = options.keepPastures ?? true;

    // 1. Mark as freshly cleared
    localStorage.setItem(farmCacheKey(STORAGE_KEYS.IS_CLEARED_FRESH, activeOwnerId, viewerId), 'true');

    // 2. Clear React state immediately
    setAnimals([]);
    setMedicalRecords([]);
    setHarvestYields([]);
    setAnimalHarvests([]);
    setBreedingRecords([]);
    setFieldNotes([]);
    setGrazingRotations([]);
    setLivestockGroups([]);
    if (!keepPastures) {
      setPastures([]);
      setFields([]);
    } else {
      setPastures(STARTER_PASTURES);
      setFields([]);
    }

    if (options.newFarmName && options.newFarmName.trim()) {
      setFarmName(options.newFarmName.trim());
    }

    // 3. Persist empty state in localStorage
    const emptyCollections: Array<[string, unknown]> = [
      [STORAGE_KEYS.ANIMALS, []],
      [STORAGE_KEYS.MEDICAL, []],
      [STORAGE_KEYS.HARVESTS, []],
      [STORAGE_KEYS.ANIMAL_HARVESTS, []],
      [STORAGE_KEYS.BREEDING, []],
      [STORAGE_KEYS.FIELD_NOTES, []],
      [STORAGE_KEYS.GRAZING, []],
      [STORAGE_KEYS.LIVESTOCK_GROUPS, []],
      [STORAGE_KEYS.FIELDS, []],
      [STORAGE_KEYS.PASTURES, keepPastures ? STARTER_PASTURES : []]
    ];
    emptyCollections.forEach(([key, value]) => {
      localStorage.setItem(farmCacheKey(key, activeOwnerId, viewerId), JSON.stringify(value));
    });

    // 4. Clear pending sync mutations so demo items are not queued
    syncManager.clearQueue();

    // 5. Delete only this signed-in account's Firestore documents.
    if (activeOwnerId) {
      const collectionsToWipe = [
        'animals', 'medicalRecords', 'harvests', 'animalHarvests',
        'breedingRecords', 'fieldNotes', 'grazingRotations', 'livestockGroups',
        'pastures', 'fields'
      ];

      for (const collectionName of collectionsToWipe) {
        const ownedDocs = await getDocs(query(
          collection(db, collectionName),
          where('ownerId', '==', activeOwnerId)
        ));
        for (let offset = 0; offset < ownedDocs.docs.length; offset += 450) {
          const batch = writeBatch(db);
          ownedDocs.docs.slice(offset, offset + 450).forEach((document) => batch.delete(document.ref));
          await batch.commit();
        }
      }
    }
  };

  const exportDataJSON = (): string => {
    return JSON.stringify({
      version: '1.0',
      exportedAt: new Date().toISOString(),
      animals,
      medicalRecords,
      harvestYields,
      animalHarvests,
      breedingRecords,
      fields,
      pastures,
      livestockGroups,
      grazingRotations
    }, null, 2);
  };

  const importDataJSON = (jsonStr: string): boolean => {
    requireFarmOwner();
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed.animals)) {
        setAnimals(parsed.animals);
        parsed.animals.forEach((a: Animal) => syncManager.enqueueMutation('animals', a.id, 'set', a));
      }
      if (Array.isArray(parsed.medicalRecords)) {
        setMedicalRecords(parsed.medicalRecords);
        parsed.medicalRecords.forEach((m: MedicalRecord) => syncManager.enqueueMutation('medicalRecords', m.id, 'set', m));
      }
      if (Array.isArray(parsed.harvestYields)) {
        setHarvestYields(parsed.harvestYields);
        parsed.harvestYields.forEach((h: HarvestYield) => syncManager.enqueueMutation('harvests', h.id, 'set', h));
      }
      if (Array.isArray(parsed.animalHarvests)) {
        setAnimalHarvests(parsed.animalHarvests);
        parsed.animalHarvests.forEach((ah: AnimalHarvest) => syncManager.enqueueMutation('animalHarvests', ah.id, 'set', ah));
      }
      if (Array.isArray(parsed.breedingRecords)) {
        setBreedingRecords(parsed.breedingRecords);
        parsed.breedingRecords.forEach((b: BreedingRecord) => syncManager.enqueueMutation('breedingRecords', b.id, 'set', b));
      }
      if (Array.isArray(parsed.fields)) setFields(parsed.fields);
      if (Array.isArray(parsed.pastures)) setPastures(parsed.pastures);
      if (Array.isArray(parsed.livestockGroups)) setLivestockGroups(parsed.livestockGroups);
      if (Array.isArray(parsed.grazingRotations)) setGrazingRotations(parsed.grazingRotations);
      return true;
    } catch {
      return false;
    }
  };

  const exportLivestockCSV = (): string => {
    const headers = ['Tag Number', 'Scrapie Tag', 'Name', 'Registration #', 'Horn Status', 'Breed', 'Species', 'Sex', 'DOB', 'Status', 'Status Date', 'Sale Amount ($)', 'Sold To', 'Pasture', 'Current Weight (lbs)', 'Sire Tag', 'Dam Tag', 'Progeny Count'];
    const rows = animals.map(a => {
      const progeny = getProgenyForAnimal(a.tagNumber);
      const currentStatus = currentStatusRecord(a);
      return [
        `"${a.tagNumber}"`,
        `"${(a.scrapieTag || '').replace(/"/g, '""')}"`,
        `"${a.name || ''}"`,
        `"${a.registrationNumber || ''}"`,
        `"${a.hornsDescription || ''}"`,
        `"${a.breed}"`,
        `"${a.species}"`,
        `"${a.sex}"`,
        `"${a.dateOfBirth}"`,
        `"${a.status}"`,
        `"${currentStatus?.date || ''}"`,
        currentStatus?.saleAmount ?? '',
        `"${(currentStatus?.soldTo || '').replace(/"/g, '""')}"`,
        `"${a.pasture || ''}"`,
        a.currentWeightLbs || '',
        `"${a.sireTag || ''}"`,
        `"${a.damTag || ''}"`,
        progeny.length
      ].join(',');
    });
    return [headers.join(','), ...rows].join('\n');
  };

  const exportHarvestCSV = (): string => {
    const headers = ['Date', 'Season', 'Crop', 'Variety', 'Field', 'Acres', 'Yield', 'Unit', 'Yield/Acre', 'Moisture %', 'Storage Location', 'Unit Price ($)', 'Total Value ($)'];
    const rows = harvestYields.map(h => [
      `"${h.date}"`,
      h.seasonYear,
      `"${h.cropName}"`,
      `"${h.cropVariety || ''}"`,
      `"${h.fieldName}"`,
      h.harvestedAcres,
      h.totalYield,
      `"${h.yieldUnit}"`,
      h.yieldPerAcre,
      h.moisturePercent ?? '',
      `"${h.storageLocation}"`,
      h.unitPrice ?? '',
      h.totalValue ?? ''
    ].join(','));
    return [headers.join(','), ...rows].join('\n');
  };

  const exportAnimalHarvestCSV = (): string => {
    const headers = ['Date', 'Season', 'Animal Tag', 'Animal Name', 'Harvest Type', 'Weight (lbs)', 'Quality', 'Color', 'Staple Length (in)', 'Micron (µ)', 'Storage Location', 'Price/lb ($)', 'Total Value ($)', 'Shearer/Operator', 'Notes'];
    const rows = animalHarvests.map(ah => [
      `"${ah.date}"`,
      ah.seasonYear,
      `"${ah.animalTag}"`,
      `"${ah.animalName || ''}"`,
      `"${ah.harvestType}"`,
      ah.weightLbs,
      `"${ah.quality}"`,
      `"${ah.color}"`,
      ah.stapleLengthInches ?? '',
      ah.micron ?? '',
      `"${ah.storageLocation}"`,
      ah.pricePerLb ?? '',
      ah.totalValue ?? '',
      `"${ah.shearerOrOperator || ''}"`,
      `"${ah.notes || ''}"`
    ].join(','));
    return [headers.join(','), ...rows].join('\n');
  };

  const exportMedicalCSV = (): string => {
    const headers = ['Date', 'Animal Tag', 'Type', 'Treatment/Medication', 'Dosage', 'Administered By', 'Withdrawal Days', 'Withdrawal End Date', 'Next Due Date', 'Cost ($)', 'Status'];
    const rows = medicalRecords.map(m => [
      `"${m.date}"`,
      `"${m.animalTag}"`,
      `"${m.type}"`,
      `"${m.title}"`,
      `"${m.dosage}"`,
      `"${m.administeredBy}"`,
      m.withdrawalDays,
      `"${m.withdrawalEndDate || ''}"`,
      `"${m.nextDueDate || ''}"`,
      m.cost ?? '',
      m.resolved ? 'Completed' : 'Active'
    ].join(','));
    return [headers.join(','), ...rows].join('\n');
  };

  // Aggregated summary stats
  const summary: FarmSummary = useMemo(() => {
    const speciesBreakdown: Record<Species, number> = {
      Cattle: 0,
      Sheep: 0,
      Goat: 0,
      Swine: 0,
      Equine: 0
    };

    let activeProgenyCount = 0;
    animals.forEach(a => {
      if (speciesBreakdown[a.species] !== undefined) {
        speciesBreakdown[a.species]++;
      }
      if (a.damTag || a.sireTag) {
        activeProgenyCount++;
      }
    });

    const activeWithdrawalCount = getActiveWithdrawals().length;
    const upcomingVaccinationsCount = getUpcomingMedicalTasks().length;

    let totalHarvestAcres = 0;
    let totalHarvestValue = 0;
    const cropYieldBreakdown: Record<string, { totalYield: number; unit: string; totalValue: number }> = {};

    harvestYields.forEach(h => {
      totalHarvestAcres += h.harvestedAcres;
      totalHarvestValue += (h.totalValue || 0);
      
      if (!cropYieldBreakdown[h.cropName]) {
        cropYieldBreakdown[h.cropName] = {
          totalYield: 0,
          unit: h.yieldUnit,
          totalValue: 0
        };
      }
      cropYieldBreakdown[h.cropName].totalYield += h.totalYield;
      cropYieldBreakdown[h.cropName].totalValue += (h.totalValue || 0);
    });

    let totalWoolWeightLbs = 0;
    let totalWoolValue = 0;
    animalHarvests.forEach(ah => {
      totalWoolWeightLbs += ah.weightLbs;
      totalWoolValue += (ah.totalValue || 0);
    });

    const activeGrazingRotationsCount = grazingRotations.filter(r => r.status === 'Active').length;
    const occupiedPasturesSet = new Set(
      grazingRotations.filter(r => r.status === 'Active').map(r => r.pastureId)
    );
    const occupiedPasturesCount = occupiedPasturesSet.size;

    return {
      totalAnimals: animals.length,
      speciesBreakdown,
      activeProgenyCount,
      activeWithdrawalCount,
      upcomingVaccinationsCount,
      totalHarvestAcres,
      totalHarvestValue,
      totalWoolWeightLbs,
      totalWoolValue,
      cropYieldBreakdown,
      activeGrazingRotationsCount,
      occupiedPasturesCount
    };
  }, [animals, medicalRecords, harvestYields, animalHarvests, grazingRotations]);

  return (
    <FarmContext.Provider value={{
      animals,
      medicalRecords,
      harvestYields,
      animalHarvests,
      breedingRecords,
      fields,
      pastures,
      livestockGroups,
      grazingRotations,
      fieldNotes,
      syncStatus,
      addFieldNote,
      updateFieldNote,
      deleteFieldNote,
      markNoteMigrated,
      addAnimal,
      batchAddAnimals,
      updateAnimal,
      deleteAnimal,
      addWeightRecord,
      addMedicalRecord,
      updateMedicalRecord,
      deleteMedicalRecord,
      endIsolation,
      addHarvestYield,
      updateHarvestYield,
      deleteHarvestYield,
      addAnimalHarvest,
      updateAnimalHarvest,
      deleteAnimalHarvest,
      getAnimalHarvestsForAnimal,
      exportAnimalHarvestCSV,
      addBreedingRecord,
      updateBreedingRecord,
      deleteBreedingRecord,
      addGrazingRotation,
      updateGrazingRotation,
      deleteGrazingRotation,
      addPasture,
      addLivestockGroup,
      quickMoveGroup,
      exportGrazingCSV,
      getProgenyForAnimal,
      getParentsForAnimal,
      getPedigreeTree,
      getMedicalRecordsForAnimal,
      getActiveWithdrawals,
      getUpcomingMedicalTasks,
      resetToDemoData,
      clearAllData,
      exportDataJSON,
      importDataJSON,
      exportLivestockCSV,
      exportHarvestCSV,
      exportMedicalCSV,
      farmName,
      setFarmName,
      farmIcon,
      setFarmIcon,
      summary
    }}>
      {children}
    </FarmContext.Provider>
  );
};

export const useFarm = () => {
  const context = useContext(FarmContext);
  if (!context) {
    throw new Error('useFarm must be used within a FarmProvider');
  }
  return context;
};
