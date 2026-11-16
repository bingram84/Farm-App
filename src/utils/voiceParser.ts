import { Animal, FieldPlot, Species, Sex, MedicalRecordType, AnimalHarvestType, MedicalRecord, BreedingRecord, GrazingRotation, Pasture } from '../types/farm';
import { detectBriefingCategory, generateVoiceBriefing } from './voiceBriefing';

export type ParsedActionType = 
  | 'add_wool' 
  | 'add_animal' 
  | 'add_crop_harvest' 
  | 'add_medical' 
  | 'add_weight' 
  | 'add_breeding'
  | 'add_grazing'
  | 'add_note'
  | 'farm_briefing'
  | 'query_pasture_rotations'
  | 'query_sick_animals'
  | 'query_birthing_watch'
  | 'query_calendar_overview'
  | 'query_briefing_overview';

export interface ParsedVoiceAction {
  type: ParsedActionType;
  title: string;
  summary: string;
  confidence: number;
  data: Record<string, any>;
}

// Convert common spoken number words to numerals
function parseSpokenNumbers(text: string): string {
  const numberWords: Record<string, string> = {
    zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5',
    six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
    eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15',
    sixteen: '16', seventeen: '17', eighteen: '18', nineteen: '19', twenty: '20',
    thirty: '30', forty: '40', fifty: '50', sixty: '60', seventy: '70',
    eighty: '80', ninety: '90', hundred: '100', thousand: '1000'
  };

  let cleaned = text.toLowerCase();
  
  // Replace "point" with "." when between digits
  cleaned = cleaned.replace(/(\d+)\s+point\s+(\d+)/gi, '$1.$2');

  for (const [word, digit] of Object.entries(numberWords)) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    cleaned = cleaned.replace(regex, digit);
  }

  // Combine twenty five -> 20 5 -> handled loosely
  cleaned = cleaned.replace(/(\d+)\s+point\s+(\d+)/gi, '$1.$2');
  return cleaned;
}

// Extract Ear Tag from transcript
function extractTag(text: string, knownAnimals: Animal[]): { tag: string; matchedAnimal?: Animal } {
  // Check against known tags first
  for (const animal of knownAnimals) {
    const cleanTag = animal.tagNumber.toLowerCase().replace(/[-_]/g, '');
    const cleanText = text.toLowerCase().replace(/[-_]/g, '');
    if (cleanText.includes(cleanTag) || cleanText.includes(animal.tagNumber.toLowerCase())) {
      return { tag: animal.tagNumber, matchedAnimal: animal };
    }
  }

  // Look for tag pattern like "ANG-101", "SHP-050", "SW-201", "TX 400"
  const tagRegex = /(?:tag|ear tag|number|#)?\s*([a-z]{2,5}[-\s]?\d{2,5})/i;
  const match = text.match(tagRegex);
  if (match) {
    const rawTag = match[1].toUpperCase().replace(/\s+/, '-');
    return { tag: rawTag };
  }

  // Fallback: look for 3 to 4 digit number preceded by tag
  const numTagMatch = text.match(/(?:tag|number|#)\s*(\d{2,5})/i);
  if (numTagMatch) {
    return { tag: `TAG-${numTagMatch[1]}` };
  }

  return { tag: knownAnimals[0]?.tagNumber || 'ANG-101' };
}

// Extract weight in lbs
function extractWeight(text: string): number | null {
  const norm = parseSpokenNumbers(text);
  // Match "8.4 pounds", "8.4 lbs", "weight 8.4", "weighed 1250"
  const weightRegex = /(?:weight|weighed|weighs|scale)?\s*(\d+(?:\.\d+)?)\s*(?:lbs|pound|pounds|lb)?/i;
  const match = norm.match(/(\d+(?:\.\d+)?)\s*(?:lbs|pound|pounds|lb)/i) || 
                norm.match(/(?:weight|weighed|weighing)\s*(?:of|at|is)?\s*(\d+(?:\.\d+)?)/i);
  if (match) {
    return parseFloat(match[1]);
  }
  return null;
}

// Extract fleece color
function extractWoolColor(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('silver grey') || lower.includes('silver gray') || lower.includes('grey') || lower.includes('gray')) {
    return 'Silver Grey';
  }
  if (lower.includes('cream')) return 'Cream';
  if (lower.includes('moorit') || lower.includes('brown')) return 'Moorit Brown';
  if (lower.includes('black')) return 'Jet Black';
  if (lower.includes('badgerface') || lower.includes('variegated')) return 'Badgerface / Variegated';
  return 'Natural White';
}

// Extract fiber quality
function extractWoolQuality(text: string): string {
  const lower = text.toLowerCase();
  const micronMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:micron|microns|µ)/i);
  const stapleMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:inch|inches|in|")\s*(?:staple)?/i);
  
  let grade = 'Fine 20.5µ, High Crimp';
  if (lower.includes('superfine') || (micronMatch && parseFloat(micronMatch[1]) < 20)) {
    grade = 'Superfine (< 20µ), Soft Handle';
  } else if (lower.includes('medium') || (micronMatch && parseFloat(micronMatch[1]) >= 22)) {
    grade = 'Medium 23µ, High Luster';
  } else if (lower.includes('coarse') || lower.includes('rug')) {
    grade = 'Coarse / Carpet Wool';
  } else if (lower.includes('lamb')) {
    grade = 'Lamb First Clip, Soft Handle';
  }

  if (micronMatch && stapleMatch) {
    return `${grade} (${micronMatch[1]}µ, ${stapleMatch[1]}" staple)`;
  }
  return grade;
}

export function parseVoiceCommand(
  rawTranscript: string, 
  knownAnimals: Animal[] = [], 
  knownFields: FieldPlot[] = [],
  knownPastures: Pasture[] = [],
  knownGroups: any[] = [],
  medicalRecords: MedicalRecord[] = [],
  breedingRecords: BreedingRecord[] = [],
  grazingRotations: GrazingRotation[] = []
): ParsedVoiceAction | null {
  if (!rawTranscript.trim()) return null;
  const transcript = parseSpokenNumbers(rawTranscript.trim());
  const lower = transcript.toLowerCase();
  const today = new Date().toISOString().split('T')[0];

  // 0. CHECK FOR VOICE BRIEFING & CATEGORY QUERY QUESTIONS
  const briefingCat = detectBriefingCategory(transcript);
  if (briefingCat) {
    const briefing = generateVoiceBriefing(
      briefingCat,
      knownAnimals,
      medicalRecords,
      breedingRecords,
      knownPastures,
      grazingRotations
    );

    let actionType: ParsedActionType = 'query_briefing_overview';
    if (briefingCat === 'pasture_rotations') actionType = 'query_pasture_rotations';
    else if (briefingCat === 'sick_animals') actionType = 'query_sick_animals';
    else if (briefingCat === 'birthing_watch') actionType = 'query_birthing_watch';
    else if (briefingCat === 'calendar_overview') actionType = 'query_calendar_overview';

    return {
      type: actionType,
      title: briefing.title,
      summary: briefing.cardSummary,
      confidence: 0.98,
      data: {
        category: briefingCat,
        spokenResponse: briefing.spokenText,
        details: briefing.details
      }
    };
  }

  // 0b. FIELD NOTE / OBSERVATION COMMAND
  // Keywords: "note", "make a note", "take a note", "field note", "log note", "record note", "observe", "observation"
  if (
    lower.includes('note') || 
    lower.includes('observation') ||
    lower.includes('memo')
  ) {
    const { tag, matchedAnimal } = extractTag(transcript, knownAnimals);
    
    // Clean out note trigger words from description
    let cleanDesc = rawTranscript
      .replace(/^(?:hey\s+google|ok\s+google|hi\s+google|google)[,\s:;!?-]*/i, '')
      .replace(/^(?:make|take|create|write|add|log|record)?\s*(?:a\s+)?(?:field\s+)?(?:note|memo|observation)\s*[:,-]?\s*/i, '')
      .trim();

    if (!cleanDesc) {
      cleanDesc = rawTranscript;
    }

    const motherTag = tag || 'GENERAL';
    const spokenResponse = `Field note recorded for ${motherTag}: ${cleanDesc}`;

    return {
      type: 'add_note',
      title: 'Record Field Note',
      summary: `Note for ${motherTag}: "${cleanDesc}"`,
      confidence: 0.95,
      data: {
        motherTag,
        description: cleanDesc,
        breed: matchedAnimal?.breed,
        species: matchedAnimal?.species,
        birthDate: today,
        spokenResponse
      }
    };
  }

  // 1. GRAZING / PASTURE ROTATION COMMAND
  // Keywords: "rotate", "rotation", "pasture", "paddock", "graze", "grazing", "move herd", "moved herd", "move sheep", "move cattle"
  if (
    lower.includes('pasture') || 
    lower.includes('paddock') || 
    lower.includes('rotat') || 
    lower.includes('graz') ||
    (lower.includes('move') && (lower.includes('herd') || lower.includes('flock') || lower.includes('cattle') || lower.includes('sheep') || lower.includes('to ')))
  ) {
    // Find pasture
    let matchedPasture = knownPastures.find(p => lower.includes(p.name.toLowerCase()));
    if (!matchedPasture) {
      const defaultPasture: Pasture = { id: 'pas-1', name: 'North Ridge Pasture', acres: 45, forageType: 'Orchardgrass & Clover', targetRestDays: 30 };
      if (lower.includes('north ridge') || lower.includes('north')) {
        matchedPasture = knownPastures.find(p => p.name.includes('North Ridge')) || defaultPasture;
      } else if (lower.includes('clover') || lower.includes('creek')) {
        matchedPasture = knownPastures.find(p => p.name.includes('Clover Creek')) || { id: 'pas-2', name: 'Clover Creek Pasture', acres: 35, forageType: 'Brome & Clover', targetRestDays: 25 };
      } else if (lower.includes('east meadow') || lower.includes('east')) {
        matchedPasture = knownPastures.find(p => p.name.includes('East Meadow')) || { id: 'pas-3', name: 'East Meadow Pasture', acres: 28, forageType: 'Timothy & Alfalfa', targetRestDays: 28 };
      } else if (lower.includes('river bottom') || lower.includes('river')) {
        matchedPasture = knownPastures.find(p => p.name.includes('River Bottom')) || { id: 'pas-4', name: 'River Bottom Paddock A', acres: 20, forageType: 'Native Prairie', targetRestDays: 35 };
      } else if (lower.includes('highland') || lower.includes('hill')) {
        matchedPasture = knownPastures.find(p => p.name.includes('Highland Hill')) || { id: 'pas-5', name: 'Highland Hill Run', acres: 18, forageType: 'Tall Fescue & Rye', targetRestDays: 21 };
      } else if (lower.includes('bull')) {
        matchedPasture = knownPastures.find(p => p.name.includes('Bull Pasture')) || { id: 'pas-6', name: 'Bull Pasture South', acres: 12, forageType: 'Orchardgrass', targetRestDays: 14 };
      } else {
        matchedPasture = knownPastures[0] || defaultPasture;
      }
    }

    // Find group
    let matchedGroup = knownGroups.find(g => lower.includes(g.name.toLowerCase()));
    if (!matchedGroup) {
      if (lower.includes('sheep') || lower.includes('katahdin') || lower.includes('flock') || lower.includes('ewe')) {
        matchedGroup = knownGroups.find(g => g.species === 'Sheep') || { id: 'grp-3', name: 'Katahdin Breeding Flock', species: 'Sheep', headCount: 22 };
      } else if (lower.includes('steer') || lower.includes('finishing') || lower.includes('yearling')) {
        matchedGroup = knownGroups.find(g => g.name.includes('Steer') || g.name.includes('Finishing')) || { id: 'grp-2', name: 'Yearling & Finishing Steers', species: 'Cattle', headCount: 8 };
      } else if (lower.includes('goat') || lower.includes('boer')) {
        matchedGroup = knownGroups.find(g => g.species === 'Goat') || { id: 'grp-4', name: 'Market Boer Goat Herd', species: 'Goat', headCount: 12 };
      } else if (lower.includes('bull') || lower.includes('sire')) {
        matchedGroup = knownGroups.find(g => g.name.includes('Sire')) || { id: 'grp-5', name: 'Senior Herd Sires', species: 'Cattle', headCount: 2 };
      } else {
        matchedGroup = knownGroups[0] || { id: 'grp-1', name: 'Main Angus Cow-Calf Herd', species: 'Cattle', headCount: 16 };
      }
    }

    // Duration in days
    let durationDays = 7;
    const daysMatch = transcript.match(/(\d+)\s*(?:day|days)/i);
    const weeksMatch = transcript.match(/(\d+)\s*(?:week|weeks)/i);
    if (daysMatch) {
      durationDays = parseInt(daysMatch[1], 10);
    } else if (weeksMatch) {
      durationDays = parseInt(weeksMatch[1], 10) * 7;
    }

    // Start date
    let startDate = today;
    if (lower.includes('tomorrow')) {
      const tmrw = new Date();
      tmrw.setDate(tmrw.getDate() + 1);
      startDate = tmrw.toISOString().split('T')[0];
    } else if (lower.includes('next week') || lower.includes('starting monday')) {
      const nxt = new Date();
      nxt.setDate(nxt.getDate() + 3);
      startDate = nxt.toISOString().split('T')[0];
    }

    const endDateObj = new Date(startDate);
    endDateObj.setDate(endDateObj.getDate() + durationDays);
    const endDate = endDateObj.toISOString().split('T')[0];

    const isFuture = startDate > today;

    return {
      type: 'farm_briefing',
      title: 'Schedule Pasture Rotation Move',
      summary: `Rotate ${matchedGroup.name} to ${matchedPasture.name} (${durationDays} days: ${startDate} to ${endDate})`,
      confidence: 0.94,
      data: {
        pastureId: matchedPasture.id,
        pastureName: matchedPasture.name,
        groupId: matchedGroup.id,
        groupName: matchedGroup.name,
        species: matchedGroup.species,
        headCount: matchedGroup.headCount || 15,
        startDate,
        endDate,
        status: isFuture ? 'Scheduled' : 'Active',
        entryForageHeightInches: 10,
        exitForageHeightInches: 4,
        notes: `Recorded via voice command: "${rawTranscript}"`
      }
    };
  }

  // 2. ANIMAL HARVEST / WOOL SHEARING COMMAND
  // Keywords: "wool", "sheared", "shearing", "fleece", "clip", "mohair", "fiber"
  if (
    lower.includes('wool') || 
    lower.includes('shear') || 
    lower.includes('fleece') || 
    lower.includes('mohair') ||
    lower.includes('fiber')
  ) {
    const { tag, matchedAnimal } = extractTag(transcript, knownAnimals);
    const weight = extractWeight(transcript) || 7.5;
    const color = extractWoolColor(transcript);
    const quality = extractWoolQuality(transcript);
    
    // Extract storage
    const sackMatch = transcript.match(/(?:sack|bag|bin|loft)\s*#?(\w+)/i);
    const storageLocation = sackMatch 
      ? `Wool Sack #${sackMatch[1]} - North Loft` 
      : 'Wool Sack #01 - North Loft';

    return {
      type: 'add_wool',
      title: 'Log Animal Wool Harvest',
      summary: `Sheared ${weight} lbs ${color} wool from ${tag} (${quality})`,
      confidence: 0.95,
      data: {
        animalTag: tag,
        animalName: matchedAnimal?.name,
        animalId: matchedAnimal?.id,
        date: today,
        harvestType: (matchedAnimal?.species === 'Goat' || lower.includes('mohair')) ? 'Mohair' : 'Wool / Fleece',
        weightLbs: weight,
        color,
        quality,
        storageLocation,
        pricePerLb: 4.50,
        totalValue: parseFloat((weight * 4.50).toFixed(2)),
        notes: `Recorded via voice command: "${rawTranscript}"`,
        seasonYear: new Date().getFullYear()
      }
    };
  }

  // 2. MEDICAL / VETERINARY COMMAND
  // Keywords: "vaccine", "vaccinated", "antibiotic", "medication", "dose", "deworm", "withdrawal", "treated", "doctor", "dvm", "nuflor", "bovi-shield"
  if (
    lower.includes('vaccin') || 
    lower.includes('antibiotic') || 
    lower.includes('medication') || 
    lower.includes('deworm') || 
    lower.includes('withdrawal') || 
    lower.includes('treated') || 
    lower.includes('dose') ||
    lower.includes('nuflor') ||
    lower.includes('bovi') ||
    lower.includes('penicillin')
  ) {
    const { tag, matchedAnimal } = extractTag(transcript, knownAnimals);
    
    // Extract withdrawal days
    let withdrawalDays = 0;
    const wdMatch = transcript.match(/(\d+)\s*(?:day|days)?\s*withdrawal/i);
    if (wdMatch) {
      withdrawalDays = parseInt(wdMatch[1], 10);
    } else if (lower.includes('nuflor')) {
      withdrawalDays = 28;
    } else if (lower.includes('vaccin')) {
      withdrawalDays = 21;
    }

    // Compute withdrawal end date
    let withdrawalEndDate: string | undefined;
    if (withdrawalDays > 0) {
      const d = new Date(today);
      d.setDate(d.getDate() + withdrawalDays);
      withdrawalEndDate = d.toISOString().split('T')[0];
    }

    // Dosage
    const doseMatch = transcript.match(/(\d+(?:\.\d+)?)\s*(?:ml|cc|milliliter|milliliters)/i);
    const dosage = doseMatch ? `${doseMatch[1]} mL Subcutaneous` : 'Standard therapeutic dose';

    // Drug title
    let title = 'General Health Treatment';
    let type: MedicalRecordType = 'Medication';
    if (lower.includes('nuflor')) {
      title = 'Nuflor (Florfenicol 300 mg/mL)';
    } else if (lower.includes('bovi-shield') || lower.includes('bovishield')) {
      title = 'Bovi-Shield Gold FP 5 L5';
      type = 'Vaccination';
    } else if (lower.includes('deworm') || lower.includes('ivermectin') || lower.includes('cydectin')) {
      title = 'Cydectin Pour-On Parasiticide';
      type = 'Deworming';
    } else if (lower.includes('vaccin')) {
      title = '7-Way Clostridial Booster';
      type = 'Vaccination';
    }

    return {
      type: 'add_medical',
      title: 'Record Medical Treatment',
      summary: `Treated ${tag} with ${title} (${dosage}, ${withdrawalDays}d withdrawal)`,
      confidence: 0.92,
      data: {
        animalTag: tag,
        animalId: matchedAnimal?.id,
        date: today,
        type,
        title,
        dosage,
        administeredBy: lower.includes('vet') || lower.includes('doctor') ? 'Dr. Sarah Adams, DVM' : 'Farm Lead Joe',
        withdrawalDays,
        withdrawalEndDate,
        cost: 35.00,
        notes: `Administered via voice entry: "${rawTranscript}"`,
        resolved: true
      }
    };
  }

  // 3. CROP HARVEST COMMAND
  // Keywords: "harvest", "harvested", "bushels", "tons", "bales", "alfalfa", "corn", "wheat", "soybeans"
  if (
    lower.includes('harvest') || 
    lower.includes('bushel') || 
    lower.includes('cutting') || 
    lower.includes('baled') ||
    lower.includes('corn') || 
    lower.includes('alfalfa') || 
    lower.includes('wheat') || 
    lower.includes('soybean')
  ) {
    // Determine crop
    let cropName = 'Alfalfa Hay';
    let yieldUnit: 'Tons' | 'Bushels' | 'Bales' = 'Tons';
    let unitPrice = 240;

    if (lower.includes('corn')) {
      cropName = 'Feed Corn';
      yieldUnit = 'Bushels';
      unitPrice = 4.80;
    } else if (lower.includes('wheat')) {
      cropName = 'Hard Red Winter Wheat';
      yieldUnit = 'Bushels';
      unitPrice = 6.90;
    } else if (lower.includes('soybean')) {
      cropName = 'Soybeans';
      yieldUnit = 'Bushels';
      unitPrice = 11.50;
    } else if (lower.includes('bale')) {
      yieldUnit = 'Bales';
      unitPrice = 65;
    }

    // Determine yield quantity
    const yieldMatch = transcript.match(/(\d+(?:\.\d+)?)\s*(?:bushel|bushels|ton|tons|bale|bales|bu)/i) || 
                       transcript.match(/(?:harvested|cut|yield)\s*(\d+(?:\.\d+)?)/i);
    const totalYield = yieldMatch ? parseFloat(yieldMatch[1]) : 120;

    // Determine field
    let matchedField = knownFields[0];
    for (const f of knownFields) {
      if (lower.includes(f.name.toLowerCase())) {
        matchedField = f;
        break;
      }
    }
    const fieldName = matchedField ? matchedField.name : 'North River Valley';
    
    // Acres
    const acresMatch = transcript.match(/(\d+(?:\.\d+)?)\s*(?:acre|acres|ac)/i);
    const harvestedAcres = acresMatch ? parseFloat(acresMatch[1]) : (matchedField?.acres || 40);

    // Moisture
    const moistureMatch = transcript.match(/(\d+(?:\.\d+)?)\s*(?:percent|%|pct)?\s*moisture/i) || 
                          transcript.match(/moisture\s*(\d+(?:\.\d+)?)/i);
    const moisturePercent = moistureMatch ? parseFloat(moistureMatch[1]) : 14.0;

    const yieldPerAcre = harvestedAcres > 0 ? parseFloat((totalYield / harvestedAcres).toFixed(2)) : 0;
    const totalValue = parseFloat((totalYield * unitPrice).toFixed(2));

    return {
      type: 'add_crop_harvest',
      title: 'Log Field Crop Harvest',
      summary: `Harvested ${totalYield} ${yieldUnit} of ${cropName} from ${fieldName} (${harvestedAcres} ac, ${yieldPerAcre} ${yieldUnit}/ac)`,
      confidence: 0.90,
      data: {
        date: today,
        cropName,
        fieldName,
        harvestedAcres,
        totalYield,
        yieldUnit,
        yieldPerAcre,
        moisturePercent,
        qualityGrade: 'Grade #1 Prime',
        storageLocation: 'Main Storage Silo',
        unitPrice,
        totalValue,
        seasonYear: new Date().getFullYear(),
        notes: `Voice harvest entry: "${rawTranscript}"`
      }
    };
  }

  // 4. SCALE WEIGH-IN COMMAND
  // Keywords: "weighed", "scale weight", "weight of", "weigh-in"
  if (lower.includes('weighed') || lower.includes('scale') || (lower.includes('weight') && !lower.includes('add animal'))) {
    const { tag, matchedAnimal } = extractTag(transcript, knownAnimals);
    const weight = extractWeight(transcript);
    if (weight) {
      return {
        type: 'add_weight',
        title: 'Log Scale Weigh-In',
        summary: `Record ${weight} lbs scale weight for ${tag} (${matchedAnimal?.name || 'Livestock'})`,
        confidence: 0.95,
        data: {
          animalId: matchedAnimal?.id,
          animalTag: tag,
          weightLbs: weight,
          date: today
        }
      };
    }
  }

  // 5. BREEDING COMMAND
  // Keywords: "bred", "breeding", "inseminated", "served"
  if (lower.includes('bred') || lower.includes('inseminat') || lower.includes('mating') || lower.includes('service')) {
    const damMatch = transcript.match(/(?:dam|cow|ewe|sow|mother)?\s*([a-z]{2,5}[-\s]?\d{2,5})/i);
    const sireMatch = transcript.match(/(?:sire|bull|ram|boar|father|with)?\s*([a-z]{2,5}[-\s]?\d{2,5})/i);

    const damTag = damMatch ? damMatch[1].toUpperCase() : (knownAnimals.find(a => a.sex === 'Female')?.tagNumber || 'ANG-204');
    const sireTag = sireMatch ? sireMatch[1].toUpperCase() : (knownAnimals.find(a => a.sex === 'Male')?.tagNumber || 'ANG-101');

    return {
      type: 'add_breeding',
      title: 'Record Breeding Event',
      summary: `Bred Dam ${damTag} with Sire ${sireTag}`,
      confidence: 0.88,
      data: {
        damTag,
        sireTag,
        breedingDate: today,
        species: 'Cattle',
        method: lower.includes('ai') || lower.includes('artificial') ? 'Artificial Insemination' : 'Natural Service',
        confirmedPregnant: true,
        notes: `Voice breeding record: "${rawTranscript}"`
      }
    };
  }

  // 6. DEFAULT: ADD NEW ANIMAL COMMAND
  // Keywords: "add animal", "new calf", "register", "new sheep", "born", "bull", "cow", "heifer"
  const { tag } = extractTag(transcript, knownAnimals);
  let species: Species = 'Cattle';
  let sex: Sex = 'Female';
  let breed = 'Black Angus';

  if (lower.includes('sheep') || lower.includes('lamb') || lower.includes('ewe') || lower.includes('ram')) {
    species = 'Sheep';
    breed = 'Dorper';
    sex = lower.includes('ram') ? 'Male' : 'Female';
  } else if (lower.includes('pig') || lower.includes('swine') || lower.includes('sow') || lower.includes('boar')) {
    species = 'Swine';
    breed = 'Berkshire';
    sex = lower.includes('boar') ? 'Male' : 'Female';
  } else if (lower.includes('goat') || lower.includes('kid')) {
    species = 'Goat';
    breed = 'Boer';
  } else {
    if (lower.includes('bull')) sex = 'Male';
    else if (lower.includes('steer')) sex = 'Steer';
    else sex = 'Female';
  }

  // Extract name if provided ("name Bella", "named Thunder")
  const nameMatch = transcript.match(/(?:name|named|called)\s+([a-z]+)/i);
  const name = nameMatch ? nameMatch[1].charAt(0).toUpperCase() + nameMatch[1].slice(1) : '';

  const initialWeight = extractWeight(transcript) || (species === 'Cattle' ? 850 : 120);

  return {
    type: 'add_animal',
    title: 'Register Livestock Animal',
    summary: `Add ${breed} ${species} (${sex}) with Ear Tag ${tag}${name ? `, Name "${name}"` : ''}`,
    confidence: 0.85,
    data: {
      tagNumber: tag,
      name,
      breed,
      species,
      sex,
      dateOfBirth: today,
      status: 'Active',
      pasture: 'North Ridge Pasture',
      currentWeightLbs: initialWeight,
      notes: `Voice registered animal: "${rawTranscript}"`
    }
  };
}
