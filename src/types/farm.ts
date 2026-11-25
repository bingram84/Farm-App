export interface FieldNote {
  id: string;
  motherTag: string; // MANDATORY: Mother / Dam tag number
  description: string; // MANDATORY: Field observation / birth notes / markings
  birthDate?: string; // YYYY-MM-DD
  fatherTag?: string; // Sire tag number
  breed?: string; // Breed
  sex?: Sex; // Gender
  species?: Species; // Species (Cattle, Sheep, Goat, etc.)
  suggestedTag?: string; // Ear tag if assigned in field
  registrationNumber?: string; // Optional registration number
  hornsDescription?: string; // Optional horn description
  status: 'Pending' | 'Migrated';
  migratedAnimalId?: string;
  migratedAnimalTag?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ActiveTab = 'dashboard' | 'livestock' | 'grazing' | 'harvest' | 'medical' | 'breeding' | 'calendar' | 'field-notes';

export type Species = 'Cattle' | 'Sheep' | 'Goat' | 'Swine' | 'Equine';

export type Sex = 'Female' | 'Male' | 'Wether' | 'Steer' | 'Barrow';

export type AnimalStatus = 'Active' | 'Sold' | 'Quarantined' | 'Cull' | 'Deceased' | 'Nursing';

export interface AnimalStatusRecord {
  status: AnimalStatus;
  date: string;
  saleAmount?: number;
  soldTo?: string;
}

export type MedicalRecordType = 
  | 'Vaccination' 
  | 'Medication' 
  | 'Deworming' 
  | 'Routine Checkup' 
  | 'Hoof Care' 
  | 'Injury & Treatment' 
  | 'Breeding Exam' 
  | 'Lab Test';

export interface MedicalRecord {
  id: string;
  animalId: string; // references Animal.id
  animalTag: string; // denormalized for quick reference
  date: string; // YYYY-MM-DD
  type: MedicalRecordType;
  title: string; // e.g. "Bovi-Shield Gold FP5", "Ivermectin Pour-On"
  dosage: string; // e.g. "5 mL SC", "20 mL topical"
  administeredBy: string; // e.g. "Dr. Sarah Adams, DVM" or "Farm Lead Joe"
  withdrawalDays: number; // 0 if none
  withdrawalEndDate?: string; // computed date
  nextDueDate?: string; // for booster vaccination
  notes: string;
  cost?: number;
  batchOrLotNumber?: string;
  resolved: boolean;
  
  // Isolation & Quarantine fields
  moveToIsolation?: boolean;
  isolationLocation?: string; // e.g. "Barn Sick Bay Pen 1", "West Hospital Pen B"
  estimatedIsolationDays?: number; // e.g. 7 days
  isolationEndDate?: string; // YYYY-MM-DD
  isolationReason?: string;
}

export interface WeightRecord {
  id: string;
  date: string;
  weightLbs: number;
  notes?: string;
}

export interface Animal {
  id: string;
  tagNumber: string; // Ear tag, e.g., "ANG-401", "TX-892"
  rfid?: string;
  scrapieTag?: string;
  name: string; // e.g., "Black Pearl", "Thunder", "Daisy"
  breed: string; // e.g., "Black Angus", "Hereford", "Dorper", "Berkshire"
  species: Species;
  sex: Sex;
  dateOfBirth: string; // YYYY-MM-DD
  status: AnimalStatus;
  statusHistory?: AnimalStatusRecord[];
  pasture: string; // e.g., "North Ridge Pasture", "Barn Pen 3"
  currentWeightLbs?: number;
  birthWeightLbs?: number;
  weaningWeightLbs?: number;
  
  // Lineage / Pedigree
  damId?: string; // Mother animal ID in system (if present)
  damTag?: string; // Mother Tag Number
  damName?: string;
  sireId?: string; // Father animal ID in system (if present)
  sireTag?: string; // Father Tag Number
  sireName?: string;
  
  // Extended Pedigree (Grandparents for display)
  maternalGrandSire?: string;
  maternalGrandDam?: string;
  paternalGrandSire?: string;
  paternalGrandDam?: string;

  colorMarkings?: string;
  notes?: string;
  registeredAssociation?: string; // e.g. "American Angus Association"
  registrationNumber?: string; // Alphanumeric or numeric, not required (e.g. "AAA-198204", "893021")
  hornsDescription?: string; // e.g. "Polled (Hornless)", "Horned", "Dehorned", "Scurs", "Tipped"
  weights?: WeightRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface BreedingRecord {
  id: string;
  damId: string;
  damTag: string;
  damName: string;
  sireTag: string;
  sireName?: string;
  species: Species;
  breedingDate: string; // YYYY-MM-DD
  method: 'Natural Service' | 'Artificial Insemination' | 'Embryo Transfer';
  expectedDueDate: string; // computed from gestation period
  confirmedPregnant: boolean;
  notes?: string;
  outcome?: 'Pending' | 'Delivered' | 'Open / Not Bred' | 'Lost';
  progenyId?: string;
}

export interface HarvestYield {
  id: string;
  date: string; // YYYY-MM-DD
  cropName: string; // e.g., "Alfalfa Hay", "Feed Corn", "Hard Red Winter Wheat", "Soybeans"
  cropVariety?: string; // e.g., "Pioneer 1197", "DroughtGard 22"
  fieldId?: string;
  fieldName: string; // e.g., "North 40 River Bottom", "East Pivot Field"
  harvestedAcres: number;
  totalYield: number; // numeric yield
  yieldUnit: 'Tons' | 'Bushels' | 'Bales' | 'Lbs' | 'Cwt';
  yieldPerAcre: number; // computed
  moisturePercent?: number; // e.g., 14.5%
  qualityGrade?: string; // e.g., "Prime RFV 175", "#1 Yellow", "Test Wt 59 lbs"
  storageLocation: string; // e.g., "Grain Bin #3", "Hay Shed B", "Sold Direct"
  unitPrice?: number; // Price per ton / bushel / bale in USD
  totalValue?: number; // computed total estimated revenue
  operator?: string;
  equipment?: string;
  notes?: string;
  seasonYear: number;
}

export type AnimalHarvestType = 'Wool / Fleece' | 'Mohair' | 'Cashmere' | 'Raw Fiber' | 'Milk Yield';

export interface AnimalHarvest {
  id: string;
  animalId: string;
  animalTag: string; // Ear tag identifier
  animalName?: string;
  date: string; // YYYY-MM-DD
  harvestType: AnimalHarvestType;
  weightLbs: number; // Fleece / clip weight in lbs
  quality: string; // e.g. "Fine 20.5µ", "Grade 1 Superfine", "Staple 4.0 in, High Crimp"
  color: string; // e.g. "Natural White", "Cream", "Silver Grey", "Moorit Brown", "Jet Black"
  stapleLengthInches?: number;
  micron?: number;
  cleanYieldPercent?: number; // e.g. 70%
  shearerOrOperator?: string;
  storageLocation: string; // e.g. "Wool Sack #04", "East Loft Bin B"
  pricePerLb?: number; // e.g. $4.50
  totalValue?: number; // computed: weightLbs * pricePerLb
  notes?: string;
  seasonYear: number;
}

export interface FieldPlot {
  id: string;
  name: string;
  acres: number;
  currentCrop?: string;
  soilType?: string;
  irrigation: 'Dryland' | 'Center Pivot' | 'Drip' | 'Flood';
  notes?: string;
}

export interface Pasture {
  id: string;
  name: string;
  acres: number;
  forageType: string; // e.g. "Orchardgrass & Clover", "Native Prairie & Brome"
  waterSource?: string; // e.g. "Automatic Waterer", "Creek Access"
  targetRestDays: number; // e.g. 25-30 days
  maxCapacityHead?: number;
  fencingType?: string;
  notes?: string;
}

export interface LivestockGroup {
  id: string;
  name: string; // e.g. "Main Angus Cow-Calf Herd", "Replacement Heifers"
  species: Species;
  headCount: number;
  color: string; // theme color key (e.g. 'emerald', 'sky', 'amber', 'purple', 'rose')
  animalIds?: string[]; // IDs of animals belonging to this group
  notes?: string;
}

export interface GrazingRotation {
  id: string;
  pastureId: string;
  pastureName: string;
  groupId: string;
  groupName: string;
  species: Species;
  headCount: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: 'Active' | 'Scheduled' | 'Completed';
  entryForageHeightInches?: number;
  exitForageHeightInches?: number;
  notes?: string;
  createdAt: string;
}

export interface FarmSummary {
  totalAnimals: number;
  speciesBreakdown: Record<Species, number>;
  activeProgenyCount: number;
  activeWithdrawalCount: number;
  upcomingVaccinationsCount: number;
  totalHarvestAcres: number;
  totalHarvestValue: number;
  totalWoolWeightLbs: number;
  totalWoolValue: number;
  cropYieldBreakdown: Record<string, { totalYield: number; unit: string; totalValue: number }>;
  activeGrazingRotationsCount?: number;
  occupiedPasturesCount?: number;
}
