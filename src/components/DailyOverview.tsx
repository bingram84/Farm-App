import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { Animal, MedicalRecord, BreedingRecord, GrazingRotation } from '../types/farm';
import { 
  AlertTriangle, 
  HeartPulse, 
  CalendarClock, 
  Compass, 
  Calendar, 
  Baby, 
  ShieldAlert, 
  CheckCircle2, 
  ArrowRight, 
  Clock, 
  MapPin, 
  Beef, 
  Scissors, 
  Filter, 
  Plus, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  Printer,
  Copy,
  Check,
  ChevronDown
} from 'lucide-react';

interface DailyOverviewProps {
  onSelectAnimal: (animal: Animal) => void;
  onNavigateTab: (tab: 'livestock' | 'harvest' | 'medical' | 'breeding' | 'grazing' | 'field-notes') => void;
  onRegisterProgeny?: (damAnimal: Animal) => void;
  onAddMedicalForAnimal?: (animal: Animal) => void;
  onOpenNewMedical?: () => void;
  onOpenNewGrazing?: () => void;
}

export type OverviewFilter = 'all' | 'sick' | 'births' | 'pastures' | 'calendar';

export const DailyOverview: React.FC<DailyOverviewProps> = ({
  onSelectAnimal,
  onNavigateTab,
  onRegisterProgeny,
  onAddMedicalForAnimal,
  onOpenNewMedical,
  onOpenNewGrazing
}) => {
  const { 
    animals, 
    medicalRecords, 
    breedingRecords, 
    pastures, 
    livestockGroups, 
    grazingRotations,
    getActiveWithdrawals, 
    getUpcomingMedicalTasks,
    updateAnimal 
  } = useFarm();

  const [activeFilter, setActiveFilter] = useState<OverviewFilter>('all');
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const filterDropdownRef = React.useRef<HTMLDivElement>(null);
  const [calendarRange, setCalendarRange] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [copiedBriefing, setCopiedBriefing] = useState(false);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(e.target as Node)) {
        setFilterDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Today's date normalized to midnight
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const todayStr = useMemo(() => {
    return today.toISOString().split('T')[0];
  }, [today]);

  // =========================================================================
  // 1. SICK & QUARANTINED ANIMALS
  // =========================================================================
  const sickAnimals = useMemo(() => {
    return animals.filter(animal => {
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
    }).map(animal => {
      // Find latest medical records for this animal
      const animalMeds = medicalRecords
        .filter(m => m.animalTag === animal.tagNumber || m.animalId === animal.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      const latestMed = animalMeds[0] || null;
      const activeWithdrawal = animalMeds.find(m => m.withdrawalEndDate && m.withdrawalEndDate >= todayStr);

      return {
        animal,
        latestMed,
        activeWithdrawal,
        isQuarantined: animal.status === 'Quarantined',
        quarantinePen: animal.pasture || 'Barn Sick Bay'
      };
    });
  }, [animals, medicalRecords, todayStr]);

  // =========================================================================
  // 2. SOON TO BE BIRTHED ANIMALS (GESTATION / CALVING / LAMBING WATCH)
  // =========================================================================
  const soonToBeBirthed = useMemo(() => {
    return breedingRecords
      .filter(b => b.confirmedPregnant && b.outcome === 'Pending')
      .map(brd => {
        const dueDate = new Date(brd.expectedDueDate);
        dueDate.setHours(0, 0, 0, 0);
        const diffTime = dueDate.getTime() - today.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

        // Find Dam Animal
        const damAnimal = animals.find(a => a.tagNumber === brd.damTag || a.id === brd.damId) || null;

        // Gestation duration constants for progress
        const totalGestationDays = brd.species === 'Cattle' ? 283 : brd.species === 'Sheep' ? 147 : brd.species === 'Swine' ? 114 : 150;
        const daysElapsed = brd.breedingDate 
          ? Math.max(0, Math.round((today.getTime() - new Date(brd.breedingDate).getTime()) / (1000 * 60 * 60 * 24)))
          : totalGestationDays - diffDays;
        
        const progressPct = Math.min(100, Math.max(0, Math.round((daysElapsed / totalGestationDays) * 100)));

        return {
          record: brd,
          damAnimal,
          diffDays,
          progressPct,
          totalGestationDays,
          daysElapsed,
          isOverdue: diffDays < 0,
          isDueToday: diffDays === 0,
          isDueTomorrow: diffDays === 1,
          isImminent: diffDays >= 0 && diffDays <= 3,
          isSoon: diffDays > 3 && diffDays <= 14
        };
      })
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [breedingRecords, animals, today]);

  // =========================================================================
  // 3. PASTURE OCCUPANCY & DAYS IN PADDOCK
  // =========================================================================
  const pastureOccupancy = useMemo(() => {
    // Active rotations
    const activeRotations = grazingRotations
      .filter(r => r.status === 'Active')
      .map(rot => {
        const start = new Date(rot.startDate);
        start.setHours(0, 0, 0, 0);
        const end = new Date(rot.endDate);
        end.setHours(0, 0, 0, 0);

        const daysInPasture = Math.max(0, Math.round((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
        const scheduledTotalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
        const daysRemaining = Math.round((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const progressPct = Math.min(100, Math.max(0, Math.round((daysInPasture / scheduledTotalDays) * 100)));
        const isOverstayed = daysInPasture > scheduledTotalDays || daysRemaining < 0;

        // Find pasture record
        const pastureObj = pastures.find(p => p.id === rot.pastureId || p.name === rot.pastureName) || null;

        return {
          rotation: rot,
          pastureObj,
          daysInPasture,
          scheduledTotalDays,
          daysRemaining,
          progressPct,
          isOverstayed,
          overstayDays: isOverstayed ? Math.abs(daysRemaining) : 0
        };
      })
      .sort((a, b) => b.daysInPasture - a.daysInPasture);

    // Summary of all pastures on farm
    const allPastureSummary = pastures.map(p => {
      const activeRot = activeRotations.find(ar => ar.rotation.pastureId === p.id || ar.rotation.pastureName === p.name);
      const animalsInPasture = animals.filter(a => a.pasture === p.name);
      return {
        pasture: p,
        isOccupied: !!activeRot || animalsInPasture.length > 0,
        activeRot: activeRot || null,
        headCount: activeRot ? activeRot.rotation.headCount : animalsInPasture.length,
        daysInPasture: activeRot ? activeRot.daysInPasture : null
      };
    });

    return {
      activeRotations,
      allPastureSummary
    };
  }, [grazingRotations, pastures, animals, today]);

  // =========================================================================
  // 4. OTHER ANIMAL-RELATED CALENDAR ITEMS
  // =========================================================================
  const calendarItems = useMemo(() => {
    interface UnifiedCalendarItem {
      id: string;
      category: 'medical' | 'withdrawal' | 'breeding' | 'grazing' | 'milestone';
      title: string;
      dateStr: string;
      diffDays: number;
      tagOrSubject: string;
      location?: string;
      notes?: string;
      urgency: 'overdue' | 'today' | 'soon' | 'upcoming';
      rawItem?: any;
    }

    const items: UnifiedCalendarItem[] = [];

    // A. Upcoming Scheduled Immunizations / Boosters
    getUpcomingMedicalTasks().forEach(task => {
      if (!task.nextDueDate) return;
      const taskDate = new Date(task.nextDueDate);
      taskDate.setHours(0, 0, 0, 0);
      const diffDays = Math.round((taskDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      items.push({
        id: `med-${task.id}`,
        category: 'medical',
        title: `Booster / Treatment: ${task.title}`,
        dateStr: task.nextDueDate,
        diffDays,
        tagOrSubject: task.animalTag,
        notes: `Dosage: ${task.dosage || 'Standard'} · Admin: ${task.administeredBy || 'Herd Mgr'}`,
        urgency: diffDays < 0 ? 'overdue' : diffDays === 0 ? 'today' : diffDays <= 7 ? 'soon' : 'upcoming',
        rawItem: task
      });
    });

    // B. Active Food Safety Withdrawal Expirations
    getActiveWithdrawals().forEach(rec => {
      if (rec.withdrawalEndDate) {
        const holdDate = new Date(rec.withdrawalEndDate);
        holdDate.setHours(0, 0, 0, 0);
        const diffDays = Math.round((holdDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        items.push({
          id: `wth-${rec.id}`,
          category: 'withdrawal',
          title: `Withdrawal Hold Clears: ${rec.title}`,
          dateStr: rec.withdrawalEndDate,
          diffDays,
          tagOrSubject: rec.animalTag,
          notes: `Treatment: ${rec.title} · Safe for meat/milk harvest after clearance`,
          urgency: diffDays < 0 ? 'overdue' : diffDays === 0 ? 'today' : diffDays <= 7 ? 'soon' : 'upcoming',
          rawItem: rec
        });
      }
    });

    // C. Expected Gestation & Birth Due Dates
    breedingRecords
      .filter(b => b.confirmedPregnant && b.outcome === 'Pending')
      .forEach(brd => {
        const dueDate = new Date(brd.expectedDueDate);
        dueDate.setHours(0, 0, 0, 0);
        const diffDays = Math.round((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        items.push({
          id: `brd-${brd.id}`,
          category: 'breeding',
          title: `Expected ${brd.species === 'Cattle' ? 'Calving' : brd.species === 'Sheep' ? 'Lambing' : 'Birth'}: Dam ${brd.damTag} (${brd.damName})`,
          dateStr: brd.expectedDueDate,
          diffDays,
          tagOrSubject: brd.damTag,
          location: brd.species === 'Cattle' ? 'Maternity Pen' : 'Lambing Jug',
          notes: `Sire: ${brd.sireTag} (${brd.sireName}) · Method: ${brd.method}`,
          urgency: diffDays < 0 ? 'overdue' : diffDays === 0 ? 'today' : diffDays <= 7 ? 'soon' : 'upcoming',
          rawItem: brd
        });
      });

    // D. Scheduled Pasture Moves (End Dates of Active & Scheduled Rotations)
    grazingRotations.forEach(rot => {
      const moveDate = new Date(rot.endDate);
      moveDate.setHours(0, 0, 0, 0);
      const diffDays = Math.round((moveDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      items.push({
        id: `rot-${rot.id}`,
        category: 'grazing',
        title: `Pasture Move: ${rot.groupName} (${rot.headCount} head)`,
        dateStr: rot.endDate,
        diffDays,
        tagOrSubject: rot.pastureName,
        location: rot.pastureName,
        notes: `Target Exit Height: ${rot.exitForageHeightInches}" · Status: ${rot.status}`,
        urgency: diffDays < 0 ? 'overdue' : diffDays === 0 ? 'today' : diffDays <= 7 ? 'soon' : 'upcoming',
        rawItem: rot
      });
    });

    // Sort by date ascending (soonest first)
    return items.sort((a, b) => a.diffDays - b.diffDays);
  }, [getUpcomingMedicalTasks, getActiveWithdrawals, breedingRecords, grazingRotations, today]);

  // Filtered calendar items based on range selector
  const filteredCalendarItems = useMemo(() => {
    if (calendarRange === 'today') {
      return calendarItems.filter(item => item.diffDays === 0 || item.urgency === 'overdue');
    }
    if (calendarRange === 'week') {
      return calendarItems.filter(item => item.diffDays <= 7);
    }
    if (calendarRange === 'month') {
      return calendarItems.filter(item => item.diffDays <= 30);
    }
    return calendarItems;
  }, [calendarItems, calendarRange]);

  // Handle Copy Daily Briefing
  const handleCopyBriefing = () => {
    const textLines = [
      `QK FARM MANAGEMENT — DAILY OPERATIONAL BRIEFING`,
      `Date: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`,
      ``,
      `🚨 SICK & QUARANTINED ANIMALS (${sickAnimals.length}):`,
      ...sickAnimals.map(s => `  • [${s.animal.tagNumber}] ${s.animal.name || 'Unnamed'} (${s.animal.breed}) - Pen: ${s.quarantinePen} | Condition: ${s.animal.notes || 'Under observation'}`),
      sickAnimals.length === 0 ? `  • None reported. All livestock healthy.` : '',
      ``,
      `🍼 SOON-TO-BE-BIRTHED ANIMALS (${soonToBeBirthed.length}):`,
      ...soonToBeBirthed.map(b => `  • Dam [${b.record.damTag}] ${b.record.damName} - ${b.diffDays < 0 ? `OVERDUE by ${Math.abs(b.diffDays)} days` : b.diffDays === 0 ? 'DUE TODAY!' : b.diffDays === 1 ? 'DUE TOMORROW' : `Due in ${b.diffDays} days (${b.record.expectedDueDate})`} | Sire: ${b.record.sireTag}`),
      ``,
      `🌾 PASTURE OCCUPANCY & DAYS IN PADDOCK:`,
      ...pastureOccupancy.activeRotations.map(p => `  • ${p.rotation.groupName} (${p.rotation.headCount} head): ${p.daysInPasture} DAYS in ${p.rotation.pastureName} (Scheduled: ${p.scheduledTotalDays} days, ${p.daysRemaining >= 0 ? `${p.daysRemaining} days left` : `OVERSTAYED by ${Math.abs(p.daysRemaining)} days`})`),
      ``,
      `📅 SCHEDULED CALENDAR ITEMS (Next 7 Days):`,
      ...calendarItems.filter(c => c.diffDays <= 7).map(c => `  • [${c.dateStr}] ${c.title} (${c.tagOrSubject})`),
      ``,
      `Generated by QK Farm Management App`
    ];

    navigator.clipboard.writeText(textLines.join('\n'));
    setCopiedBriefing(true);
    setTimeout(() => setCopiedBriefing(false), 2500);
  };

  const handlePrintBriefing = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      
      {/* =================================================================== */}
      {/* DAILY BRIEFING HERO BANNER & PULSE SUMMARY                          */}
      {/* =================================================================== */}
      <div className="bg-gradient-to-br from-stone-900 via-stone-800 to-purple-950 text-white rounded-2xl p-5 sm:p-6 shadow-md border border-stone-800 relative overflow-hidden">
        {/* Decorative background glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-yellow-300 text-xs font-bold uppercase tracking-wider mb-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Daily Farm Operational Overview</span>
              <span className="text-white/40">·</span>
              <span className="text-stone-300 font-mono">
                {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
              <span>Morning Herd & Paddock Briefing</span>
              <span className="px-2 py-0.5 text-xs font-bold bg-yellow-400 text-purple-950 rounded-full">
                Active
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 mt-1 max-w-2xl leading-relaxed">
              Consolidated real-time operational monitor: sick animal quarantine recovery, imminent birthing watch, rotational pasture day tracking, and scheduled veterinary dates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleCopyBriefing}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors flex items-center gap-1.5 shadow-2xs backdrop-blur-xs"
              title="Copy Daily Briefing Summary to Clipboard"
            >
              {copiedBriefing ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-yellow-300" />}
              <span>{copiedBriefing ? 'Briefing Copied!' : 'Copy Summary'}</span>
            </button>
            <button
              onClick={handlePrintBriefing}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors flex items-center gap-1.5 shadow-2xs backdrop-blur-xs"
              title="Print Daily Briefing Report"
            >
              <Printer className="w-3.5 h-3.5 text-stone-300" />
              <span>Print Briefing</span>
            </button>
          </div>
        </div>

        {/* Executive Metric Cards (4 Pillars) */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-5">
          
          {/* Card 1: Sick & Quarantined */}
          <button
            onClick={() => setActiveFilter(activeFilter === 'sick' ? 'all' : 'sick')}
            className={`p-3.5 rounded-xl border text-left transition-all group ${
              activeFilter === 'sick'
                ? 'bg-rose-950/80 border-rose-500 shadow-md ring-2 ring-rose-400/40'
                : 'bg-white/5 hover:bg-white/10 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-rose-300 flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-rose-400" />
                Sick & Quarantined
              </span>
              <span className={`w-2 h-2 rounded-full ${sickAnimals.length > 0 ? 'bg-rose-400 animate-pulse' : 'bg-emerald-400'}`} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black font-mono text-white">
                {sickAnimals.length}
              </span>
              <span className="text-[11px] text-stone-300">head on watch</span>
            </div>
            <div className="mt-1 text-[11px] text-stone-400 truncate">
              {sickAnimals.length > 0 ? 'Active recovery & isolation' : 'All livestock clear & healthy'}
            </div>
          </button>

          {/* Card 2: Soon to be Birthed */}
          <button
            onClick={() => setActiveFilter(activeFilter === 'births' ? 'all' : 'births')}
            className={`p-3.5 rounded-xl border text-left transition-all group ${
              activeFilter === 'births'
                ? 'bg-amber-950/80 border-amber-500 shadow-md ring-2 ring-amber-400/40'
                : 'bg-white/5 hover:bg-white/10 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Baby className="w-4 h-4 text-amber-400" />
                Birthing Watch
              </span>
              <span className={`w-2 h-2 rounded-full ${soonToBeBirthed.some(b => b.isImminent) ? 'bg-amber-400 animate-pulse' : 'bg-stone-500'}`} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black font-mono text-white">
                {soonToBeBirthed.length}
              </span>
              <span className="text-[11px] text-stone-300">confirmed pregnant</span>
            </div>
            <div className="mt-1 text-[11px] text-stone-400 truncate">
              {soonToBeBirthed.filter(b => b.isImminent).length > 0 
                ? `${soonToBeBirthed.filter(b => b.isImminent).length} imminent (<3 days)` 
                : 'Next due in 6+ days'}
            </div>
          </button>

          {/* Card 3: Days in Pasture */}
          <button
            onClick={() => setActiveFilter(activeFilter === 'pastures' ? 'all' : 'pastures')}
            className={`p-3.5 rounded-xl border text-left transition-all group ${
              activeFilter === 'pastures'
                ? 'bg-purple-950/80 border-purple-500 shadow-md ring-2 ring-purple-400/40'
                : 'bg-white/5 hover:bg-white/10 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-purple-300 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-purple-400" />
                Pasture Days Tracker
              </span>
              <span className={`w-2 h-2 rounded-full ${pastureOccupancy.activeRotations.some(p => p.isOverstayed) ? 'bg-yellow-400 animate-pulse' : 'bg-emerald-400'}`} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black font-mono text-white">
                {pastureOccupancy.activeRotations.length}
              </span>
              <span className="text-[11px] text-stone-300">active herds</span>
            </div>
            <div className="mt-1 text-[11px] text-stone-400 truncate">
              {pastureOccupancy.activeRotations.length > 0 
                ? `Max: ${Math.max(...pastureOccupancy.activeRotations.map(p => p.daysInPasture))} days in paddock` 
                : 'No active rotations'}
            </div>
          </button>

          {/* Card 4: Scheduled Calendar Items */}
          <button
            onClick={() => setActiveFilter(activeFilter === 'calendar' ? 'all' : 'calendar')}
            className={`p-3.5 rounded-xl border text-left transition-all group ${
              activeFilter === 'calendar'
                ? 'bg-sky-950/80 border-sky-500 shadow-md ring-2 ring-sky-400/40'
                : 'bg-white/5 hover:bg-white/10 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-sky-300 flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-sky-400" />
                Animal Calendar
              </span>
              <span className="w-2 h-2 rounded-full bg-sky-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black font-mono text-white">
                {calendarItems.filter(c => c.diffDays <= 7).length}
              </span>
              <span className="text-[11px] text-stone-300">items this week</span>
            </div>
            <div className="mt-1 text-[11px] text-stone-400 truncate">
              {calendarItems.filter(c => c.diffDays === 0).length > 0
                ? `${calendarItems.filter(c => c.diffDays === 0).length} action items today!`
                : `${calendarItems.length} total upcoming`}
            </div>
          </button>

        </div>

        {/* Section View Dropdown Menu (Replaces horizontal buttons across top) */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-5 pt-4 border-t border-white/10" ref={filterDropdownRef}>
          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-300 font-semibold flex items-center gap-1.5 shrink-0">
              <Filter className="w-3.5 h-3.5 text-yellow-300" />
              <span>Section View:</span>
            </span>

            <div className="relative">
              <button
                onClick={() => setFilterDropdownOpen(prev => !prev)}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/20 transition-all shadow-2xs backdrop-blur-xs"
                title="Filter briefing pillars"
              >
                <span>
                  {activeFilter === 'all' && 'All Briefing Pillars'}
                  {activeFilter === 'sick' && `🚨 Sick Animals (${sickAnimals.length})`}
                  {activeFilter === 'births' && `🍼 Birthing Watch (${soonToBeBirthed.length})`}
                  {activeFilter === 'pastures' && `🌾 Pasture Days (${pastureOccupancy.activeRotations.length})`}
                  {activeFilter === 'calendar' && `📅 Calendar (${calendarItems.length})`}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-yellow-300 transition-transform duration-200 ${filterDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {filterDropdownOpen && (
                <div className="absolute left-0 mt-2 w-72 bg-stone-900 border border-stone-700 rounded-xl shadow-2xl py-1.5 z-50 text-xs animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold text-stone-400 uppercase tracking-wider border-b border-stone-800 flex items-center justify-between">
                    <span>Filter Briefing View</span>
                    <span className="text-stone-500">Pillars</span>
                  </div>
                  <div className="py-1">
                    <button
                      onClick={() => { setActiveFilter('all'); setFilterDropdownOpen(false); }}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                        activeFilter === 'all' ? 'bg-purple-900/60 text-yellow-300 font-bold' : 'text-stone-200 hover:bg-stone-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                        <span>All Briefing Pillars</span>
                      </div>
                      {activeFilter === 'all' && <Check className="w-3.5 h-3.5 text-yellow-300" />}
                    </button>

                    <button
                      onClick={() => { setActiveFilter('sick'); setFilterDropdownOpen(false); }}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                        activeFilter === 'sick' ? 'bg-rose-950/80 text-rose-300 font-bold' : 'text-stone-200 hover:bg-stone-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <HeartPulse className="w-3.5 h-3.5 text-rose-400" />
                        <span>Sick & Quarantined</span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-rose-900/60 text-rose-300">
                        {sickAnimals.length}
                      </span>
                    </button>

                    <button
                      onClick={() => { setActiveFilter('births'); setFilterDropdownOpen(false); }}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                        activeFilter === 'births' ? 'bg-amber-950/80 text-amber-300 font-bold' : 'text-stone-200 hover:bg-stone-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Baby className="w-3.5 h-3.5 text-amber-400" />
                        <span>Birthing & Calving Watch</span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-900/60 text-amber-300">
                        {soonToBeBirthed.length}
                      </span>
                    </button>

                    <button
                      onClick={() => { setActiveFilter('pastures'); setFilterDropdownOpen(false); }}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                        activeFilter === 'pastures' ? 'bg-purple-950/80 text-purple-300 font-bold' : 'text-stone-200 hover:bg-stone-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Compass className="w-3.5 h-3.5 text-purple-400" />
                        <span>Pasture Days Tracker</span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-purple-900/60 text-purple-300">
                        {pastureOccupancy.activeRotations.length}
                      </span>
                    </button>

                    <button
                      onClick={() => { setActiveFilter('calendar'); setFilterDropdownOpen(false); }}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                        activeFilter === 'calendar' ? 'bg-sky-950/80 text-sky-300 font-bold' : 'text-stone-200 hover:bg-stone-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
                        <span>Animal Calendar Items</span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-900/60 text-sky-300">
                        {calendarItems.length}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="text-[11px] text-stone-300/80">
            Click any metric card above or use the dropdown to focus on a specific pillar.
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* SECTION 1: SICK & QUARANTINED ANIMALS                               */}
      {/* =================================================================== */}
      {(activeFilter === 'all' || activeFilter === 'sick') && (
        <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-stone-200 bg-rose-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-rose-100 border border-rose-300 flex items-center justify-center shrink-0">
                  <HeartPulse className="w-4 h-4 text-rose-700" />
                </div>
                <h3 className="text-base font-bold text-stone-900">
                  Sick Animals & Quarantine Recovery Watch
                </h3>
                <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                  {sickAnimals.length} animal{sickAnimals.length !== 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-1 sm:ml-9">
                Livestock under medical observation, infectious isolation, antibiotic therapy, or acute treatment.
              </p>
            </div>

            <div className="flex items-center gap-2 sm:ml-auto">
              {onOpenNewMedical && (
                <button
                  onClick={onOpenNewMedical}
                  className="px-3 py-1.5 text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Treatment</span>
                </button>
              )}
              <button
                onClick={() => onNavigateTab('medical')}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors flex items-center gap-1"
              >
                <span>Medical Ledger</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {sickAnimals.length > 0 ? (
            <div className="divide-y divide-stone-100">
              {sickAnimals.map(({ animal, latestMed, activeWithdrawal, isQuarantined, quarantinePen }) => (
                <div 
                  key={animal.id}
                  className="p-4 sm:p-5 hover:bg-stone-50/70 transition-colors flex flex-col md:flex-row md:items-start justify-between gap-4"
                >
                  <div className="space-y-2 flex-1">
                    {/* Header info */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => onSelectAnimal(animal)}
                        className="font-mono font-bold text-base text-rose-950 hover:underline flex items-center gap-1"
                        title="Open full animal dossier"
                      >
                        <span>{animal.tagNumber}</span>
                        {animal.name && <span className="font-sans font-semibold text-stone-900">"{animal.name}"</span>}
                      </button>

                      <span className="text-xs text-stone-500">· {animal.breed} ({animal.species})</span>
                      <span className="text-xs text-stone-400">· {animal.sex}</span>

                      {/* Status badge */}
                      <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${
                        isQuarantined
                          ? 'bg-rose-100 text-rose-900 border-rose-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                      }`}>
                        {isQuarantined ? '🚨 QUARANTINED' : '⚠️ UNDER MEDICAL OBSERVATION'}
                      </span>

                      {/* Location Badge */}
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-stone-100 text-stone-700 border border-stone-200 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-stone-500" />
                        <span>{quarantinePen}</span>
                      </span>
                    </div>

                    {/* Sickness / Notes Description */}
                    <div className="p-3 bg-rose-50/50 border border-rose-200/70 rounded-lg text-xs space-y-1">
                      <div className="font-semibold text-rose-950 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                        <span>Clinical Notes & Observations:</span>
                      </div>
                      <p className="text-stone-700 leading-relaxed">
                        {animal.notes || 'Under veterinary observation for clinical recovery.'}
                      </p>
                    </div>

                    {/* Latest Medical Treatment info if present */}
                    {latestMed && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600 bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                        <div>
                          <span className="text-stone-400">Treatment:</span>{' '}
                          <span className="font-semibold text-stone-800">{latestMed.title}</span>
                        </div>
                        {latestMed.dosage && (
                          <div>
                            <span className="text-stone-400">Dose:</span>{' '}
                            <span className="font-medium text-stone-800">{latestMed.dosage}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-stone-400">Administered:</span>{' '}
                          <span className="font-mono text-stone-700">{latestMed.date}</span>
                        </div>
                        {latestMed.administeredBy && (
                          <div>
                            <span className="text-stone-400">By:</span>{' '}
                            <span className="text-stone-700">{latestMed.administeredBy}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Active withdrawal hold alert if present */}
                    {activeWithdrawal && (
                      <div className="flex items-center gap-2 text-xs text-amber-900 bg-amber-50 p-2 rounded border border-amber-200">
                        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>
                          <strong>Food Safety Withdrawal Hold:</strong> Meat/milk withholding active until{' '}
                          <span className="font-mono font-bold">{activeWithdrawal.withdrawalEndDate}</span>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions for this sick animal */}
                  <div className="flex md:flex-col items-center gap-2 shrink-0 md:min-w-[150px]">
                    <button
                      onClick={() => onSelectAnimal(animal)}
                      className="w-full py-2 px-3 text-xs font-semibold text-purple-950 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors border border-purple-200 flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-900" />
                      <span>View Dossier</span>
                    </button>

                    {onAddMedicalForAnimal && (
                      <button
                        onClick={() => onAddMedicalForAnimal(animal)}
                        className="w-full py-2 px-3 text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors border border-rose-200 flex items-center justify-center gap-1.5"
                      >
                        <HeartPulse className="w-3.5 h-3.5" />
                        <span>Add Rx Dose</span>
                      </button>
                    )}

                    {isQuarantined && (
                      <button
                        onClick={() => {
                          if (confirm(`Mark ${animal.tagNumber} (${animal.name || 'Animal'}) as Recovered and restore status to 'Active'?`)) {
                            updateAnimal(animal.id, { 
                              status: 'Active',
                              pasture: 'North Ridge Pasture',
                              notes: `${animal.notes || ''}\n[Recovered & released from quarantine on ${new Date().toISOString().split('T')[0]}]`
                            });
                          }
                        }}
                        className="w-full py-1.5 px-3 text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 hover:bg-emerald-50 rounded-lg transition-colors border border-dashed border-emerald-300 flex items-center justify-center gap-1"
                        title="Release animal from quarantine"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Release to Active</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center bg-emerald-50/30">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-stone-900">All Livestock In Prime Health</h4>
              <p className="text-xs text-stone-500 mt-1 max-w-md mx-auto">
                No animals are currently marked as Quarantined, and no active sickness records or pending recovery observations are logged.
              </p>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SECTION 2: SOON-TO-BE-BIRTHED ANIMALS (GESTATION / CALVING WATCH)  */}
      {/* =================================================================== */}
      {(activeFilter === 'all' || activeFilter === 'births') && (
        <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-stone-200 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0">
                  <Baby className="w-4 h-4 text-amber-800" />
                </div>
                <h3 className="text-base font-bold text-stone-900">
                  Soon-To-Be Birthed Animals (Gestation & Calving/Lambing Watch)
                </h3>
                <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                  {soonToBeBirthed.length} active pregnant
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-1 sm:ml-9">
                Confirmed pregnant dams approaching due dates. Pre-calving pen transfers, maternity jug prep, and countdowns.
              </p>
            </div>

            <div className="flex items-center gap-2 sm:ml-auto">
              <button
                onClick={() => onNavigateTab('breeding')}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors flex items-center gap-1"
              >
                <span>Breeding Registry</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {soonToBeBirthed.length > 0 ? (
            <div className="divide-y divide-stone-100">
              {soonToBeBirthed.map(({ 
                record, 
                damAnimal, 
                diffDays, 
                progressPct, 
                totalGestationDays, 
                daysElapsed,
                isOverdue, 
                isDueToday, 
                isDueTomorrow, 
                isImminent 
              }) => {
                const eventName = record.species === 'Cattle' ? 'Calving' : record.species === 'Sheep' ? 'Lambing' : record.species === 'Swine' ? 'Farrowing' : 'Kidding';

                return (
                  <div 
                    key={record.id}
                    className="p-4 sm:p-5 hover:bg-stone-50/70 transition-colors flex flex-col md:flex-row md:items-start justify-between gap-4"
                  >
                    <div className="space-y-2 flex-1">
                      
                      {/* Dam Header & Due Countdown */}
                      <div className="flex flex-wrap items-center gap-2">
                        {damAnimal ? (
                          <button
                            onClick={() => onSelectAnimal(damAnimal)}
                            className="font-mono font-bold text-base text-purple-950 hover:underline flex items-center gap-1"
                            title="Open Dam Dossier"
                          >
                            <span>Dam: {record.damTag}</span>
                            {record.damName && <span className="font-sans font-semibold text-stone-900">"{record.damName}"</span>}
                          </button>
                        ) : (
                          <span className="font-mono font-bold text-base text-stone-900">
                            Dam: {record.damTag} ({record.damName || 'Dam'})
                          </span>
                        )}

                        <span className="text-xs text-stone-500">· {record.species} ({eventName})</span>

                        {/* Urgency Badge */}
                        {isOverdue && (
                          <span className="px-2.5 py-0.5 text-xs font-bold rounded-md bg-rose-600 text-white animate-pulse">
                            ⚠️ OVERDUE BY {Math.abs(diffDays)} DAY{Math.abs(diffDays) !== 1 ? 'S' : ''}!
                          </span>
                        )}
                        {isDueToday && (
                          <span className="px-2.5 py-0.5 text-xs font-black rounded-md bg-rose-500 text-white animate-pulse">
                            🚨 DUE TODAY! ({record.expectedDueDate})
                          </span>
                        )}
                        {isDueTomorrow && (
                          <span className="px-2.5 py-0.5 text-xs font-bold rounded-md bg-amber-500 text-purple-950">
                            ⚡ DUE TOMORROW! ({record.expectedDueDate})
                          </span>
                        )}
                        {diffDays > 1 && diffDays <= 7 && (
                          <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                            ⏳ Due in {diffDays} days ({record.expectedDueDate})
                          </span>
                        )}
                        {diffDays > 7 && (
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-md bg-stone-100 text-stone-700 border border-stone-200">
                            Due in {diffDays} days ({record.expectedDueDate})
                          </span>
                        )}

                        {/* Sire info */}
                        <span className="text-xs text-stone-500 font-mono">
                          Sire: {record.sireTag} {record.sireName ? `(${record.sireName})` : ''}
                        </span>
                      </div>

                      {/* Gestation progress bar */}
                      <div className="bg-stone-50 p-3 rounded-lg border border-stone-200 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-stone-600 font-medium">
                            Gestation Progress: <strong className="text-stone-900 font-mono">Day {daysElapsed}</strong> of {totalGestationDays} days
                          </span>
                          <span className="font-mono font-bold text-amber-900">{progressPct}%</span>
                        </div>
                        <div className="w-full bg-stone-200 h-2 rounded-full overflow-hidden">
                          <div 
                            className={`h-full transition-all duration-300 ${
                              isImminent ? 'bg-amber-500' : 'bg-purple-800'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-stone-400">
                          <span>Bred: {record.breedingDate || 'Recorded'} via {record.method}</span>
                          <span>Expected Delivery: <strong className="text-stone-700">{record.expectedDueDate}</strong></span>
                        </div>
                      </div>

                      {/* Birthing & Ultrasound Notes */}
                      {record.notes && (
                        <div className="text-xs text-stone-700 bg-amber-50/60 p-2.5 rounded-lg border border-amber-200/80 leading-relaxed">
                          <strong className="text-amber-950">Maternity Notes:</strong> {record.notes}
                        </div>
                      )}
                    </div>

                    {/* Actions for pregnant dam */}
                    <div className="flex md:flex-col items-center gap-2 shrink-0 md:min-w-[155px]">
                      {damAnimal && onRegisterProgeny && (
                        <button
                          onClick={() => onRegisterProgeny(damAnimal)}
                          className="w-full py-2 px-3 text-xs font-bold text-purple-950 bg-yellow-400 hover:bg-yellow-300 rounded-lg transition-colors border border-yellow-500 shadow-xs flex items-center justify-center gap-1.5"
                        >
                          <Baby className="w-3.5 h-3.5" />
                          <span>Register Newborn</span>
                        </button>
                      )}

                      {damAnimal && (
                        <button
                          onClick={() => onSelectAnimal(damAnimal)}
                          className="w-full py-2 px-3 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors flex items-center justify-center gap-1"
                        >
                          <span>Dam Dossier</span>
                        </button>
                      )}

                      <button
                        onClick={() => onNavigateTab('breeding')}
                        className="w-full py-1.5 px-3 text-[11px] font-medium text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-50 transition-colors flex items-center justify-center gap-1"
                      >
                        <span>Gestation Calendar</span>
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center bg-stone-50">
              <Baby className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <h4 className="text-sm font-semibold text-stone-700">No Imminent Births Pending</h4>
              <p className="text-xs text-stone-400 mt-1">
                All breeding records are resolved or no gestations currently in final countdown.
              </p>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SECTION 3: PASTURE OCCUPANCY & HOW MANY DAYS IN WHICH PASTURE       */}
      {/* =================================================================== */}
      {(activeFilter === 'all' || activeFilter === 'pastures') && (
        <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-stone-200 bg-purple-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-purple-100 border border-purple-300 flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4 text-purple-900" />
                </div>
                <h3 className="text-base font-bold text-stone-900">
                  Pasture Occupancy & Days in Paddock
                </h3>
                <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-purple-100 text-purple-950 border border-purple-200">
                  {pastureOccupancy.activeRotations.length} active paddock herds
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-1 sm:ml-9">
                Exact days spent in each grazing parcel, target duration limits, rest recovery periods, and overstay alerts.
              </p>
            </div>

            <div className="flex items-center gap-2 sm:ml-auto">
              {onOpenNewGrazing && (
                <button
                  onClick={onOpenNewGrazing}
                  className="px-3 py-1.5 text-xs font-semibold text-purple-950 bg-purple-100 hover:bg-purple-200 border border-purple-300 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Move Herd / New Rotation</span>
                </button>
              )}
              <button
                onClick={() => onNavigateTab('grazing')}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors flex items-center gap-1"
              >
                <span>Full Grazing Map</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Active Rotations Breakdown */}
          {pastureOccupancy.activeRotations.length > 0 ? (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pastureOccupancy.activeRotations.map(({ 
                  rotation, 
                  pastureObj, 
                  daysInPasture, 
                  scheduledTotalDays, 
                  daysRemaining, 
                  progressPct, 
                  isOverstayed, 
                  overstayDays 
                }) => (
                  <div 
                    key={rotation.id}
                    className={`rounded-xl border p-4 space-y-3 transition-shadow hover:shadow-md ${
                      isOverstayed
                        ? 'bg-rose-50/50 border-rose-300'
                        : 'bg-white border-stone-200'
                    }`}
                  >
                    {/* Header: Pasture & Days */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-purple-800" />
                          <span>{rotation.pastureName}</span>
                        </div>
                        <h4 className="text-base font-bold text-stone-900 mt-0.5">
                          {rotation.groupName}
                        </h4>
                      </div>

                      {/* Prominent Day Counter Badge */}
                      <div className="text-right shrink-0">
                        <span className={`inline-flex flex-col items-end px-2.5 py-1 rounded-lg border ${
                          isOverstayed
                            ? 'bg-rose-100 text-rose-950 border-rose-300'
                            : 'bg-purple-100 text-purple-950 border-purple-300'
                        }`}>
                          <span className="font-mono font-black text-base leading-none">
                            {daysInPasture} DAYS
                          </span>
                          <span className="text-[10px] text-stone-500 uppercase font-semibold mt-0.5">
                            in pasture
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Herd specs */}
                    <div className="grid grid-cols-2 gap-2 text-xs bg-stone-50 p-2.5 rounded-lg border border-stone-100">
                      <div>
                        <span className="text-stone-400 block text-[10px]">Head Count</span>
                        <span className="font-bold text-stone-900 font-mono">{rotation.headCount} head</span>
                      </div>
                      <div>
                        <span className="text-stone-400 block text-[10px]">Species</span>
                        <span className="font-medium text-stone-800">{rotation.species}</span>
                      </div>
                      <div>
                        <span className="text-stone-400 block text-[10px]">Entry Date</span>
                        <span className="font-mono text-stone-700">{rotation.startDate}</span>
                      </div>
                      <div>
                        <span className="text-stone-400 block text-[10px]">Target Exit</span>
                        <span className="font-mono text-stone-700">{rotation.endDate}</span>
                      </div>
                    </div>

                    {/* Progress against scheduled rotation */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-stone-600">
                          {isOverstayed ? (
                            <strong className="text-rose-700">⚠️ OVERSTAYED by {overstayDays} day{overstayDays !== 1 ? 's' : ''}!</strong>
                          ) : (
                            <span>Day <strong>{daysInPasture}</strong> of {scheduledTotalDays} scheduled</span>
                          )}
                        </span>
                        <span className="font-mono text-stone-500 text-[11px]">
                          {daysRemaining >= 0 ? `${daysRemaining} days remaining` : 'Move needed'}
                        </span>
                      </div>
                      <div className="w-full bg-stone-200 h-2 rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${
                            isOverstayed ? 'bg-rose-600' : progressPct > 80 ? 'bg-amber-500' : 'bg-purple-800'
                          }`}
                          style={{ width: `${Math.min(100, progressPct)}%` }}
                        />
                      </div>
                    </div>

                    {/* Forage Height if logged */}
                    {(rotation.entryForageHeightInches || rotation.exitForageHeightInches) && (
                      <div className="text-[11px] text-stone-500 flex items-center justify-between pt-1 border-t border-stone-100">
                        <span>Forage: {rotation.entryForageHeightInches ? `${rotation.entryForageHeightInches}" entry` : ''}</span>
                        <span>Target stubble: {rotation.exitForageHeightInches ? `${rotation.exitForageHeightInches}" exit` : ''}</span>
                      </div>
                    )}

                    {/* Quick Move Action */}
                    <div className="pt-1">
                      <button
                        onClick={() => onNavigateTab('grazing')}
                        className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          isOverstayed
                            ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                            : 'bg-stone-100 hover:bg-stone-200 text-stone-800'
                        }`}
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>{isOverstayed ? 'Rotate Herd Now →' : 'Paddock Rotation Controls'}</span>
                      </button>
                    </div>

                  </div>
                ))}
              </div>

              {/* All Farm Pastures Occupancy Status Table */}
              <div className="mt-4 pt-4 border-t border-stone-200">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                    Full Farm Pasture Inventory ({pastures.length} paddocks total)
                  </h4>
                  <span className="text-[11px] text-stone-400">
                    {pastureOccupancy.allPastureSummary.filter(p => p.isOccupied).length} occupied ·{' '}
                    {pastureOccupancy.allPastureSummary.filter(p => !p.isOccupied).length} resting
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {pastureOccupancy.allPastureSummary.map(({ pasture, isOccupied, activeRot, headCount, daysInPasture }) => (
                    <div 
                      key={pasture.id}
                      className={`p-2.5 rounded-lg border text-xs ${
                        isOccupied 
                          ? 'bg-purple-50/80 border-purple-200 text-purple-950 font-medium'
                          : 'bg-stone-50 border-stone-200 text-stone-500'
                      }`}
                    >
                      <div className="font-semibold truncate text-[11px] text-stone-900">{pasture.name}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5">{pasture.acres} acres</div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          isOccupied ? 'bg-purple-200 text-purple-950' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {isOccupied ? `${headCount} hd` : 'Resting'}
                        </span>
                        {daysInPasture !== null && (
                          <span className="font-mono text-[10px] text-stone-600">
                            Day {daysInPasture}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          ) : (
            <div className="p-8 text-center bg-stone-50">
              <Compass className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <p className="text-xs text-stone-500">No active rotations logged.</p>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SECTION 4: OTHER ANIMAL-RELATED CALENDAR ITEMS                      */}
      {/* =================================================================== */}
      {(activeFilter === 'all' || activeFilter === 'calendar') && (
        <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-stone-200 bg-sky-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-sky-100 border border-sky-300 flex items-center justify-center shrink-0">
                  <CalendarClock className="w-4 h-4 text-sky-800" />
                </div>
                <h3 className="text-base font-bold text-stone-900">
                  Animal Calendar & Scheduled Operations
                </h3>
                <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-sky-100 text-sky-900 border border-sky-300">
                  {filteredCalendarItems.length} events
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-1 sm:ml-9">
                Booster immunizations, withdrawal hold releases, scheduled pasture moves, expected births, and veterinary tasks.
              </p>
            </div>

            {/* Timeframe selector */}
            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-lg shrink-0">
              <button
                onClick={() => setCalendarRange('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  calendarRange === 'all' ? 'bg-white shadow-2xs font-bold text-stone-900' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                All Upcoming
              </button>
              <button
                onClick={() => setCalendarRange('today')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  calendarRange === 'today' ? 'bg-white shadow-2xs font-bold text-stone-900' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Today
              </button>
              <button
                onClick={() => setCalendarRange('week')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  calendarRange === 'week' ? 'bg-white shadow-2xs font-bold text-stone-900' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Next 7 Days
              </button>
              <button
                onClick={() => setCalendarRange('month')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  calendarRange === 'month' ? 'bg-white shadow-2xs font-bold text-stone-900' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Next 30 Days
              </button>
            </div>
          </div>

          {filteredCalendarItems.length > 0 ? (
            <div className="divide-y divide-stone-100">
              {filteredCalendarItems.map((item) => {
                const getCategoryStyles = () => {
                  switch (item.category) {
                    case 'medical':
                      return {
                        icon: HeartPulse,
                        bg: 'bg-rose-50',
                        text: 'text-rose-800',
                        border: 'border-rose-200',
                        badge: 'Immunization / Booster'
                      };
                    case 'withdrawal':
                      return {
                        icon: ShieldAlert,
                        bg: 'bg-amber-50',
                        text: 'text-amber-900',
                        border: 'border-amber-200',
                        badge: 'Food Safety Withdrawal Clear'
                      };
                    case 'breeding':
                      return {
                        icon: Baby,
                        bg: 'bg-purple-50',
                        text: 'text-purple-900',
                        border: 'border-purple-200',
                        badge: 'Birthing Due Date'
                      };
                    case 'grazing':
                      return {
                        icon: Compass,
                        bg: 'bg-emerald-50',
                        text: 'text-emerald-900',
                        border: 'border-emerald-200',
                        badge: 'Pasture Move Schedule'
                      };
                    default:
                      return {
                        icon: Calendar,
                        bg: 'bg-stone-50',
                        text: 'text-stone-800',
                        border: 'border-stone-200',
                        badge: 'Calendar Task'
                      };
                  }
                };

                const style = getCategoryStyles();
                const IconComponent = style.icon;

                return (
                  <div 
                    key={item.id}
                    className="p-3.5 sm:p-4 hover:bg-stone-50/80 transition-colors flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-9 h-9 rounded-lg ${style.bg} border ${style.border} flex items-center justify-center shrink-0 mt-0.5`}>
                        <IconComponent className={`w-4 h-4 ${style.text}`} />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-xs sm:text-sm text-stone-900">
                            {item.title}
                          </span>
                          <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${style.bg} ${style.text} border ${style.border}`}>
                            {style.badge}
                          </span>
                          {item.location && (
                            <span className="text-[11px] text-stone-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              <span>{item.location}</span>
                            </span>
                          )}
                        </div>

                        {item.notes && (
                          <div className="text-xs text-stone-600">
                            {item.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Date and Countdown pill */}
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-xs text-stone-900">
                        {item.dateStr}
                      </div>
                      <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                        item.diffDays < 0 ? 'bg-rose-100 text-rose-800' :
                        item.diffDays === 0 ? 'bg-rose-500 text-white animate-pulse' :
                        item.diffDays === 1 ? 'bg-amber-400 text-purple-950' :
                        item.diffDays <= 7 ? 'bg-amber-100 text-amber-900' :
                        'bg-stone-100 text-stone-600'
                      }`}>
                        {item.diffDays < 0 ? `Overdue ${Math.abs(item.diffDays)}d` :
                         item.diffDays === 0 ? 'TODAY' :
                         item.diffDays === 1 ? 'TOMORROW' :
                         `in ${item.diffDays} days`}
                      </span>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center bg-stone-50">
              <Calendar className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <p className="text-xs text-stone-500">No events found matching this timeframe filter.</p>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
