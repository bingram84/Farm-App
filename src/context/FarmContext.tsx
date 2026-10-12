import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../utils/googleAuth';
import { collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { 
  Animal, 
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
  
  // Field Notes CRUD
  addFieldNote: (note: Omit<FieldNote, 'id' | 'createdAt' | 'status'>) => FieldNote;
  updateFieldNote: (id: string, updates: Partial<FieldNote>) => void;
  deleteFieldNote: (id: string) => void;
  markNoteMigrated: (noteId: string, animalId: string, animalTag: string) => void;

  // Animal CRUD
  addAnimal: (animal: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'>) => Animal;
  updateAnimal: (id: string, updates: Partial<Animal>) => void;
  deleteAnimal: (id: string) => void;
  addWeightRecord: (animalId: string, weightLbs: number, date?: string) => void;

  // Medical CRUD
  addMedicalRecord: (record: Omit<MedicalRecord, 'id'>) => MedicalRecord;
  updateMedicalRecord: (id: string, updates: Partial<MedicalRecord>) => void;
  deleteMedicalRecord: (id: string) => void;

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
  exportDataJSON: () => string;
  importDataJSON: (jsonStr: string) => boolean;
  exportLivestockCSV: () => string;
  exportHarvestCSV: () => string;
  exportMedicalCSV: () => string;

  // Summary
  summary: FarmSummary;
}

const FarmContext = createContext<FarmContextType | undefined>(undefined);

const STORAGE_KEYS = {
  ANIMALS: 'agricore_animals_v1',
  MEDICAL: 'agricore_medical_v1',
  HARVESTS: 'agricore_harvests_v1',
  ANIMAL_HARVESTS: 'agricore_animal_harvests_v1',
  BREEDING: 'agricore_breeding_v1',
  FIELDS: 'agricore_fields_v1',
  PASTURES: 'agricore_pastures_v1',
  LIVESTOCK_GROUPS: 'agricore_groups_v1',
  GRAZING: 'agricore_grazing_v1',
  FIELD_NOTES: 'agricore_field_notes_v1'
};

export const FarmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [fieldNotes, setFieldNotes] = useState<FieldNote[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FIELD_NOTES);
      return saved ? JSON.parse(saved) : INITIAL_FIELD_NOTES;
    } catch {
      return INITIAL_FIELD_NOTES;
    }
  });
  const [animals, setAnimals] = useState<Animal[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ANIMALS);
      return saved ? JSON.parse(saved) : INITIAL_ANIMALS;
    } catch {
      return INITIAL_ANIMALS;
    }
  });

  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MEDICAL);
      return saved ? JSON.parse(saved) : INITIAL_MEDICAL_RECORDS;
    } catch {
      return INITIAL_MEDICAL_RECORDS;
    }
  });

  const [harvestYields, setHarvestYields] = useState<HarvestYield[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HARVESTS);
      return saved ? JSON.parse(saved) : INITIAL_HARVEST_YIELDS;
    } catch {
      return INITIAL_HARVEST_YIELDS;
    }
  });

  const [animalHarvests, setAnimalHarvests] = useState<AnimalHarvest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ANIMAL_HARVESTS);
      return saved ? JSON.parse(saved) : INITIAL_ANIMAL_HARVESTS;
    } catch {
      return INITIAL_ANIMAL_HARVESTS;
    }
  });

  const [breedingRecords, setBreedingRecords] = useState<BreedingRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BREEDING);
      return saved ? JSON.parse(saved) : INITIAL_BREEDING_RECORDS;
    } catch {
      return INITIAL_BREEDING_RECORDS;
    }
  });

  const [fields, setFields] = useState<FieldPlot[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FIELDS);
      return saved ? JSON.parse(saved) : INITIAL_FIELDS;
    } catch {
      return INITIAL_FIELDS;
    }
  });

  const [pastures, setPastures] = useState<Pasture[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PASTURES);
      return saved ? JSON.parse(saved) : INITIAL_PASTURES;
    } catch {
      return INITIAL_PASTURES;
    }
  });

  const [livestockGroups, setLivestockGroups] = useState<LivestockGroup[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LIVESTOCK_GROUPS);
      return saved ? JSON.parse(saved) : INITIAL_LIVESTOCK_GROUPS;
    } catch {
      return INITIAL_LIVESTOCK_GROUPS;
    }
  });

  const [grazingRotations, setGrazingRotations] = useState<GrazingRotation[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.GRAZING);
      return saved ? JSON.parse(saved) : INITIAL_GRAZING_ROTATIONS;
    } catch {
      return INITIAL_GRAZING_ROTATIONS;
    }
  });

  // Firestore Real-Time Listener Synchronization
  useEffect(() => {
    const unsubAnimals = onSnapshot(
      collection(db, 'animals'),
      (snapshot) => {
        if (!snapshot.empty) {
          const remoteAnimals: Animal[] = [];
          snapshot.forEach((docSnap) => {
            remoteAnimals.push({ id: docSnap.id, ...docSnap.data() } as Animal);
          });
          setAnimals(remoteAnimals);
        }
      },
      (error) => {
        console.warn('Firestore animal sync status:', error.message);
      }
    );

    const unsubMedical = onSnapshot(
      collection(db, 'medicalRecords'),
      (snapshot) => {
        if (!snapshot.empty) {
          const remoteMed: MedicalRecord[] = [];
          snapshot.forEach((docSnap) => {
            remoteMed.push({ id: docSnap.id, ...docSnap.data() } as MedicalRecord);
          });
          setMedicalRecords(remoteMed);
        }
      },
      (error) => {
        console.warn('Firestore medical sync status:', error.message);
      }
    );

    const unsubHarvest = onSnapshot(
      collection(db, 'harvests'),
      (snapshot) => {
        if (!snapshot.empty) {
          const remoteH: HarvestYield[] = [];
          snapshot.forEach((docSnap) => {
            remoteH.push({ id: docSnap.id, ...docSnap.data() } as HarvestYield);
          });
          setHarvestYields(remoteH);
        }
      },
      (error) => {
        console.warn('Firestore harvest sync status:', error.message);
      }
    );

    const unsubNotes = onSnapshot(
      collection(db, 'fieldNotes'),
      (snapshot) => {
        if (!snapshot.empty) {
          const remoteNotes: FieldNote[] = [];
          snapshot.forEach((docSnap) => {
            remoteNotes.push({ id: docSnap.id, ...docSnap.data() } as FieldNote);
          });
          setFieldNotes(remoteNotes);
        }
      },
      (error) => {
        console.warn('Firestore field notes sync status:', error.message);
      }
    );

    return () => {
      unsubAnimals();
      unsubMedical();
      unsubHarvest();
      unsubNotes();
    };
  }, []);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.FIELD_NOTES, JSON.stringify(fieldNotes));
  }, [fieldNotes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ANIMALS, JSON.stringify(animals));
  }, [animals]);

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

    // Async write to Firestore if authenticated
    if (auth.currentUser) {
      setDoc(doc(db, 'fieldNotes', newNote.id), {
        ...newNote,
        ownerId: auth.currentUser.uid,
      }).catch(err => handleFirestoreError(err, OperationType.WRITE, 'fieldNotes'));
    }

    return newNote;
  };

  const updateFieldNote = (id: string, updates: Partial<FieldNote>) => {
    const now = new Date().toISOString();
    setFieldNotes(prev => prev.map(n => n.id === id ? { ...n, ...updates, updatedAt: now } : n));

    if (auth.currentUser) {
      setDoc(doc(db, 'fieldNotes', id), {
        ...updates,
        updatedAt: now,
        ownerId: auth.currentUser.uid,
      }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.UPDATE, 'fieldNotes'));
    }
  };

  const deleteFieldNote = (id: string) => {
    setFieldNotes(prev => prev.filter(n => n.id !== id));

    if (auth.currentUser) {
      deleteDoc(doc(db, 'fieldNotes', id))
        .catch(err => handleFirestoreError(err, OperationType.DELETE, 'fieldNotes'));
    }
  };

  const markNoteMigrated = (noteId: string, animalId: string, animalTag: string) => {
    updateFieldNote(noteId, {
      status: 'Migrated',
      migratedAnimalId: animalId,
      migratedAnimalTag: animalTag,
    });
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MEDICAL, JSON.stringify(medicalRecords));
  }, [medicalRecords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HARVESTS, JSON.stringify(harvestYields));
  }, [harvestYields]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ANIMAL_HARVESTS, JSON.stringify(animalHarvests));
  }, [animalHarvests]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BREEDING, JSON.stringify(breedingRecords));
  }, [breedingRecords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.FIELDS, JSON.stringify(fields));
  }, [fields]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PASTURES, JSON.stringify(pastures));
  }, [pastures]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LIVESTOCK_GROUPS, JSON.stringify(livestockGroups));
  }, [livestockGroups]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GRAZING, JSON.stringify(grazingRotations));
  }, [grazingRotations]);

  // Animal CRUD
  const addAnimal = (animalData: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'>): Animal => {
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
    setAnimals(prev => [newAnimal, ...prev]);
    return newAnimal;
  };

  const updateAnimal = (id: string, updates: Partial<Animal>) => {
    const now = new Date().toISOString();
    setAnimals(prev => prev.map(a => a.id === id ? { ...a, ...updates, updatedAt: now } : a));
  };

  const deleteAnimal = (id: string) => {
    setAnimals(prev => prev.filter(a => a.id !== id));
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
        return {
          ...a,
          currentWeightLbs: weightLbs,
          weights,
          updatedAt: new Date().toISOString()
        };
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
    return newRecord;
  };

  const updateMedicalRecord = (id: string, updates: Partial<MedicalRecord>) => {
    setMedicalRecords(prev => prev.map(m => m.id === id ? { ...m, ...updates } : m));
  };

  const deleteMedicalRecord = (id: string) => {
    setMedicalRecords(prev => prev.filter(m => m.id !== id));
  };

  // Harvest CRUD
  const addHarvestYield = (data: Omit<HarvestYield, 'id'>): HarvestYield => {
    const newYield: HarvestYield = {
      ...data,
      id: `h-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    };
    setHarvestYields(prev => [newYield, ...prev]);
    return newYield;
  };

  const updateHarvestYield = (id: string, updates: Partial<HarvestYield>) => {
    setHarvestYields(prev => prev.map(h => h.id === id ? { ...h, ...updates } : h));
  };

  const deleteHarvestYield = (id: string) => {
    setHarvestYields(prev => prev.filter(h => h.id !== id));
  };

  // Animal Harvest (Wool, Fleece, Fiber) CRUD
  const addAnimalHarvest = (data: Omit<AnimalHarvest, 'id'>): AnimalHarvest => {
    const newAnimalHarvest: AnimalHarvest = {
      ...data,
      id: `ah-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    };
    setAnimalHarvests(prev => [newAnimalHarvest, ...prev]);
    return newAnimalHarvest;
  };

  const updateAnimalHarvest = (id: string, updates: Partial<AnimalHarvest>) => {
    setAnimalHarvests(prev => prev.map(ah => ah.id === id ? { ...ah, ...updates } : ah));
  };

  const deleteAnimalHarvest = (id: string) => {
    setAnimalHarvests(prev => prev.filter(ah => ah.id !== id));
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
    return newRecord;
  };

  const updateBreedingRecord = (id: string, updates: Partial<BreedingRecord>) => {
    setBreedingRecords(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
  };

  const deleteBreedingRecord = (id: string) => {
    setBreedingRecords(prev => prev.filter(b => b.id !== id));
  };

  // Grazing Rotation CRUD
  const addGrazingRotation = (data: Omit<GrazingRotation, 'id' | 'createdAt'>): GrazingRotation => {
    const newRotation: GrazingRotation = {
      ...data,
      id: `rot-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString()
    };
    setGrazingRotations(prev => [newRotation, ...prev]);

    // If status is Active, update the pasture location of matching animals
    if (newRotation.status === 'Active') {
      const group = livestockGroups.find(g => g.id === newRotation.groupId);
      if (group) {
        setAnimals(prev => prev.map(a => {
          if (group.animalIds && group.animalIds.includes(a.id)) {
            return { ...a, pasture: newRotation.pastureName, updatedAt: new Date().toISOString() };
          }
          return a;
        }));
      }
    }

    return newRotation;
  };

  const updateGrazingRotation = (id: string, updates: Partial<GrazingRotation>) => {
    setGrazingRotations(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
  };

  const deleteGrazingRotation = (id: string) => {
    setGrazingRotations(prev => prev.filter(r => r.id !== id));
  };

  const addPasture = (pastureData: Omit<Pasture, 'id'>): Pasture => {
    const newPasture: Pasture = {
      ...pastureData,
      id: `pas-${Date.now()}`
    };
    setPastures(prev => [...prev, newPasture]);
    return newPasture;
  };

  const addLivestockGroup = (groupData: Omit<LivestockGroup, 'id'>): LivestockGroup => {
    const newGroup: LivestockGroup = {
      ...groupData,
      id: `grp-${Date.now()}`
    };
    setLivestockGroups(prev => [...prev, newGroup]);
    return newGroup;
  };

  const quickMoveGroup = (groupId: string, toPastureId: string, durationDays: number = 7, notes?: string): GrazingRotation => {
    const group = livestockGroups.find(g => g.id === groupId);
    const targetPasture = pastures.find(p => p.id === toPastureId);
    const today = new Date().toISOString().split('T')[0];

    const endDate = new Date();
    endDate.setDate(endDate.getDate() + durationDays);
    const endDateStr = endDate.toISOString().split('T')[0];

    // Complete any currently active rotation for this group
    setGrazingRotations(prev => prev.map(r => {
      if (r.groupId === groupId && r.status === 'Active') {
        return { ...r, status: 'Completed', endDate: today };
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

    // Update pasture location on animals belonging to group
    if (group && targetPasture) {
      setAnimals(prev => prev.map(a => {
        if (group.animalIds && group.animalIds.includes(a.id)) {
          return { ...a, pasture: targetPasture.name, updatedAt: new Date().toISOString() };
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

    // Build Dam branch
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

    // Build Sire branch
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
    setAnimals(INITIAL_ANIMALS);
    setMedicalRecords(INITIAL_MEDICAL_RECORDS);
    setHarvestYields(INITIAL_HARVEST_YIELDS);
    setAnimalHarvests(INITIAL_ANIMAL_HARVESTS);
    setBreedingRecords(INITIAL_BREEDING_RECORDS);
    setFields(INITIAL_FIELDS);
    setPastures(INITIAL_PASTURES);
    setLivestockGroups(INITIAL_LIVESTOCK_GROUPS);
    setGrazingRotations(INITIAL_GRAZING_ROTATIONS);

    localStorage.removeItem(STORAGE_KEYS.ANIMALS);
    localStorage.removeItem(STORAGE_KEYS.MEDICAL);
    localStorage.removeItem(STORAGE_KEYS.HARVESTS);
    localStorage.removeItem(STORAGE_KEYS.ANIMAL_HARVESTS);
    localStorage.removeItem(STORAGE_KEYS.BREEDING);
    localStorage.removeItem(STORAGE_KEYS.FIELDS);
    localStorage.removeItem(STORAGE_KEYS.PASTURES);
    localStorage.removeItem(STORAGE_KEYS.LIVESTOCK_GROUPS);
    localStorage.removeItem(STORAGE_KEYS.GRAZING);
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
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed.animals)) setAnimals(parsed.animals);
      if (Array.isArray(parsed.medicalRecords)) setMedicalRecords(parsed.medicalRecords);
      if (Array.isArray(parsed.harvestYields)) setHarvestYields(parsed.harvestYields);
      if (Array.isArray(parsed.animalHarvests)) setAnimalHarvests(parsed.animalHarvests);
      if (Array.isArray(parsed.breedingRecords)) setBreedingRecords(parsed.breedingRecords);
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
    const headers = ['Tag Number', 'Name', 'Registration #', 'Horn Status', 'Breed', 'Species', 'Sex', 'DOB', 'Status', 'Pasture', 'Current Weight (lbs)', 'Sire Tag', 'Dam Tag', 'Progeny Count'];
    const rows = animals.map(a => {
      const progeny = getProgenyForAnimal(a.tagNumber);
      return [
        `"${a.tagNumber}"`,
        `"${a.name || ''}"`,
        `"${a.registrationNumber || ''}"`,
        `"${a.hornsDescription || ''}"`,
        `"${a.breed}"`,
        `"${a.species}"`,
        `"${a.sex}"`,
        `"${a.dateOfBirth}"`,
        `"${a.status}"`,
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
      addFieldNote,
      updateFieldNote,
      deleteFieldNote,
      markNoteMigrated,
      addAnimal,
      updateAnimal,
      deleteAnimal,
      addWeightRecord,
      addMedicalRecord,
      updateMedicalRecord,
      deleteMedicalRecord,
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
      exportDataJSON,
      importDataJSON,
      exportLivestockCSV,
      exportHarvestCSV,
      exportMedicalCSV,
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
