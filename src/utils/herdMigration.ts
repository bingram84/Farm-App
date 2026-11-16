import { Animal, Species, Sex, AnimalStatus } from '../types/farm';

export interface ColumnMapping {
  tagNumber: number;
  name: number;
  species: number;
  breed: number;
  sex: number;
  dateOfBirth: number;
  currentWeightLbs: number;
  pasture: number;
  status: number;
  damTag: number;
  sireTag: number;
  registrationNumber: number;
  registeredAssociation: number;
  hornsDescription: number;
  rfid: number;
  colorMarkings: number;
  notes: number;
}

export interface ParsedMigrationRow {
  rowNumber: number;
  raw: string[];
  animal: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'>;
  isValid: boolean;
  warnings: string[];
  isExistingTag?: boolean;
}

export interface HerdSequenceConfig {
  prefix: string;
  startNumber: number;
  count: number;
  digits: number; // e.g. 3 for "001"
  suffix?: string;
  species: Species;
  breed: string;
  sex: Sex;
  birthSeasonYear: string; // e.g., "Spring 2024", "Fall 2023", "2024"
  pasture: string;
  averageWeightLbs?: number;
  status: AnimalStatus;
  hornsDescription?: string;
  notesPrefix?: string;
}

/**
 * Parses CSV or TSV string respecting quoted cells and escaped quotes
 */
export function parseCSVTable(text: string): string[][] {
  const lines: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let insideQuotes = false;

  const cleanText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentCell += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if ((char === ',' || char === '\t') && !insideQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (char === '\n' && !insideQuotes) {
      currentRow.push(currentCell.trim());
      if (currentRow.some(cell => cell.length > 0)) {
        lines.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some(cell => cell.length > 0)) {
      lines.push(currentRow);
    }
  }

  return lines;
}

/**
 * Guesses species from breed or raw text if not explicitly provided
 */
export function inferSpecies(breed: string, rawText: string = ''): Species {
  const combined = `${breed} ${rawText}`.toLowerCase();
  
  // Cattle
  if (/angus|hereford|holstein|simmental|charolais|brahman|limousin|beefmaster|wagyu|shorthorn|longhorn|cow|bull|heifer|steer|calf|calves|cattle|bovine/.test(combined)) {
    return 'Cattle';
  }
  // Sheep
  if (/dorper|katahdin|merino|suffolk|hampshire|texel|st\.? croix|barbados|ewe|ram|lamb|wether|sheep|ovine|fleece|wool/.test(combined)) {
    return 'Sheep';
  }
  // Goat
  if (/boer|nubian|nigerian dwarf|kiko|alpine|saanens|la mancha|spanish goat|pygmy|doe|buck|kid|goat|caprine/.test(combined)) {
    return 'Goat';
  }
  // Swine
  if (/berkshire|duroc|yorkshire|hampshire pig|landrace|chester white|tamworth|sow|boar|gilt|barrow|pig|piglet|hog|swine/.test(combined)) {
    return 'Swine';
  }
  // Equine
  if (/quarter horse|thoroughbred|arabian|morgan|appaloosa|draft|paint horse|clydesdale|mare|stallion|gelding|colt|filly|horse|equine|pony|donkey|mule/.test(combined)) {
    return 'Equine';
  }

  return 'Cattle'; // Default livestock
}

/**
 * Normalizes Sex string
 */
export function normalizeSex(val: string): Sex {
  const s = val.trim().toLowerCase();
  if (/^(f|female|cow|heifer|ewe|doe|sow|gilt|mare|filly)$/i.test(s)) return 'Female';
  if (/^(m|male|bull|ram|buck|boar|stallion|colt)$/i.test(s)) return 'Male';
  if (/^(wether|weather)$/i.test(s)) return 'Wether';
  if (/^(steer)$/i.test(s)) return 'Steer';
  if (/^(barrow)$/i.test(s)) return 'Barrow';
  if (/castrated|neutered|cut/.test(s)) return 'Wether';
  return 'Female';
}

/**
 * Normalizes AnimalStatus string
 */
export function normalizeStatus(val: string): AnimalStatus {
  const s = val.trim().toLowerCase();
  if (/sold/.test(s)) return 'Sold';
  if (/quarantine|isolate|sick/.test(s)) return 'Quarantined';
  if (/cull/.test(s)) return 'Cull';
  if (/deceased|dead|died/.test(s)) return 'Deceased';
  if (/nursing|lactating/.test(s)) return 'Nursing';
  return 'Active';
}

/**
 * Normalizes date or approximate age string into YYYY-MM-DD
 */
export function normalizeDate(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) {
    // Default to 1 year ago today if unspecified
    const d = new Date();
    d.setFullYear(d.getFullYear() - 1);
    return d.toISOString().split('T')[0];
  }

  // Check ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // Check MM/DD/YYYY or M/D/YYYY
  const mdy = trimmed.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (mdy) {
    const [, month, day, year] = mdy;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  // Check 4-digit Year only (e.g., "2023" -> "2023-04-01")
  if (/^\d{4}$/.test(trimmed)) {
    return `${trimmed}-04-01`;
  }

  // Check approximate age like "2 yrs", "18 mo", "3 years"
  const ageYrMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*(?:yr|year|years|y)/i);
  if (ageYrMatch) {
    const yrs = parseFloat(ageYrMatch[1]);
    const d = new Date();
    d.setTime(d.getTime() - yrs * 365.25 * 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  }

  const ageMoMatch = trimmed.match(/^(\d+)\s*(?:mo|month|months|m)/i);
  if (ageMoMatch) {
    const mos = parseInt(ageMoMatch[1], 10);
    const d = new Date();
    d.setMonth(d.getMonth() - mos);
    return d.toISOString().split('T')[0];
  }

  // Try standard Date parsing
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  // Default fallback
  const fallback = new Date();
  fallback.setFullYear(fallback.getFullYear() - 1);
  return fallback.toISOString().split('T')[0];
}

/**
 * Auto-detects columns from header row
 */
export function detectColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {
    tagNumber: -1,
    name: -1,
    species: -1,
    breed: -1,
    sex: -1,
    dateOfBirth: -1,
    currentWeightLbs: -1,
    pasture: -1,
    status: -1,
    damTag: -1,
    sireTag: -1,
    registrationNumber: -1,
    registeredAssociation: -1,
    hornsDescription: -1,
    rfid: -1,
    colorMarkings: -1,
    notes: -1,
  };

  headers.forEach((header, index) => {
    const h = header.toLowerCase().replace(/[^a-z0-9]/g, '');

    // Tag Number
    if (mapping.tagNumber === -1 && /^(tag|tagnumber|eartag|tagid|visualid|animalid|id|number|cowtag|sheeptag)$/.test(h)) {
      mapping.tagNumber = index;
    }
    // Name
    else if (mapping.name === -1 && /^(name|animalname|cowname|label|title)$/.test(h)) {
      mapping.name = index;
    }
    // Species
    else if (mapping.species === -1 && /^(species|animaltype|type|category)$/.test(h)) {
      mapping.species = index;
    }
    // Breed
    else if (mapping.breed === -1 && /^(breed|genetics|variety)$/.test(h)) {
      mapping.breed = index;
    }
    // Sex
    else if (mapping.sex === -1 && /^(sex|gender)$/.test(h)) {
      mapping.sex = index;
    }
    // DOB
    else if (mapping.dateOfBirth === -1 && /^(dob|dateofbirth|birthdate|birth|borndate|age|birthyear)$/.test(h)) {
      mapping.dateOfBirth = index;
    }
    // Weight
    else if (mapping.currentWeightLbs === -1 && /^(weight|currentweight|currentweightlbs|weightlbs|lbs|weightinlbs|scale)$/.test(h)) {
      mapping.currentWeightLbs = index;
    }
    // Pasture
    else if (mapping.pasture === -1 && /^(pasture|field|pen|paddock|location|barn|barnpen)$/.test(h)) {
      mapping.pasture = index;
    }
    // Status
    else if (mapping.status === -1 && /^(status|animalstatus|condition|healthstatus|state)$/.test(h)) {
      mapping.status = index;
    }
    // Dam Tag
    else if (mapping.damTag === -1 && /^(dam|damtag|damid|mother|mothertag|damnumber|mom)$/.test(h)) {
      mapping.damTag = index;
    }
    // Sire Tag
    else if (mapping.sireTag === -1 && /^(sire|siretag|sireid|father|fathertag|sirenumber|dad)$/.test(h)) {
      mapping.sireTag = index;
    }
    // Registration Number
    else if (mapping.registrationNumber === -1 && /^(reg|registration|registrationnumber|regno|regnumber|assnnumber)$/.test(h)) {
      mapping.registrationNumber = index;
    }
    // Registered Association
    else if (mapping.registeredAssociation === -1 && /^(association|registeredassociation|assn|registry|breedregistry)$/.test(h)) {
      mapping.registeredAssociation = index;
    }
    // Horn Status
    else if (mapping.hornsDescription === -1 && /^(horns|hornstatus|horndescription|hornsdescription|polled|scurs)$/.test(h)) {
      mapping.hornsDescription = index;
    }
    // RFID / EID
    else if (mapping.rfid === -1 && /^(rfid|eid|electronicid|840tag|eidtag|microchip)$/.test(h)) {
      mapping.rfid = index;
    }
    // Color / Markings
    else if (mapping.colorMarkings === -1 && /^(color|colormarkings|markings|coat|colorpattern)$/.test(h)) {
      mapping.colorMarkings = index;
    }
    // Notes
    else if (mapping.notes === -1 && /^(notes|comments|remarks|description|observation)$/.test(h)) {
      mapping.notes = index;
    }
  });

  // Fallback: If tagNumber wasn't matched, check if first column is non-empty
  if (mapping.tagNumber === -1 && headers.length > 0) {
    mapping.tagNumber = 0;
  }

  return mapping;
}

/**
 * Converts parsed table rows into typed animal objects using column mapping
 */
export function transformRowsToAnimals(
  rows: string[][],
  mapping: ColumnMapping,
  existingTags: Set<string>,
  defaultPasture: string = 'Main Pasture'
): ParsedMigrationRow[] {
  return rows.map((row, idx) => {
    const warnings: string[] = [];

    const getVal = (colIdx: number): string => {
      if (colIdx >= 0 && colIdx < row.length) {
        return (row[colIdx] || '').trim();
      }
      return '';
    };

    let tag = getVal(mapping.tagNumber);
    if (!tag) {
      tag = `TAG-${String(idx + 1).padStart(3, '0')}`;
      warnings.push(`Empty tag number; auto-generated as ${tag}`);
    }

    const breed = getVal(mapping.breed) || 'Crossbred';
    const rawSpecies = getVal(mapping.species);
    const species: Species = rawSpecies 
      ? (['Cattle', 'Sheep', 'Goat', 'Swine', 'Equine'].includes(rawSpecies) 
          ? rawSpecies as Species 
          : inferSpecies(breed, rawSpecies))
      : inferSpecies(breed, row.join(' '));

    const rawSex = getVal(mapping.sex);
    const sex = rawSex ? normalizeSex(rawSex) : 'Female';

    const name = getVal(mapping.name) || `${breed} #${tag}`;
    const dateOfBirth = normalizeDate(getVal(mapping.dateOfBirth));
    const pasture = getVal(mapping.pasture) || defaultPasture;
    const status = normalizeStatus(getVal(mapping.status));

    const rawWeight = getVal(mapping.currentWeightLbs);
    const weightNum = parseFloat(rawWeight.replace(/[^0-9\.]/g, ''));
    const currentWeightLbs = !isNaN(weightNum) && weightNum > 0 ? weightNum : undefined;

    const damTag = getVal(mapping.damTag) || undefined;
    const sireTag = getVal(mapping.sireTag) || undefined;
    const registrationNumber = getVal(mapping.registrationNumber) || undefined;
    const registeredAssociation = getVal(mapping.registeredAssociation) || undefined;
    const hornsDescription = getVal(mapping.hornsDescription) || undefined;
    const rfid = getVal(mapping.rfid) || undefined;
    const colorMarkings = getVal(mapping.colorMarkings) || undefined;
    const notes = getVal(mapping.notes) || undefined;

    const isExisting = existingTags.has(tag.toUpperCase());
    if (isExisting) {
      warnings.push(`Ear Tag ${tag} already exists on farm`);
    }

    const animal: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'> = {
      tagNumber: tag,
      name,
      species,
      breed,
      sex,
      dateOfBirth,
      status,
      pasture,
      currentWeightLbs,
      damTag,
      sireTag,
      registrationNumber,
      registeredAssociation,
      hornsDescription,
      rfid,
      colorMarkings,
      notes
    };

    return {
      rowNumber: idx + 1,
      raw: row,
      animal,
      isValid: true,
      warnings,
      isExistingTag: isExisting
    };
  });
}

/**
 * Generates sequential batch of animals for commercial herds or flocks
 */
export function generateFlockHerdBatch(
  config: HerdSequenceConfig,
  existingTags: Set<string>
): ParsedMigrationRow[] {
  const result: ParsedMigrationRow[] = [];
  const now = new Date();

  // Compute approximate DOB from season/year
  let calculatedDOB = now.toISOString().split('T')[0];
  const yearMatch = config.birthSeasonYear.match(/\b(19\d\d|20\d\d)\b/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : now.getFullYear() - 1;
  const isSpring = /spring|mar|apr|may/i.test(config.birthSeasonYear);
  const isFall = /fall|autumn|sep|oct|nov/i.test(config.birthSeasonYear);

  if (isSpring) {
    calculatedDOB = `${year}-04-15`;
  } else if (isFall) {
    calculatedDOB = `${year}-09-15`;
  } else {
    calculatedDOB = `${year}-03-01`;
  }

  for (let i = 0; i < config.count; i++) {
    const num = config.startNumber + i;
    const numStr = String(num).padStart(config.digits, '0');
    const tag = `${config.prefix.trim()}${numStr}${config.suffix ? config.suffix.trim() : ''}`;
    const isExisting = existingTags.has(tag.toUpperCase());
    const warnings: string[] = [];

    if (isExisting) {
      warnings.push(`Tag ${tag} already exists in registry`);
    }

    const animal: Omit<Animal, 'id' | 'createdAt' | 'updatedAt'> = {
      tagNumber: tag,
      name: `${config.breed} #${numStr}`,
      species: config.species,
      breed: config.breed.trim(),
      sex: config.sex,
      dateOfBirth: calculatedDOB,
      status: config.status,
      pasture: config.pasture.trim() || 'Main Pasture',
      currentWeightLbs: config.averageWeightLbs,
      hornsDescription: config.hornsDescription,
      notes: config.notesPrefix ? `${config.notesPrefix} (Batch Migrated)` : 'Batch Migrated Herd'
    };

    result.push({
      rowNumber: i + 1,
      raw: [tag, animal.name, config.species, config.breed, config.sex, calculatedDOB, String(config.averageWeightLbs || '')],
      animal,
      isValid: true,
      warnings,
      isExistingTag: isExisting
    });
  }

  return result;
}

/**
 * Ready-to-download CSV template with header descriptions and multi-species sample rows
 */
export function generateHerdMigrationTemplateCSV(): string {
  const headers = [
    'Tag Number',
    'Name',
    'Species',
    'Breed',
    'Sex',
    'Date of Birth',
    'Current Weight (lbs)',
    'Pasture',
    'Status',
    'Dam Tag',
    'Sire Tag',
    'Registration Number',
    'Registered Association',
    'Horn Status',
    'RFID',
    'Color Markings',
    'Notes'
  ];

  const sampleRows = [
    [
      'ANG-101',
      'Black Velvet',
      'Cattle',
      'Black Angus',
      'Female',
      '2022-03-15',
      '1280',
      'North Ridge Pasture',
      'Active',
      'ANG-012',
      'ANG-SIRE-01',
      'AAA-19820491',
      'American Angus Association',
      'Polled (Hornless)',
      '840003219482910',
      'Solid Black',
      'Top producing dam; calm disposition'
    ],
    [
      'ANG-102',
      'Thunder Strike',
      'Cattle',
      'Black Angus',
      'Male',
      '2021-04-10',
      '1950',
      'Bull Pasture A',
      'Active',
      '',
      '',
      'AAA-18940210',
      'American Angus Association',
      'Polled (Hornless)',
      '840003219482911',
      'Solid Black, deep chest',
      'Herd sire; high weaning weight genetics'
    ],
    [
      'DOR-201',
      'Daisy',
      'Sheep',
      'Dorper',
      'Female',
      '2023-02-20',
      '145',
      'East Meadow',
      'Active',
      'DOR-105',
      '',
      '',
      '',
      'Polled (Hornless)',
      '',
      'White body with black head',
      'Twin bearer; shedding clean'
    ],
    [
      'DOR-202',
      'Rambo',
      'Sheep',
      'Dorper',
      'Male',
      '2022-03-12',
      '220',
      'East Meadow',
      'Active',
      '',
      '',
      '',
      '',
      'Polled (Hornless)',
      '',
      'Black head and neck',
      'Registered flock ram'
    ],
    [
      'BOER-301',
      'Bella',
      'Goat',
      'Boer',
      'Female',
      '2023-04-05',
      '110',
      'Barn Pen 2',
      'Active',
      '',
      '',
      'ABGA-984210',
      'American Boer Goat Assn',
      'Horned',
      '',
      'Traditional red head white body',
      'Excellent mothering instinct'
    ],
    [
      'BERK-401',
      'Penny',
      'Swine',
      'Berkshire',
      'Female',
      '2023-06-18',
      '285',
      'South Paddock',
      'Active',
      '',
      '',
      'ABA-49210',
      'American Berkshire Assn',
      '',
      '',
      'Black with 6 white points',
      'Bred for fall farrowing'
    ]
  ];

  const escapeCSV = (field: string) => {
    if (field.includes(',') || field.includes('"') || field.includes('\n')) {
      return `"${field.replace(/"/g, '""')}"`;
    }
    return field;
  };

  const headerLine = headers.map(escapeCSV).join(',');
  const rowLines = sampleRows.map(row => row.map(escapeCSV).join(','));

  return [headerLine, ...rowLines].join('\n');
}
