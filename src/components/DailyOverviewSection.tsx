import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { Animal, MedicalRecord, BreedingRecord, GrazingRotation, Pasture, Species } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { 
  AlertTriangle, 
  Baby, 
  Compass, 
  Calendar as CalendarIcon, 
  HeartPulse, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  Printer, 
  ShieldAlert, 
  Plus, 
  RotateCcw, 
  MapPin, 
  Beef, 
  Scissors, 
  Check, 
  Copy, 
  X, 
  ExternalLink,
  CalendarClock,
  Sparkles,
  Layers,
  ChevronRight
} from 'lucide-react';

interface DailyOverviewSectionProps {
  onSelectAnimal: (animal: Animal) => void;
  onNavigateTab: (tab: 'livestock' | 'harvest' | 'medical' | 'breeding' | 'grazing') => void;
  onOpenNewAnimal: () => void;
  onOpenNewMedical: (animal?: Animal) => void;
  onRegisterProgenyFromDam?: (dam: Animal) => void;
  onOpenGoogleCalendar?: () => void;
}

const GESTATION_DAYS: Record<Species, number> = {
  Cattle: 283,
  Sheep: 147,
  Goat: 150,
  Swine: 114,
  Equine: 340
};

export const DailyOverviewSection: React.FC<DailyOverviewSectionProps> = ({
  onSelectAnimal,
  onNavigateTab,
  onOpenNewAnimal,
  onOpenNewMedical,
  onRegisterProgenyFromDam,
  onOpenGoogleCalendar
}) => {
  const { 
    animals, 
    medicalRecords, 
    breedingRecords, 
    pastures, 
    grazingRotations, 
    updateAnimal, 
    quickMoveGroup,
    updateBreedingRecord
  } = useFarm();

  const [activeFilter, setActiveFilter] = useState<'all' | 'sick' | 'births' | 'pastures' | 'calendar'>('all');
  const [calendarTimeframe, setCalendarTimeframe] = useState<'today' | '3days' | '7days' | '30days'>('7days');
  const [calendarCategory, setCalendarCategory] = useState<'all' | 'medical' | 'withdrawal' | 'pasture' | 'birth'>('all');

  // Modals inside daily overview
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  // Quick move modal inside daily overview
  const [isQuickMoveOpen, setIsQuickMoveOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedPastureId, setSelectedPastureId] = useState('');
  const [selectedMoveDays, setSelectedMoveDays] = useState(7);

  // Mark recovered modal
  const [recoveredModalAnimal, setRecoveredModalAnimal] = useState<Animal | null>(null);
  const [destinationPasture, setDestinationPasture] = useState('');

  // Transfer pregnant dam to maternity pen modal
  const [maternityModalAnimal, setMaternityModalAnimal] = useState<Animal | null>(null);

  // Today reference
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => today.toISOString().split('T')[0], [today]);

  const formattedToday = useMemo(() => {
    return today.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }, [today]);

  // 1. SICK & QUARANTINED ANIMALS
  const sickAnimals = useMemo(() => {
    return animals.filter(animal => {
      if (animal.status === 'Quarantined') return true;
      // Also check unresolved medical records or active withdrawal
      const animalMeds = medicalRecords.filter(m => m.animalTag === animal.tagNumber || m.animalId === animal.id);
      const hasUnresolved = animalMeds.some(m => !m.resolved);
      const hasActiveWithdrawal = animalMeds.some(m => m.withdrawalEndDate && m.withdrawalEndDate >= todayStr);
      return hasUnresolved || hasActiveWithdrawal;
    });
  }, [animals, medicalRecords, todayStr]);

  // 2. SOON TO BE BIRTHED ANIMALS (Maternity / Calving Watch)
  const imminentBirths = useMemo(() => {
    const activeBreeding = breedingRecords.filter(b => b.confirmedPregnant && b.outcome === 'Pending');
    
    return activeBreeding.map(record => {
      const due = new Date(record.expectedDueDate);
      due.setHours(0, 0, 0, 0);
      const now = new Date(todayStr);
      now.setHours(0, 0, 0, 0);
      const diffTime = due.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      const matchedDam = animals.find(a => a.tagNumber.toUpperCase() === record.damTag.toUpperCase());
      const totalGestation = GESTATION_DAYS[record.species] || 283;
      const bDate = new Date(record.breedingDate);
      const daysElapsed = Math.max(0, Math.floor((now.getTime() - bDate.getTime()) / (1000 * 60 * 60 * 24)));
      const progressPercent = Math.min(100, Math.round((daysElapsed / totalGestation) * 100));

      return {
        record,
        diffDays,
        matchedDam,
        totalGestation,
        daysElapsed,
        progressPercent
      };
    }).sort((a, b) => a.diffDays - b.diffDays);
  }, [breedingRecords, animals, todayStr]);

  // Filter births to next 14 days or overdue for high priority
  const priorityBirths = useMemo(() => {
    return imminentBirths.filter(b => b.diffDays <= 14);
  }, [imminentBirths]);

  // 3. DAYS IN WHICH PASTURE (Active Rotations & Grazing Clock)
  const pastureOccupancies = useMemo(() => {
    const active = grazingRotations.filter(r => r.status === 'Active');

    return active.map(rot => {
      const sDate = new Date(rot.startDate);
      sDate.setHours(0, 0, 0, 0);
      const eDate = new Date(rot.endDate);
      eDate.setHours(0, 0, 0, 0);
      const now = new Date(todayStr);
      now.setHours(0, 0, 0, 0);

      // Days elapsed in this pasture
      const daysElapsed = Math.max(1, Math.floor((now.getTime() - sDate.getTime()) / (1000 * 60 * 60 * 24)));
      const plannedTotalDays = Math.max(1, Math.round((eDate.getTime() - sDate.getTime()) / (1000 * 60 * 60 * 24)));
      const daysRemaining = Math.round((eDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const percentStay = Math.min(100, Math.round((daysElapsed / plannedTotalDays) * 100));

      // Overgrazing risk if exceeded planned days
      const isOverdue = daysRemaining < 0;
      const isMoveSoon = daysRemaining >= 0 && daysRemaining <= 2;

      const matchedPasture = pastures.find(p => p.id === rot.pastureId || p.name.toLowerCase() === rot.pastureName.toLowerCase());
      
      // Animals currently tagged in this pasture
      const animalsInThisPasture = animals.filter(a => 
        a.pasture && (
          a.pasture.toLowerCase().includes(rot.pastureName.toLowerCase()) || 
          (matchedPasture && a.pasture.toLowerCase().includes(matchedPasture.name.toLowerCase()))
        )
      );

      return {
        rotation: rot,
        matchedPasture,
        daysElapsed,
        plannedTotalDays,
        daysRemaining,
        percentStay,
        isOverdue,
        isMoveSoon,
        animalsInThisPasture
      };
    }).sort((a, b) => b.daysElapsed - a.daysElapsed);
  }, [grazingRotations, pastures, animals, todayStr]);

  // 4. ANIMAL RELATED CALENDAR ITEMS
  interface AnimalCalendarItem {
    id: string;
    date: string;
    category: 'medical' | 'withdrawal' | 'pasture' | 'birth';
    title: string;
    subtext: string;
    animalTag?: string;
    animalName?: string;
    pastureName?: string;
    urgency: 'high' | 'medium' | 'normal';
    actionLabel?: string;
    targetAnimal?: Animal;
  }

  const calendarItems = useMemo(() => {
    const items: AnimalCalendarItem[] = [];

    // A. Immunization Boosters & Scheduled Medical
    medicalRecords.forEach(med => {
      if (med.nextDueDate) {
        const targetA = animals.find(a => a.tagNumber === med.animalTag || a.id === med.animalId);
        items.push({
          id: `cal-med-${med.id}`,
          date: med.nextDueDate,
          category: 'medical',
          title: `Booster Due: ${med.title}`,
          subtext: `Target: ${med.animalTag} ${targetA?.name ? `(${targetA.name})` : ''} · Dosage: ${med.dosage}`,
          animalTag: med.animalTag,
          animalName: targetA?.name,
          urgency: med.nextDueDate <= todayStr ? 'high' : 'medium',
          actionLabel: 'Log Dose',
          targetAnimal: targetA
        });
      }

      // B. Food Safety Withdrawal Clearances
      if (med.withdrawalEndDate) {
        const targetA = animals.find(a => a.tagNumber === med.animalTag || a.id === med.animalId);
        items.push({
          id: `cal-wth-${med.id}`,
          date: med.withdrawalEndDate,
          category: 'withdrawal',
          title: `Meat/Milk Withdrawal Hold Clears`,
          subtext: `${med.animalTag} cleared for harvest safety after ${med.title} (${med.withdrawalDays}d hold)`,
          animalTag: med.animalTag,
          animalName: targetA?.name,
          urgency: med.withdrawalEndDate <= todayStr ? 'high' : 'normal',
          actionLabel: 'Verify Clearance',
          targetAnimal: targetA
        });
      }
    });

    // C. Scheduled Pasture Moves (Scheduled or ending active rotations)
    grazingRotations.forEach(rot => {
      if (rot.status === 'Scheduled') {
        items.push({
          id: `cal-rot-start-${rot.id}`,
          date: rot.startDate,
          category: 'pasture',
          title: `Move ${rot.groupName} into ${rot.pastureName}`,
          subtext: `Scheduled entry for ${rot.headCount} ${speciesLabel(rot.species)} · Plan stay through ${rot.endDate}`,
          pastureName: rot.pastureName,
          urgency: rot.startDate <= todayStr ? 'high' : 'medium',
          actionLabel: 'Start Rotation'
        });
      }
      if (rot.status === 'Active' && rot.endDate) {
        items.push({
          id: `cal-rot-end-${rot.id}`,
          date: rot.endDate,
          category: 'pasture',
          title: `Rotate ${rot.groupName} out of ${rot.pastureName}`,
          subtext: `Target grazing duration complete for ${rot.headCount} head. Rest cycle begins.`,
          pastureName: rot.pastureName,
          urgency: rot.endDate <= todayStr ? 'high' : 'normal',
          actionLabel: 'Rotate Herd'
        });
      }
    });

    // D. Gestation Due Dates (Birthing Watch)
    breedingRecords.forEach(brd => {
      if (brd.confirmedPregnant && brd.outcome === 'Pending') {
        const targetA = animals.find(a => a.tagNumber === brd.damTag || a.id === brd.damId);
        items.push({
          id: `cal-birth-${brd.id}`,
          date: brd.expectedDueDate,
          category: 'birth',
          title: `Expected Delivery: ${brd.damTag} (${brd.damName})`,
          subtext: `${speciesLabel(brd.species)} Dam bred to Sire ${brd.sireTag}. Due for birth inspection.`,
          animalTag: brd.damTag,
          animalName: brd.damName,
          urgency: brd.expectedDueDate <= todayStr ? 'high' : 'medium',
          actionLabel: 'Calving Watch',
          targetAnimal: targetA
        });
      }
    });

    // Sort chronologically
    return items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [medicalRecords, grazingRotations, breedingRecords, animals, todayStr]);

  // Filter calendar items by timeframe and category
  const filteredCalendarItems = useMemo(() => {
    return calendarItems.filter(item => {
      // Category filter
      if (calendarCategory !== 'all' && item.category !== calendarCategory) return false;

      // Timeframe filter
      const itemDate = new Date(item.date);
      itemDate.setHours(0, 0, 0, 0);
      const now = new Date(todayStr);
      now.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil((itemDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      if (calendarTimeframe === 'today') {
        return diffDays === 0;
      }
      if (calendarTimeframe === '3days') {
        return diffDays >= 0 && diffDays <= 3;
      }
      if (calendarTimeframe === '7days') {
        return diffDays >= -1 && diffDays <= 7;
      }
      if (calendarTimeframe === '30days') {
        return diffDays >= -1 && diffDays <= 30;
      }
      return true;
    });
  }, [calendarItems, calendarCategory, calendarTimeframe, todayStr]);

  // Quick move handler
  const handleExecuteQuickMove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId || !selectedPastureId) return;
    quickMoveGroup(selectedGroupId, selectedPastureId, selectedMoveDays, 'Quick move from daily overview');
    setIsQuickMoveOpen(false);
  };

  // Mark recovered handler
  const handleExecuteMarkRecovered = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveredModalAnimal) return;
    updateAnimal(recoveredModalAnimal.id, {
      status: 'Active',
      pasture: destinationPasture || recoveredModalAnimal.pasture || 'North Ridge Pasture',
      notes: `${recoveredModalAnimal.notes || ''} [${todayStr}: Cleared from quarantine; returned to ${destinationPasture || 'pasture'}]`
    });
    setRecoveredModalAnimal(null);
    setDestinationPasture('');
  };

  // Move pregnant dam to maternity pen
  const handleExecuteMoveToMaternity = (animal: Animal) => {
    updateAnimal(animal.id, {
      pasture: 'Maternity & Calving Pen A',
      notes: `${animal.notes || ''} [${todayStr}: Transferred to Maternity & Calving Pen A for pre-birth observation.]`
    });
    setMaternityModalAnimal(null);
  };

  // Copy full daily brief text
  const handleCopyDailyBrief = () => {
    const briefText = `
QK FARM MANAGEMENT — DAILY OPERATIONS BRIEFING
Date: ${formattedToday}
=====================================================

1. SICK & QUARANTINED ANIMALS (${sickAnimals.length} head)
${sickAnimals.map(a => `• [${a.tagNumber}] ${a.name} (${a.breed}) — Location: ${a.pasture || 'Sick Bay'}\n  Status: ${a.status} | Notes: ${a.notes || 'Under care'}`).join('\n') || 'None. All livestock healthy.'}

2. SOON TO BE BIRTHED ANIMALS (${priorityBirths.length} head next 14 days)
${priorityBirths.map(b => `• Dam: [${b.record.damTag}] ${b.record.damName} (${speciesLabel(b.record.species)})\n  Due: ${b.record.expectedDueDate} (${b.diffDays <= 0 ? 'DUE TODAY' : `in ${b.diffDays} days`}) | Location: ${b.matchedDam?.pasture || 'Pasture'}`).join('\n') || 'No imminent deliveries in next 14 days.'}

3. DAYS IN WHICH PASTURE (${pastureOccupancies.length} active paddocks)
${pastureOccupancies.map(p => `• ${p.rotation.pastureName}: ${p.daysElapsed} DAYS IN PASTURE (Target: ${p.plannedTotalDays}d, ${p.daysRemaining}d remaining)\n  Herd: ${p.rotation.groupName} (${p.rotation.headCount} head) | Status: ${p.isOverdue ? 'OVERDUE FOR ROTATION' : p.isMoveSoon ? 'MOVE SOON' : 'ON TRACK'}`).join('\n')}

4. ANIMAL-RELATED CALENDAR ITEMS (Next 7 days)
${filteredCalendarItems.slice(0, 10).map(c => `• ${c.date}: [${c.category.toUpperCase()}] ${c.title} — ${c.subtext}`).join('\n') || 'No scheduled events.'}
=====================================================
Generated at: ${new Date().toLocaleTimeString()}
    `.trim();

    navigator.clipboard.writeText(briefText).then(() => {
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2500);
    });
  };

  return (
    <div className="space-y-6">
      
      {/* Editorial Daily Overview Command Banner */}
      <div className="bg-gradient-to-r from-purple-950 via-purple-900 to-stone-900 text-white rounded-2xl p-5 sm:p-6 shadow-md border border-purple-800/60 space-y-4">
        
        {/* Top Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-purple-800/80 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-yellow-300 mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>LIVE MORNING STANDUP BRIEFING</span>
              <span aria-hidden="true">·</span>
              <span>SEASON 2026</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>Daily Farm Operations Overview</span>
            </h2>
            <p className="text-xs sm:text-sm text-purple-200 mt-1 max-w-2xl">
              {formattedToday} — Priority livestock wellness alerts, birthing watches, pasture grazing clocks, and scheduled calendar tasks.
            </p>
          </div>

          {/* Action Button Strip */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setIsExportModalOpen(true)}
              className="px-3 py-1.5 text-xs font-semibold text-purple-950 bg-yellow-400 hover:bg-yellow-300 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs font-medium"
              title="Print or export complete daily briefing"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Export Brief</span>
            </button>

            <button
              onClick={() => setIsQuickMoveOpen(true)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-purple-800/90 hover:bg-purple-700 border border-purple-700 rounded-lg transition-colors flex items-center gap-1.5"
              title="Quickly rotate a herd to a new paddock"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Rotate Pasture</span>
            </button>

            {onOpenGoogleCalendar && (
              <button
                onClick={onOpenGoogleCalendar}
                className="px-3 py-1.5 text-xs font-semibold text-purple-100 hover:text-white bg-purple-950/70 hover:bg-purple-950 border border-purple-800 rounded-lg transition-colors flex items-center gap-1.5"
                title="Sync animal calendar with Google Calendar"
              >
                <CalendarIcon className="w-3.5 h-3.5 text-yellow-400" />
                <span className="hidden sm:inline">Google Calendar</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Interactive Triage KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          
          {/* KPI 1: Sick & Quarantined */}
          <div 
            onClick={() => setActiveFilter(activeFilter === 'sick' ? 'all' : 'sick')}
            className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
              activeFilter === 'sick' 
                ? 'bg-rose-950/80 border-rose-400 shadow-md ring-1 ring-rose-400' 
                : 'bg-white/10 hover:bg-white/15 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-rose-300">Sick & Quarantined</span>
              <AlertTriangle className={`w-4 h-4 ${sickAnimals.length > 0 ? 'text-rose-400 animate-pulse' : 'text-stone-400'}`} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white tabular-nums">
                {sickAnimals.length}
              </span>
              <span className="text-xs text-purple-200">head in isolation</span>
            </div>
            <div className="mt-1 text-[11px] text-purple-300 truncate">
              {sickAnimals.length > 0 ? `${sickAnimals[0].tagNumber} & ${sickAnimals.length - 1} more` : 'All herd healthy'}
            </div>
          </div>

          {/* KPI 2: Birthing Watch */}
          <div 
            onClick={() => setActiveFilter(activeFilter === 'births' ? 'all' : 'births')}
            className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
              activeFilter === 'births' 
                ? 'bg-amber-950/80 border-amber-400 shadow-md ring-1 ring-amber-400' 
                : 'bg-white/10 hover:bg-white/15 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-300">Birthing Watch</span>
              <Baby className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white tabular-nums">
                {priorityBirths.length}
              </span>
              <span className="text-xs text-purple-200">dams due soon</span>
            </div>
            <div className="mt-1 text-[11px] text-purple-300 truncate">
              {priorityBirths.length > 0 ? `Next: ${priorityBirths[0].record.damTag} (in ${priorityBirths[0].diffDays}d)` : 'No births next 14d'}
            </div>
          </div>

          {/* KPI 3: Days in Pasture */}
          <div 
            onClick={() => setActiveFilter(activeFilter === 'pastures' ? 'all' : 'pastures')}
            className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
              activeFilter === 'pastures' 
                ? 'bg-emerald-950/80 border-emerald-400 shadow-md ring-1 ring-emerald-400' 
                : 'bg-white/10 hover:bg-white/15 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-300">Days in Pasture</span>
              <Compass className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white tabular-nums">
                {pastureOccupancies.length}
              </span>
              <span className="text-xs text-purple-200">paddocks grazed</span>
            </div>
            <div className="mt-1 text-[11px] text-purple-300 truncate">
              {pastureOccupancies.length > 0 ? `Up to ${pastureOccupancies[0].daysElapsed} days grazed` : 'No active grazing'}
            </div>
          </div>

          {/* KPI 4: Animal Calendar Items */}
          <div 
            onClick={() => setActiveFilter(activeFilter === 'calendar' ? 'all' : 'calendar')}
            className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
              activeFilter === 'calendar' 
                ? 'bg-yellow-950/80 border-yellow-400 shadow-md ring-1 ring-yellow-400' 
                : 'bg-white/10 hover:bg-white/15 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-yellow-300">Calendar Tasks</span>
              <CalendarClock className="w-4 h-4 text-yellow-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white tabular-nums">
                {filteredCalendarItems.length}
              </span>
              <span className="text-xs text-purple-200">scheduled events</span>
            </div>
            <div className="mt-1 text-[11px] text-purple-300 truncate">
              Boosters, moves & withdrawals
            </div>
          </div>

        </div>

        {/* Sub-view Navigation Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-purple-800/60 text-xs">
          <span className="text-purple-300 mr-1 text-[11px] uppercase tracking-wider font-semibold">Filter View:</span>
          {[
            { id: 'all', label: 'All Daily Briefing' },
            { id: 'sick', label: `Sick & Quarantined (${sickAnimals.length})` },
            { id: 'births', label: `Birthing Watch (${priorityBirths.length})` },
            { id: 'pastures', label: `Days in Pasture (${pastureOccupancies.length})` },
            { id: 'calendar', label: `Animal Calendar (${filteredCalendarItems.length})` }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id as any)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                activeFilter === tab.id
                  ? 'bg-yellow-400 text-purple-950 font-bold'
                  : 'bg-purple-900/60 text-purple-200 hover:bg-purple-800 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

      </div>

      {/* SECTION 1: SICK & QUARANTINED ANIMALS */}
      {(activeFilter === 'all' || activeFilter === 'sick') && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="p-4 sm:p-5 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-50/40">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
                <h3 className="text-base font-bold text-stone-900">
                  Sick Animals & Quarantine Bay ({sickAnimals.length})
                </h3>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Animals in hospital isolation, receiving active antibiotic therapy, or restricted under food safety meat withdrawal.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenNewMedical()}
                className="px-3 py-1.5 text-xs font-semibold text-rose-900 bg-rose-100 hover:bg-rose-200 rounded-lg transition-colors border border-rose-200 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Medical Treatment</span>
              </button>
              <button
                onClick={() => onNavigateTab('medical')}
                className="text-xs font-semibold text-purple-900 hover:underline flex items-center gap-1"
              >
                <span>Medical Ledger</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {sickAnimals.length > 0 ? (
            <div className="divide-y divide-stone-100">
              {sickAnimals.map(animal => {
                const meds = medicalRecords.filter(m => m.animalTag === animal.tagNumber || m.animalId === animal.id);
                const activeMed = meds[0];
                const activeWithdrawal = meds.find(m => m.withdrawalEndDate && m.withdrawalEndDate >= todayStr);

                return (
                  <div key={animal.id} className="p-4 hover:bg-rose-50/20 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                    
                    {/* Left: Animal Identity & Clinical Condition */}
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => onSelectAnimal(animal)}
                          className="font-mono font-bold text-base text-rose-900 hover:underline flex items-center gap-1"
                        >
                          <span>{animal.tagNumber}</span>
                          {animal.name && <span className="text-stone-800 font-sans font-semibold">"{animal.name}"</span>}
                        </button>
                        <span className="text-xs text-stone-500">· {animal.breed} · {speciesLabel(animal.species)}</span>
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-rose-100 text-rose-800 border border-rose-200">
                          {animal.status}
                        </span>
                        {animal.registrationNumber && (
                          <span className="font-mono text-[11px] text-purple-900 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                            Reg: {animal.registrationNumber}
                          </span>
                        )}
                      </div>

                      {/* Location & Diagnosis */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-600">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                          <span className="font-medium text-stone-900">Current Isolation: {animal.pasture || 'Barn Sick Bay'}</span>
                        </div>
                        {activeMed && (
                          <div className="flex items-center gap-1.5">
                            <HeartPulse className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                            <span>Treatment: <strong className="text-stone-900">{activeMed.title}</strong></span>
                          </div>
                        )}
                      </div>

                      {/* Clinical Observations / Notes */}
                      <div className="text-xs text-stone-700 bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                        <span className="font-semibold text-rose-950">Clinical Note: </span>
                        {animal.notes || activeMed?.notes || 'Under clinical observation in isolation bay.'}
                      </div>

                      {/* Withdrawal Warning Strip if meat/milk hold active */}
                      {activeWithdrawal && (
                        <div className="flex items-center gap-2 text-xs text-amber-900 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span>Food Safety Hold: Meat withdrawal active until <strong className="font-mono">{activeWithdrawal.withdrawalEndDate}</strong></span>
                        </div>
                      )}
                    </div>

                    {/* Right: Quick Actions */}
                    <div className="flex flex-wrap md:flex-col items-stretch sm:items-end gap-2 shrink-0">
                      <button
                        onClick={() => onSelectAnimal(animal)}
                        className="px-3 py-1.5 text-xs font-semibold text-stone-800 bg-white hover:bg-stone-50 border border-stone-300 rounded-lg transition-colors"
                      >
                        Open Dossier
                      </button>
                      <button
                        onClick={() => onOpenNewMedical(animal)}
                        className="px-3 py-1.5 text-xs font-semibold text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center justify-center gap-1"
                      >
                        <HeartPulse className="w-3.5 h-3.5" />
                        <span>Log Follow-up</span>
                      </button>
                      <button
                        onClick={() => {
                          setRecoveredModalAnimal(animal);
                          setDestinationPasture('North Ridge Pasture');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-emerald-950 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg transition-colors flex items-center justify-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-800" />
                        <span>Mark Recovered</span>
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-stone-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <p className="font-semibold text-stone-800 text-sm">All Animals Healthy</p>
              <p className="mt-0.5">Zero animals currently isolated in quarantine or undergoing critical therapy.</p>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: SOON TO BE BIRTHED ANIMALS (Maternity & Birthing Watch) */}
      {(activeFilter === 'all' || activeFilter === 'births') && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="p-4 sm:p-5 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/40">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600 animate-pulse" />
                <h3 className="text-base font-bold text-stone-900">
                  Soon to be Birthed Animals — Maternity Watch ({priorityBirths.length})
                </h3>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Pregnant dams with gestation delivery dates due today, tomorrow, or in the next 14 days.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('breeding')}
              className="text-xs font-semibold text-purple-900 hover:underline flex items-center gap-1"
            >
              <span>Breeding Registry ({breedingRecords.length})</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {priorityBirths.length > 0 ? (
            <div className="divide-y divide-stone-100">
              {priorityBirths.map(({ record, diffDays, matchedDam, totalGestation, daysElapsed, progressPercent }) => {
                const isOverdueOrToday = diffDays <= 0;
                const isImminent = diffDays > 0 && diffDays <= 3;

                return (
                  <div key={record.id} className="p-4 hover:bg-amber-50/20 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                    
                    {/* Dam & Sire Bloodlines */}
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => matchedDam && onSelectAnimal(matchedDam)}
                          className="font-mono font-bold text-base text-amber-950 hover:underline flex items-center gap-1.5"
                        >
                          <span>{record.damTag}</span>
                          <span className="text-stone-800 font-sans font-semibold">"{record.damName}"</span>
                        </button>
                        <span className="text-xs text-stone-500">· {speciesLabel(record.species)}</span>
                        
                        {/* Countdown Badge */}
                        <span className={`px-2.5 py-0.5 text-xs font-bold rounded-md border ${
                          isOverdueOrToday
                            ? 'bg-rose-100 text-rose-900 border-rose-300 animate-pulse'
                            : isImminent
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-stone-100 text-stone-800 border-stone-200'
                        }`}>
                          {isOverdueOrToday ? 'DUE TODAY / OVERDUE' : diffDays === 1 ? 'DUE TOMORROW' : `Due in ${diffDays} days (${record.expectedDueDate})`}
                        </span>

                        {matchedDam?.pasture && (
                          <span className="text-xs text-stone-600 bg-stone-50 px-2 py-0.5 rounded border border-stone-200">
                            📍 {matchedDam.pasture}
                          </span>
                        )}
                      </div>

                      {/* Sire & Service Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-stone-600">
                        <div>
                          <span className="text-stone-400">Sire (Father): </span>
                          <strong className="text-stone-900 font-mono">{record.sireTag}</strong> {record.sireName ? `(${record.sireName})` : ''}
                        </div>
                        <div>
                          <span className="text-stone-400">Breeding Date: </span>
                          <span className="font-mono text-stone-800">{record.breedingDate}</span>
                        </div>
                        <div>
                          <span className="text-stone-400">Service: </span>
                          <span className="text-stone-800">{record.method}</span>
                        </div>
                      </div>

                      {/* Gestation Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-stone-500">
                          <span>Gestation Progress: <strong className="text-stone-800">{daysElapsed} of ~{totalGestation} days</strong></span>
                          <span className="font-mono font-bold text-amber-900">{progressPercent}%</span>
                        </div>
                        <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden border border-stone-200">
                          <div 
                            className={`h-full rounded-full transition-all ${
                              isOverdueOrToday ? 'bg-rose-600' : isImminent ? 'bg-amber-500' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>

                      {record.notes && (
                        <div className="text-xs text-stone-600 bg-amber-50/60 p-2 rounded border border-amber-200/60">
                          <span className="font-semibold text-amber-950">Pre-birth observation: </span>
                          {record.notes}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap md:flex-col items-stretch sm:items-end gap-2 shrink-0">
                      {matchedDam && onRegisterProgenyFromDam && (
                        <button
                          onClick={() => onRegisterProgenyFromDam(matchedDam)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                        >
                          <Baby className="w-3.5 h-3.5" />
                          <span>Log Birth / Offspring</span>
                        </button>
                      )}

                      {matchedDam && (
                        <button
                          onClick={() => onSelectAnimal(matchedDam)}
                          className="px-3 py-1.5 text-xs font-semibold text-stone-700 bg-white hover:bg-stone-50 border border-stone-300 rounded-lg transition-colors"
                        >
                          View Dam Dossier
                        </button>
                      )}

                      {matchedDam && matchedDam.pasture !== 'Maternity & Calving Pen A' && (
                        <button
                          onClick={() => handleExecuteMoveToMaternity(matchedDam)}
                          className="px-3 py-1.5 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors flex items-center justify-center gap-1"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-800" />
                          <span>Move to Maternity Pen</span>
                        </button>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-stone-500">
              <Baby className="w-8 h-8 text-stone-300 mx-auto mb-2" />
              <p className="font-semibold text-stone-800 text-sm">No Imminent Births Scheduled</p>
              <p className="mt-0.5">All pregnant dams are currently earlier in their gestation cycle.</p>
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: HOW MANY DAYS IN WHICH PASTURE (Grazing Clock & Paddock Durations) */}
      {(activeFilter === 'all' || activeFilter === 'pastures') && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="p-4 sm:p-5 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/40">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse" />
                <h3 className="text-base font-bold text-stone-900">
                  How Many Days in Which Pasture — Grazing Clock ({pastureOccupancies.length})
                </h3>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Exact elapsed grazing days in current pastures, target paddock durations, and overgrazing rotation alerts.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsQuickMoveOpen(true)}
                className="px-3 py-1.5 text-xs font-semibold text-emerald-950 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition-colors border border-emerald-300 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Quick Move Herd</span>
              </button>
              <button
                onClick={() => onNavigateTab('grazing')}
                className="text-xs font-semibold text-purple-900 hover:underline flex items-center gap-1"
              >
                <span>Grazing Calendar</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {pastureOccupancies.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4 sm:p-5">
              {pastureOccupancies.map(({ rotation, matchedPasture, daysElapsed, plannedTotalDays, daysRemaining, percentStay, isOverdue, isMoveSoon, animalsInThisPasture }) => {
                return (
                  <div 
                    key={rotation.id} 
                    className={`border rounded-xl p-4 flex flex-col justify-between space-y-3 transition-shadow ${
                      isOverdue 
                        ? 'bg-rose-50/50 border-rose-300 shadow-2xs ring-1 ring-rose-300' 
                        : isMoveSoon 
                        ? 'bg-amber-50/40 border-amber-300 shadow-2xs' 
                        : 'bg-white border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    
                    {/* Paddock & Group Header */}
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider block">
                            {matchedPasture?.acres ? `${matchedPasture.acres} Acres Paddock` : 'Pasture Paddock'}
                          </span>
                          <h4 className="font-bold text-base text-stone-900">
                            {rotation.pastureName}
                          </h4>
                        </div>
                        
                        {/* Grazing Status Badge */}
                        <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md border shrink-0 ${
                          isOverdue 
                            ? 'bg-rose-100 text-rose-900 border-rose-300 animate-pulse' 
                            : isMoveSoon 
                            ? 'bg-amber-100 text-amber-900 border-amber-300' 
                            : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        }`}>
                          {isOverdue ? 'OVERDUE FOR ROTATION' : isMoveSoon ? 'MOVE SOON' : 'ON TRACK'}
                        </span>
                      </div>

                      {/* Group Name & Head Count */}
                      <div className="mt-2 text-xs text-stone-600 flex items-center justify-between">
                        <span className="font-semibold text-stone-800">{rotation.groupName}</span>
                        <span className="font-mono font-bold text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                          {rotation.headCount} {speciesLabel(rotation.species)}
                        </span>
                      </div>
                    </div>

                    {/* Prominent Days in Pasture Stat Box */}
                    <div className="bg-stone-50 border border-stone-200/80 rounded-lg p-3 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider block">Duration in Paddock</span>
                          <span className="text-xl font-bold font-mono text-stone-900">
                            {daysElapsed} <span className="text-xs font-semibold text-stone-500">Days in Pasture</span>
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider block">Target Stay</span>
                          <span className="text-xs font-mono font-bold text-stone-700">
                            {plannedTotalDays} Days ({daysRemaining < 0 ? `${Math.abs(daysRemaining)}d overdue` : `${daysRemaining}d left`})
                          </span>
                        </div>
                      </div>

                      {/* Visual Elapsed Progress Bar */}
                      <div className="w-full bg-stone-200 rounded-full h-2 overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all ${
                            isOverdue ? 'bg-rose-600' : isMoveSoon ? 'bg-amber-500' : 'bg-emerald-600'
                          }`}
                          style={{ width: `${Math.min(100, percentStay)}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-stone-500">
                        <span>Entered: {rotation.startDate}</span>
                        <span>Planned Exit: {rotation.endDate}</span>
                      </div>
                    </div>

                    {/* Animals in this pasture pills */}
                    {animalsInThisPasture.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider">
                          Tagged Livestock ({animalsInThisPasture.length} registered head):
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {animalsInThisPasture.slice(0, 6).map(a => (
                            <button
                              key={a.id}
                              onClick={() => onSelectAnimal(a)}
                              className="font-mono text-[10px] font-bold text-purple-900 bg-white hover:bg-purple-100 border border-purple-200 px-1.5 py-0.5 rounded transition-colors"
                            >
                              {a.tagNumber}
                            </button>
                          ))}
                          {animalsInThisPasture.length > 6 && (
                            <span className="text-[10px] text-stone-500 self-center">
                              +{animalsInThisPasture.length - 6} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Quick Move Action */}
                    <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          setSelectedGroupId(rotation.groupId);
                          setIsQuickMoveOpen(true);
                        }}
                        className="flex-1 py-1.5 px-3 text-xs font-semibold text-purple-950 bg-yellow-400 hover:bg-yellow-300 border border-yellow-500 rounded-lg transition-colors flex items-center justify-center gap-1 shadow-2xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Rotate Paddock</span>
                      </button>
                      <button
                        onClick={() => onNavigateTab('grazing')}
                        className="py-1.5 px-2.5 text-xs font-medium text-stone-600 hover:text-stone-900 bg-stone-50 hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors"
                        title="View grazing agenda"
                      >
                        <CalendarIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-stone-500">
              <Compass className="w-8 h-8 text-stone-300 mx-auto mb-2" />
              <p className="font-semibold text-stone-800 text-sm">No Active Pasture Rotations</p>
              <p className="mt-0.5">Click "Quick Move Herd" to assign livestock groups to paddocks.</p>
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: ANIMAL RELATED CALENDAR ITEMS (Daily & Weekly Schedule) */}
      {(activeFilter === 'all' || activeFilter === 'calendar') && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-2xs">
          
          {/* Header & Sub-Filter Strip */}
          <div className="p-4 sm:p-5 border-b border-stone-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-yellow-50/40">
            <div>
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-purple-900" />
                <h3 className="text-base font-bold text-stone-900">
                  Animal-Related Calendar Items ({filteredCalendarItems.length})
                </h3>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Upcoming vaccination boosters, withdrawal clearance dates, scheduled pasture moves, and birthing due dates.
              </p>
            </div>

            {/* Timeframe & Category Segmented Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-stone-200 text-xs">
                {(['today', '3days', '7days', '30days'] as const).map(tf => (
                  <button
                    key={tf}
                    onClick={() => setCalendarTimeframe(tf)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      calendarTimeframe === tf 
                        ? 'bg-purple-900 text-yellow-300 font-bold' 
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {tf === 'today' ? 'Today' : tf === '3days' ? 'Next 3d' : tf === '7days' ? 'Next 7d' : 'Next 30d'}
                  </button>
                ))}
              </div>

              <select
                value={calendarCategory}
                onChange={(e) => setCalendarCategory(e.target.value as any)}
                className="bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs text-stone-800 font-medium focus:ring-1 focus:ring-purple-800"
              >
                <option value="all">All Event Categories</option>
                <option value="medical">💉 Medical & Boosters</option>
                <option value="withdrawal">🛡️ Food Safety Withdrawals</option>
                <option value="pasture">🔄 Pasture Rotations</option>
                <option value="birth">🍼 Birthing & Calving Due Dates</option>
              </select>
            </div>
          </div>

          {/* Chronological Calendar Schedule Items */}
          {filteredCalendarItems.length > 0 ? (
            <div className="divide-y divide-stone-100">
              {filteredCalendarItems.map(item => {
                const isPastOrToday = item.date <= todayStr;

                return (
                  <div key={item.id} className="p-4 hover:bg-stone-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    
                    {/* Left: Date & Category Badge */}
                    <div className="flex items-start gap-3">
                      
                      {/* Date Badge */}
                      <div className={`w-14 sm:w-16 p-2 rounded-xl border text-center shrink-0 ${
                        isPastOrToday 
                          ? 'bg-purple-900 text-yellow-300 border-purple-950 shadow-2xs font-bold' 
                          : 'bg-stone-50 text-stone-800 border-stone-200'
                      }`}>
                        <div className="text-[10px] uppercase font-semibold">
                          {new Date(item.date).toLocaleDateString('en-US', { weekday: 'short' })}
                        </div>
                        <div className="text-base font-mono font-bold leading-none mt-0.5">
                          {new Date(item.date).getDate()}
                        </div>
                        <div className="text-[10px] text-stone-400 mt-0.5">
                          {new Date(item.date).toLocaleDateString('en-US', { month: 'short' })}
                        </div>
                      </div>

                      {/* Title & Details */}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${
                            item.category === 'medical' ? 'bg-rose-50 text-rose-800 border-rose-200' :
                            item.category === 'withdrawal' ? 'bg-amber-50 text-amber-900 border-amber-200' :
                            item.category === 'pasture' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                            'bg-purple-50 text-purple-900 border-purple-200'
                          }`}>
                            {item.category === 'medical' ? '💉 VACCINE BOOSTER' :
                             item.category === 'withdrawal' ? '🛡️ WITHDRAWAL ENDS' :
                             item.category === 'pasture' ? '🔄 PASTURE ROTATION' :
                             '🍼 GESTATION DELIVERY'}
                          </span>

                          <h4 className="font-bold text-sm text-stone-900">
                            {item.title}
                          </h4>

                          {isPastOrToday && (
                            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              DUE TODAY
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-stone-600">
                          {item.subtext}
                        </p>
                      </div>

                    </div>

                    {/* Right Action */}
                    <div className="flex items-center gap-2 sm:self-center shrink-0">
                      {item.targetAnimal && (
                        <button
                          onClick={() => onSelectAnimal(item.targetAnimal!)}
                          className="px-3 py-1.5 text-xs font-semibold text-stone-700 bg-white hover:bg-stone-50 border border-stone-200 rounded-lg transition-colors"
                        >
                          View Dossier
                        </button>
                      )}

                      {item.category === 'pasture' && (
                        <button
                          onClick={() => onNavigateTab('grazing')}
                          className="px-3 py-1.5 text-xs font-semibold text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors"
                        >
                          View Pasture
                        </button>
                      )}

                      {item.category === 'medical' && (
                        <button
                          onClick={() => onOpenNewMedical(item.targetAnimal)}
                          className="px-3 py-1.5 text-xs font-semibold text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                        >
                          Log Dose
                        </button>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-stone-500">
              <CalendarIcon className="w-8 h-8 text-stone-300 mx-auto mb-2" />
              <p className="font-semibold text-stone-800 text-sm">No Events in Selected Timeframe</p>
              <p className="mt-0.5">Try switching filter to "Next 30 Days" or "All Event Categories".</p>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: QUICK MOVE PASTURE */}
      {isQuickMoveOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="relative bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-purple-900" />
                <h3 className="text-base font-bold text-stone-900">Rotate Herd to New Pasture</h3>
              </div>
              <button onClick={() => setIsQuickMoveOpen(false)} className="text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteQuickMove} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-stone-700 font-semibold mb-1">Select Livestock Herd / Group *</label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs font-medium text-stone-900"
                >
                  <option value="">-- Choose Herd / Group --</option>
                  {grazingRotations.filter(r => r.status === 'Active').map(r => (
                    <option key={r.id} value={r.groupId}>
                      {r.groupName} ({r.headCount} {speciesLabel(r.species)}) — currently in {r.pastureName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">Select Destination Paddock *</label>
                <select
                  value={selectedPastureId}
                  onChange={(e) => setSelectedPastureId(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs font-medium text-stone-900"
                >
                  <option value="">-- Choose Destination Pasture --</option>
                  {pastures.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.acres} acres · {p.forageType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">Target Grazing Duration (Days)</label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={selectedMoveDays}
                  onChange={(e) => setSelectedMoveDays(parseInt(e.target.value) || 7)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs font-mono font-medium text-stone-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setIsQuickMoveOpen(false)}
                  className="px-3 py-1.5 text-xs text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-purple-950 bg-yellow-400 hover:bg-yellow-300 border border-yellow-500 rounded-lg shadow-2xs"
                >
                  Confirm Rotation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: MARK SICK ANIMAL RECOVERED */}
      {recoveredModalAnimal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="relative bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-stone-200 bg-emerald-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-800" />
                <h3 className="text-base font-bold text-stone-900">Mark Animal Recovered</h3>
              </div>
              <button onClick={() => setRecoveredModalAnimal(null)} className="text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteMarkRecovered} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-stone-50 rounded-lg border border-stone-200">
                <div className="font-bold text-stone-900">
                  {recoveredModalAnimal.tagNumber} {recoveredModalAnimal.name ? `— "${recoveredModalAnimal.name}"` : ''}
                </div>
                <div className="text-stone-500 text-[11px] mt-0.5">
                  {recoveredModalAnimal.breed} · {speciesLabel(recoveredModalAnimal.species)} · Currently in {recoveredModalAnimal.pasture || 'Sick Bay'}
                </div>
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">Return to Pasture / Location *</label>
                <select
                  value={destinationPasture}
                  onChange={(e) => setDestinationPasture(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs font-medium text-stone-900"
                >
                  {pastures.map(p => (
                    <option key={p.id} value={p.name}>
                      {p.name} ({p.acres} acres)
                    </option>
                  ))}
                  <option value="Barn Pen A">Barn Pen A</option>
                  <option value="Main Yard">Main Yard</option>
                </select>
              </div>

              <p className="text-[11px] text-stone-500">
                This will update the animal's status from <strong>Quarantined</strong> to <strong>Active</strong> and document clearance in their medical dossier.
              </p>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setRecoveredModalAnimal(null)}
                  className="px-3 py-1.5 text-xs text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg"
                >
                  Clear Quarantine & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PRINT / EXPORT DAILY BRIEFING */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="relative bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-purple-900" />
                <h3 className="text-base font-bold text-stone-900">Daily Operations Briefing Summary</h3>
              </div>
              <button onClick={() => setIsExportModalOpen(false)} className="text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs font-mono bg-stone-50/50">
              <div className="p-4 bg-white border border-stone-200 rounded-lg space-y-3 font-sans">
                <div className="border-b border-stone-200 pb-2">
                  <h4 className="font-bold text-base text-stone-900">QK Farm Management — Daily Briefing</h4>
                  <div className="text-stone-500 text-xs">{formattedToday}</div>
                </div>

                {/* Section 1 summary */}
                <div>
                  <h5 className="font-bold text-rose-900 text-xs">1. SICK & QUARANTINED ANIMALS ({sickAnimals.length} head)</h5>
                  {sickAnimals.length > 0 ? (
                    <ul className="list-disc list-inside mt-1 space-y-1 text-stone-700">
                      {sickAnimals.map(a => (
                        <li key={a.id}>
                          <strong>{a.tagNumber}</strong> ({a.name || 'Unnamed'}) — Location: {a.pasture || 'Sick Bay'} · {a.notes || 'Under care'}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-stone-500 mt-0.5">None. All livestock currently healthy.</p>
                  )}
                </div>

                {/* Section 2 summary */}
                <div>
                  <h5 className="font-bold text-amber-900 text-xs">2. IMMINENT BIRTHING WATCH ({priorityBirths.length} dams next 14d)</h5>
                  {priorityBirths.length > 0 ? (
                    <ul className="list-disc list-inside mt-1 space-y-1 text-stone-700">
                      {priorityBirths.map(b => (
                        <li key={b.record.id}>
                          <strong>{b.record.damTag}</strong> ({b.record.damName}) — Due: {b.record.expectedDueDate} ({b.diffDays <= 0 ? 'DUE TODAY' : `in ${b.diffDays} days`}) · Pen: {b.matchedDam?.pasture || 'Pasture'}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-stone-500 mt-0.5">No births expected in the next 14 days.</p>
                  )}
                </div>

                {/* Section 3 summary */}
                <div>
                  <h5 className="font-bold text-emerald-900 text-xs">3. DAYS IN WHICH PASTURE ({pastureOccupancies.length} paddocks)</h5>
                  <ul className="list-disc list-inside mt-1 space-y-1 text-stone-700">
                    {pastureOccupancies.map(p => (
                      <li key={p.rotation.id}>
                        <strong>{p.rotation.pastureName}</strong>: {p.daysElapsed} DAYS IN PASTURE (Target: {p.plannedTotalDays}d, {p.daysRemaining}d remaining) · {p.rotation.groupName} ({p.rotation.headCount} head)
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Section 4 summary */}
                <div>
                  <h5 className="font-bold text-purple-900 text-xs">4. SCHEDULED CALENDAR TASKS THIS WEEK ({filteredCalendarItems.length})</h5>
                  <ul className="list-disc list-inside mt-1 space-y-1 text-stone-700">
                    {filteredCalendarItems.slice(0, 8).map(c => (
                      <li key={c.id}>
                        {c.date}: [{c.category.toUpperCase()}] {c.title} — {c.subtext}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-between text-xs">
              <button
                onClick={handleCopyDailyBrief}
                className="px-3.5 py-1.5 text-xs font-semibold text-stone-800 bg-white hover:bg-stone-50 border border-stone-300 rounded-lg flex items-center gap-1.5"
              >
                {copiedBrief ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedBrief ? 'Copied to Clipboard!' : 'Copy Briefing Text'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 text-xs font-semibold text-purple-950 bg-yellow-400 hover:bg-yellow-300 border border-yellow-500 rounded-lg shadow-2xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Document</span>
                </button>
                <button
                  onClick={() => setIsExportModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-lg"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
