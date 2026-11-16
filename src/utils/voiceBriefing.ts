import { Animal, MedicalRecord, BreedingRecord, GrazingRotation, Pasture } from '../types/farm';

export interface VoiceBriefingResult {
  category: 'pasture_rotations' | 'sick_animals' | 'birthing_watch' | 'calendar_overview' | 'full_briefing';
  title: string;
  spokenText: string;
  cardSummary: string;
  details: {
    sickAnimalsCount: number;
    sickAnimalList: { name: string; tag: string; reason: string; isolationSpot?: string; estDays?: number }[];
    birthsCount: number;
    birthList: { damTag: string; damName: string; daysUntilDue: number; dueDateStr: string }[];
    rotationsDueTodayCount: number;
    rotationsDueTodayList: { groupName: string; currentPasture: string }[];
    rotationsDueTomorrowCount: number;
    rotationsDueTomorrowList: { groupName: string; currentPasture: string }[];
    calendarCount: number;
    calendarList: { title: string; subject: string; dateStr: string; daysUntil: number }[];
  };
}

/**
 * Generates structured and spoken voice responses for farm briefing queries.
 */
export function generateVoiceBriefing(
  category: 'pasture_rotations' | 'sick_animals' | 'birthing_watch' | 'calendar_overview' | 'full_briefing',
  animals: Animal[],
  medicalRecords: MedicalRecord[],
  breedingRecords: BreedingRecord[],
  pastures: Pasture[],
  grazingRotations: GrazingRotation[],
  farmName: string = 'QK Farm'
): VoiceBriefingResult {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split('T')[0];

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  // 1. SICK ANIMALS
  const sickAnimals = animals.filter(animal => {
    const isQuarantined = animal.status === 'Quarantined';
    const notesIndicateSick = animal.notes && (
      animal.notes.toLowerCase().includes('sick') ||
      animal.notes.toLowerCase().includes('quarantine') ||
      animal.notes.toLowerCase().includes('infection') ||
      animal.notes.toLowerCase().includes('antibiotic') ||
      animal.notes.toLowerCase().includes('fever') ||
      animal.notes.toLowerCase().includes('foot rot') ||
      animal.notes.toLowerCase().includes('respiratory')
    );
    return isQuarantined || notesIndicateSick;
  });

  const sickAnimalList = sickAnimals.map(a => {
    const med = medicalRecords
      .filter(m => m.animalTag === a.tagNumber || m.animalId === a.id)
      .sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime())[0];
    
    const isolationSpot = med?.isolationLocation || a.pasture || 'Barn Sick Bay Pen 1';
    const estDays = med?.estimatedIsolationDays || 7;

    return {
      name: a.name || 'Unnamed',
      tag: a.tagNumber,
      reason: med ? med.title : (a.notes || 'Under quarantine/observation'),
      isolationSpot,
      estDays
    };
  });

  // 2. BIRTHING WATCH (due within the next 7 days: daysUntilDue >= -2 && daysUntilDue <= 7)
  const dueWithinWeek = breedingRecords
    .filter(b => b.confirmedPregnant && b.outcome === 'Pending')
    .map(b => {
      const dueDate = new Date(b.expectedDueDate);
      dueDate.setHours(0, 0, 0, 0);
      const diffDays = Math.round((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const dam = animals.find(a => a.tagNumber === b.damTag || a.id === b.damId);
      return {
        damTag: b.damTag,
        damName: dam?.name || b.damName || 'Unnamed',
        daysUntilDue: diffDays,
        dueDateStr: b.expectedDueDate
      };
    })
    .filter(item => item.daysUntilDue >= -2 && item.daysUntilDue <= 7)
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  // 3. PASTURE ROTATIONS
  const activeRotations = grazingRotations.filter(r => r.status === 'Active');
  
  const dueTodayRotations = activeRotations.filter(r => r.endDate <= todayStr);
  const dueTomorrowRotations = activeRotations.filter(r => r.endDate === tomorrowStr);

  const rotationsDueTodayList = dueTodayRotations.map(r => ({
    groupName: r.groupName,
    currentPasture: r.pastureName
  }));

  const rotationsDueTomorrowList = dueTomorrowRotations.map(r => ({
    groupName: r.groupName,
    currentPasture: r.pastureName
  }));

  // 4. CALENDAR OVERVIEW ITEMS (Next 7 Days: boosters, withdrawal clearances, routine tasks)
  interface CalendarVoiceItem {
    title: string;
    subject: string;
    dateStr: string;
    daysUntil: number;
  }

  const upcomingCalendarItems: CalendarVoiceItem[] = [];

  medicalRecords.forEach(med => {
    // A. Booster vaccinations due in next 7 days
    if (med.nextDueDate) {
      const dueDate = new Date(med.nextDueDate);
      dueDate.setHours(0, 0, 0, 0);
      const diffDays = Math.round((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays <= 7) {
        upcomingCalendarItems.push({
          title: `Booster Vaccination (${med.title})`,
          subject: med.animalTag,
          dateStr: med.nextDueDate,
          daysUntil: diffDays
        });
      }
    }

    // B. Food safety withdrawal clearances in next 7 days
    if (med.withdrawalEndDate && med.withdrawalEndDate >= todayStr) {
      const clearDate = new Date(med.withdrawalEndDate);
      clearDate.setHours(0, 0, 0, 0);
      const diffDays = Math.round((clearDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays <= 7) {
        upcomingCalendarItems.push({
          title: `Withdrawal Hold Clearance (${med.title})`,
          subject: med.animalTag,
          dateStr: med.withdrawalEndDate,
          daysUntil: diffDays
        });
      }
    }
  });

  upcomingCalendarItems.sort((a, b) => a.daysUntil - b.daysUntil);

  let spokenText = '';
  let title = '';
  let cardSummary = '';

  if (category === 'pasture_rotations') {
    title = 'Pasture Rotation Schedule';
    if (rotationsDueTodayList.length === 0 && rotationsDueTomorrowList.length === 0) {
      spokenText = `All pasture rotations are up to date. You have no pasture moves due today or tomorrow.`;
      cardSummary = `No pasture moves due today or tomorrow.`;
    } else {
      const todaySpeech = rotationsDueTodayList.length > 0
        ? `You have ${rotationsDueTodayList.length} rotation due today: ${rotationsDueTodayList.map(r => `${r.groupName} in ${r.currentPasture}`).join(', ')}.`
        : `No pasture moves due today.`;

      const tomorrowSpeech = rotationsDueTomorrowList.length > 0
        ? `Tomorrow, ${rotationsDueTomorrowList.length} group needs rotating: ${rotationsDueTomorrowList.map(r => `${r.groupName} in ${r.currentPasture}`).join(', ')}.`
        : `No pasture moves scheduled for tomorrow.`;

      spokenText = `${todaySpeech} ${tomorrowSpeech}`;
      cardSummary = `Due Today: ${rotationsDueTodayList.length} | Due Tomorrow: ${rotationsDueTomorrowList.length}`;
    }
  } else if (category === 'sick_animals') {
    title = 'Sick & Quarantined Animals';
    if (sickAnimalList.length === 0) {
      spokenText = `Great news! You currently have zero sick or quarantined animals logged on the farm.`;
      cardSummary = `0 sick or quarantined animals.`;
    } else {
      const detailsText = sickAnimalList.map(a => `${a.name}, tag number ${a.tag}, isolated in ${a.isolationSpot} for ${a.estDays} estimated days`).join('; ');
      spokenText = `You have ${sickAnimalList.length} sick ${sickAnimalList.length === 1 ? 'animal' : 'animals'}: ${detailsText}.`;
      cardSummary = `${sickAnimalList.length} sick animals (${sickAnimalList.map(a => `${a.name} ${a.tag} in ${a.isolationSpot}`).join(', ')})`;
    }
  } else if (category === 'birthing_watch') {
    title = 'Birthing Watch (Next 7 Days)';
    if (dueWithinWeek.length === 0) {
      spokenText = `There are no dams due to birth within the next 7 days.`;
      cardSummary = `0 dams due in the next 7 days.`;
    } else {
      const damsText = dueWithinWeek.map(d => {
        if (d.daysUntilDue === 0) return `${d.damName}, tag ${d.damTag}, due today`;
        if (d.daysUntilDue === 1) return `${d.damName}, tag ${d.damTag}, due tomorrow`;
        if (d.daysUntilDue < 0) return `${d.damName}, tag ${d.damTag}, overdue by ${Math.abs(d.daysUntilDue)} days`;
        return `${d.damName}, tag ${d.damTag}, due in ${d.daysUntilDue} days`;
      }).join('; ');

      spokenText = `Under birthing watch for the next week, you have ${dueWithinWeek.length} ${dueWithinWeek.length === 1 ? 'dam' : 'dams'} due: ${damsText}.`;
      cardSummary = `${dueWithinWeek.length} dams due within 7 days.`;
    }
  } else if (category === 'calendar_overview') {
    title = 'Upcoming Calendar Overview (Next 7 Days)';
    if (upcomingCalendarItems.length === 0) {
      spokenText = `Your upcoming calendar schedule for the next week is clear. There are no booster vaccinations or withdrawal clearances due in the next 7 days.`;
      cardSummary = `0 upcoming calendar items in the next 7 days.`;
    } else {
      const itemsSpeech = upcomingCalendarItems.map(item => {
        if (item.daysUntil === 0) return `${item.title} for Tag ${item.subject} today`;
        if (item.daysUntil === 1) return `${item.title} for Tag ${item.subject} tomorrow`;
        return `${item.title} for Tag ${item.subject} in ${item.daysUntil} days`;
      }).join('; ');

      spokenText = `In your upcoming calendar schedule for the next 7 days, you have ${upcomingCalendarItems.length} ${upcomingCalendarItems.length === 1 ? 'item' : 'items'}: ${itemsSpeech}.`;
      cardSummary = `${upcomingCalendarItems.length} calendar items scheduled in next 7 days.`;
    }
  } else {
    // FULL BRIEFING OVERVIEW
    title = 'Daily Farm Morning Briefing';

    const sickPart = sickAnimalList.length === 0
      ? `Health: Zero sick animals.`
      : `Sick Animals: ${sickAnimalList.length} logged (${sickAnimalList.map(a => `${a.name} ${a.tag}`).join(', ')}).`;

    const birthPart = dueWithinWeek.length === 0
      ? `Birthing Watch: No dams due in the next 7 days.`
      : `Birthing Watch: ${dueWithinWeek.length} dams due this week (${dueWithinWeek.map(d => `${d.damName} ${d.damTag}`).join(', ')}).`;

    const pasturePart = (rotationsDueTodayList.length === 0 && rotationsDueTomorrowList.length === 0)
      ? `Pastures: All rotations up to date.`
      : `Pastures: ${rotationsDueTodayList.length} due today, ${rotationsDueTomorrowList.length} due tomorrow.`;

    const calendarPart = upcomingCalendarItems.length === 0
      ? `Calendar: Schedule clear for the next 7 days.`
      : `Upcoming Calendar: ${upcomingCalendarItems.length} items scheduled (${upcomingCalendarItems.slice(0, 3).map(i => i.title).join(', ')}).`;

    spokenText = `Here is your ${farmName} briefing. ${sickPart} ${birthPart} ${pasturePart} ${calendarPart}`;
    cardSummary = `Sick: ${sickAnimalList.length} | Birthing (7d): ${dueWithinWeek.length} | Moves Today: ${rotationsDueTodayList.length} | Calendar: ${upcomingCalendarItems.length}`;
  }

  return {
    category,
    title,
    spokenText,
    cardSummary,
    details: {
      sickAnimalsCount: sickAnimalList.length,
      sickAnimalList,
      birthsCount: dueWithinWeek.length,
      birthList: dueWithinWeek,
      rotationsDueTodayCount: rotationsDueTodayList.length,
      rotationsDueTodayList,
      rotationsDueTomorrowCount: rotationsDueTomorrowList.length,
      rotationsDueTomorrowList,
      calendarCount: upcomingCalendarItems.length,
      calendarList: upcomingCalendarItems
    }
  };
}

/**
 * Detects if a spoken phrase matches one of the briefing categories.
 */
export function detectBriefingCategory(transcript: string): 'pasture_rotations' | 'sick_animals' | 'birthing_watch' | 'calendar_overview' | 'full_briefing' | null {
  const lower = transcript.toLowerCase().trim();

  // Pasture rotation queries
  if (
    lower.includes('pasture') || 
    lower.includes('rotating') || 
    lower.includes('paddock') || 
    lower.includes('rotate') ||
    lower.includes('pastures need') ||
    lower.includes('grazing schedule')
  ) {
    return 'pasture_rotations';
  }

  // Sick animals queries
  if (
    lower.includes('sick') || 
    lower.includes('unwell') || 
    lower.includes('quarantine') || 
    lower.includes('ill') ||
    lower.includes('disease') ||
    lower.includes('vet check') ||
    lower.includes('have sick')
  ) {
    return 'sick_animals';
  }

  // Birthing watch queries
  if (
    lower.includes('birthing') || 
    lower.includes('calving') || 
    lower.includes('lambing') || 
    lower.includes('kidding') ||
    lower.includes('farrowing') ||
    lower.includes('birth watch') ||
    lower.includes('due') ||
    lower.includes('expecting') ||
    lower.includes('pregnant')
  ) {
    return 'birthing_watch';
  }

  // Calendar overview queries
  if (
    lower.includes('calendar') || 
    lower.includes('schedule') || 
    lower.includes('upcoming') || 
    lower.includes('next week') ||
    lower.includes('agenda') ||
    lower.includes('events') ||
    lower.includes('calendar overview')
  ) {
    return 'calendar_overview';
  }

  // Full briefing overview
  if (
    lower.includes('brief') || 
    lower.includes('briefing') || 
    lower.includes('overview') || 
    lower.includes('morning update') || 
    lower.includes('status report') ||
    lower.includes('daily summary') ||
    lower.includes('what\'s happening') ||
    lower.includes('farm update') ||
    lower.includes('daily report') ||
    lower.includes('farm report')
  ) {
    return 'full_briefing';
  }

  return null;
}
