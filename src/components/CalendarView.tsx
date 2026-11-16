import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Filter, 
  Compass, 
  HeartPulse, 
  Baby, 
  ShieldAlert, 
  Scissors, 
  Wheat, 
  Plus, 
  Download, 
  ExternalLink,
  Info,
  X,
  CheckCircle2,
  Clock,
  MapPin,
  Beef,
  Sparkles
} from 'lucide-react';
import { FarmCalendarEvent, createGoogleCalendarEvent, downloadICSFile } from '../utils/googleCalendarSync';
import { initAuth, googleSignIn } from '../utils/googleAuth';

interface CalendarViewProps {
  onScheduleRotation?: () => void;
  onOpenNewMedical?: () => void;
  onSelectAnimalByTag?: (tag: string) => void;
}

export type CalendarCategoryFilter = 'all' | 'grazing' | 'medical' | 'withdrawal' | 'breeding' | 'shearing' | 'crop_harvest';

export interface UnifiedCalendarEvent {
  id: string;
  category: 'grazing' | 'medical' | 'withdrawal' | 'breeding' | 'shearing' | 'crop_harvest';
  title: string;
  dateStr: string; // YYYY-MM-DD
  endDateStr?: string;
  subjectTagOrName: string;
  location?: string;
  description: string;
  status: string;
  colorTheme: {
    bg: string;
    text: string;
    border: string;
    badgeBg: string;
  };
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  onScheduleRotation,
  onOpenNewMedical,
  onSelectAnimalByTag
}) => {
  const { 
    farmName, 
    animals, 
    medicalRecords, 
    breedingRecords, 
    pastures, 
    grazingRotations,
    animalHarvests,
    harvestYields 
  } = useFarm();

  const [accessToken, setAccessToken] = useState<string | null>(null);

  React.useEffect(() => {
    const unsub = initAuth((currentUser, token) => {
      setAccessToken(token);
    });
    return () => unsub();
  }, []);

  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<CalendarCategoryFilter>('all');
  const [selectedEvent, setSelectedEvent] = useState<UnifiedCalendarEvent | null>(null);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null);
  const [isSyncingGoogle, setIsSyncingGoogle] = useState(false);

  // Normalize today to midnight
  const todayStr = useMemo(() => {
    const t = new Date();
    return t.toISOString().split('T')[0];
  }, []);

  // 1. AGGREGATE ALL FARM EVENTS
  const allEvents = useMemo(() => {
    const list: UnifiedCalendarEvent[] = [];

    // A. Grazing Rotations (Active & Scheduled moves)
    grazingRotations.forEach(rot => {
      list.push({
        id: `rot-start-${rot.id}`,
        category: 'grazing',
        title: `Pasture Entry: ${rot.groupName}`,
        dateStr: rot.startDate,
        endDateStr: rot.endDate,
        subjectTagOrName: rot.groupName,
        location: rot.pastureName,
        description: `${rot.headCount} head assigned to ${rot.pastureName}. Entry forage height: ${rot.entryForageHeightInches || 'N/A'}"`,
        status: rot.status,
        colorTheme: {
          bg: 'bg-emerald-50 hover:bg-emerald-100/80',
          text: 'text-emerald-900',
          border: 'border-emerald-200',
          badgeBg: 'bg-emerald-600 text-white'
        }
      });

      if (rot.endDate && rot.endDate !== rot.startDate) {
        list.push({
          id: `rot-end-${rot.id}`,
          category: 'grazing',
          title: `Pasture Move Due: ${rot.groupName}`,
          dateStr: rot.endDate,
          subjectTagOrName: rot.groupName,
          location: rot.pastureName,
          description: `Rotate ${rot.groupName} out of ${rot.pastureName}. Target exit height: ${rot.exitForageHeightInches || '4'}"`,
          status: rot.status,
          colorTheme: {
            bg: 'bg-emerald-100/90 hover:bg-emerald-200/90',
            text: 'text-emerald-950 font-bold',
            border: 'border-emerald-300',
            badgeBg: 'bg-emerald-700 text-white'
          }
        });
      }
    });

    // B. Medical Records: Vaccinations & Boosters
    medicalRecords.forEach(med => {
      if (med.nextDueDate) {
        list.push({
          id: `med-due-${med.id}`,
          category: 'medical',
          title: `Booster Vaccination: ${med.title}`,
          dateStr: med.nextDueDate,
          subjectTagOrName: med.animalTag,
          location: 'Barn Veterinary Pen',
          description: `Tag ${med.animalTag}: ${med.title} (${med.dosage || 'Standard dose'}) administered by ${med.administeredBy || 'Herd Manager'}.`,
          status: med.resolved ? 'Completed' : 'Due',
          colorTheme: {
            bg: 'bg-rose-50 hover:bg-rose-100/80',
            text: 'text-rose-900',
            border: 'border-rose-200',
            badgeBg: 'bg-rose-600 text-white'
          }
        });
      }

      // C. Medical Records: Food Safety Withdrawal Clearances
      if (med.withdrawalEndDate) {
        list.push({
          id: `med-wth-${med.id}`,
          category: 'withdrawal',
          title: `Withdrawal Clearance: ${med.title}`,
          dateStr: med.withdrawalEndDate,
          subjectTagOrName: med.animalTag,
          description: `Tag ${med.animalTag}: Food safety withdrawal hold clears for meat/milk harvest after ${med.withdrawalDays} days hold.`,
          status: med.withdrawalEndDate <= todayStr ? 'Cleared' : 'Active Hold',
          colorTheme: {
            bg: 'bg-amber-50 hover:bg-amber-100/80',
            text: 'text-amber-950',
            border: 'border-amber-200',
            badgeBg: 'bg-amber-600 text-white'
          }
        });
      }

      // Quarantine / Isolation End Dates
      if (med.isolationEndDate && med.moveToIsolation) {
        list.push({
          id: `med-iso-${med.id}`,
          category: 'medical',
          title: `Quarantine Release: Tag ${med.animalTag}`,
          dateStr: med.isolationEndDate,
          subjectTagOrName: med.animalTag,
          location: med.isolationLocation || 'Sick Bay',
          description: `Tag ${med.animalTag}: Estimated ${med.estimatedIsolationDays || 7} days isolation ends in ${med.isolationLocation || 'Sick Bay Pen'}. Check condition before returning to herd.`,
          status: med.resolved ? 'Completed' : 'Quarantined',
          colorTheme: {
            bg: 'bg-purple-50 hover:bg-purple-100/80',
            text: 'text-purple-950',
            border: 'border-purple-300',
            badgeBg: 'bg-purple-800 text-white'
          }
        });
      }
    });

    // D. Gestation & Birthing Watch (Confirmed Pregnant)
    breedingRecords
      .filter(b => b.confirmedPregnant && b.outcome === 'Pending')
      .forEach(brd => {
        list.push({
          id: `brd-due-${brd.id}`,
          category: 'breeding',
          title: `Expected ${brd.species === 'Cattle' ? 'Calving' : brd.species === 'Sheep' ? 'Lambing' : 'Birth'}: ${brd.damTag}`,
          dateStr: brd.expectedDueDate,
          subjectTagOrName: brd.damTag,
          location: brd.species === 'Cattle' ? 'Maternity Pen' : 'Lambing Jug',
          description: `Dam ${brd.damTag} (${brd.damName || 'Unnamed'}) expected due date. Sire: ${brd.sireTag || 'Unspecified'}. Breeding date: ${brd.breedingDate}.`,
          status: 'Gestation Watch',
          colorTheme: {
            bg: 'bg-purple-100/90 hover:bg-purple-200/90',
            text: 'text-purple-950 font-bold',
            border: 'border-purple-300',
            badgeBg: 'bg-purple-900 text-yellow-300'
          }
        });
      });

    // E. Wool & Fleece Shearing Harvests
    animalHarvests.forEach(ah => {
      list.push({
        id: `wool-${ah.id}`,
        category: 'shearing',
        title: `Wool Shearing: Tag ${ah.animalTag}`,
        dateStr: ah.date,
        subjectTagOrName: ah.animalTag,
        location: ah.storageLocation || 'Wool Shed',
        description: `Tag ${ah.animalTag}: ${ah.weightLbs} lbs ${ah.color} ${ah.harvestType} (${ah.quality}). Shearer: ${ah.shearerOrOperator || 'Farm operator'}`,
        status: 'Harvested',
        colorTheme: {
          bg: 'bg-yellow-50 hover:bg-yellow-100/80',
          text: 'text-yellow-950',
          border: 'border-yellow-300',
          badgeBg: 'bg-yellow-600 text-white'
        }
      });
    });

    // F. Crop Harvests
    harvestYields.forEach(hy => {
      list.push({
        id: `crop-${hy.id}`,
        category: 'crop_harvest',
        title: `Crop Harvest: ${hy.cropName}`,
        dateStr: hy.date,
        subjectTagOrName: hy.fieldName,
        location: hy.storageLocation,
        description: `${hy.cropName} (${hy.harvestedAcres} acres) yield: ${hy.totalYield} ${hy.yieldUnit}. Moisture: ${hy.moisturePercent || 'N/A'}%`,
        status: 'Stored',
        colorTheme: {
          bg: 'bg-yellow-100/90 hover:bg-yellow-200/90',
          text: 'text-amber-950 font-bold',
          border: 'border-amber-300',
          badgeBg: 'bg-amber-800 text-white'
        }
      });
    });

    return list.sort((a, b) => new Date(a.dateStr).getTime() - new Date(b.dateStr).getTime());
  }, [grazingRotations, medicalRecords, breedingRecords, animalHarvests, harvestYields, todayStr]);

  // Filtered Events
  const filteredEvents = useMemo(() => {
    if (activeCategoryFilter === 'all') return allEvents;
    return allEvents.filter(e => e.category === activeCategoryFilter);
  }, [allEvents, activeCategoryFilter]);

  // 2. CALENDAR DATE CALCULATIONS
  // A. Week Mode Days (7 days centered or starting from week start)
  const weekDays = useMemo(() => {
    const startOfWeek = new Date(currentDate);
    const dayOfWeek = startOfWeek.getDay(); // 0 is Sun
    const distanceToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    startOfWeek.setDate(startOfWeek.getDate() + distanceToMon);

    const days: { date: Date; dateStr: string; isToday: boolean; dayName: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(d.getDate() + i);
      const dStr = d.toISOString().split('T')[0];
      days.push({
        date: d,
        dateStr: dStr,
        isToday: dStr === todayStr,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' })
      });
    }
    return days;
  }, [currentDate, todayStr]);

  // B. Month Mode Days Grid
  const monthGridDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const startDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sun
    const offset = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; // Mon-based offset

    const days: { date: Date; dateStr: string; isCurrentMonth: boolean; isToday: boolean }[] = [];

    // Previous month padding
    for (let i = offset; i > 0; i--) {
      const d = new Date(year, month, 1 - i);
      const dStr = d.toISOString().split('T')[0];
      days.push({ date: d, dateStr: dStr, isCurrentMonth: false, isToday: dStr === todayStr });
    }

    // Current month days
    for (let i = 1; i <= lastDayOfMonth.getDate(); i++) {
      const d = new Date(year, month, i);
      const dStr = d.toISOString().split('T')[0];
      days.push({ date: d, dateStr: dStr, isCurrentMonth: true, isToday: dStr === todayStr });
    }

    // Next month padding to fill grid
    const totalCells = Math.ceil(days.length / 7) * 7;
    const remaining = totalCells - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      const dStr = d.toISOString().split('T')[0];
      days.push({ date: d, dateStr: dStr, isCurrentMonth: false, isToday: dStr === todayStr });
    }

    return days;
  }, [currentDate, todayStr]);

  // Calendar Navigation Handlers
  const handlePrev = () => {
    const newD = new Date(currentDate);
    if (viewMode === 'week') {
      newD.setDate(newD.getDate() - 7);
    } else {
      newD.setMonth(newD.getMonth() - 1);
    }
    setCurrentDate(newD);
  };

  const handleNext = () => {
    const newD = new Date(currentDate);
    if (viewMode === 'week') {
      newD.setDate(newD.getDate() + 7);
    } else {
      newD.setMonth(newD.getMonth() + 1);
    }
    setCurrentDate(newD);
  };

  const handleToday = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    setCurrentDate(d);
  };

  // Google Calendar Export Action
  const handleSyncGoogleCalendar = async () => {
    let currentToken = accessToken;

    if (!currentToken) {
      try {
        const res = await googleSignIn();
        if (res?.accessToken) {
          currentToken = res.accessToken;
          setAccessToken(res.accessToken);
        } else {
          return;
        }
      } catch (err: any) {
        setSyncStatusMessage(`Google sign-in error: ${err?.message || 'Authentication failed'}`);
        return;
      }
    }

    setIsSyncingGoogle(true);
    setSyncStatusMessage(null);

    try {
      let count = 0;
      for (const evt of filteredEvents.slice(0, 15)) {
        const farmCalEvt: FarmCalendarEvent = {
          summary: evt.title,
          description: evt.description,
          startIsoDate: evt.dateStr,
          endIsoDate: evt.endDateStr || evt.dateStr,
          location: evt.location || farmName,
          category: evt.category === 'grazing' ? 'grazing' : evt.category === 'medical' || evt.category === 'withdrawal' ? 'medical' : evt.category === 'breeding' ? 'breeding' : 'harvest'
        };
        await createGoogleCalendarEvent(currentToken, farmCalEvt, farmName);
        count++;
      }
      setSyncStatusMessage(`Successfully synced ${count} farm events to Google Calendar under [${farmName}]!`);
    } catch (error: any) {
      setSyncStatusMessage(`Sync error: ${error?.message || 'Failed to sync to Google Calendar'}`);
    } finally {
      setIsSyncingGoogle(false);
    }
  };

  // iCal Download Action
  const handleDownloadICS = () => {
    const icsEvts: FarmCalendarEvent[] = filteredEvents.map(evt => ({
      summary: evt.title,
      description: evt.description,
      startIsoDate: evt.dateStr,
      endIsoDate: evt.endDateStr || evt.dateStr,
      location: evt.location || farmName,
      category: evt.category === 'grazing' ? 'grazing' : evt.category === 'medical' || evt.category === 'withdrawal' ? 'medical' : evt.category === 'breeding' ? 'breeding' : 'harvest'
    }));

    downloadICSFile(icsEvts, farmName);
    setSyncStatusMessage(`Downloaded iCalendar (.ics) file for ${farmName}! Import directly into Google Calendar or Apple Calendar.`);
  };

  const getCategoryIcon = (cat: UnifiedCalendarEvent['category']) => {
    switch (cat) {
      case 'grazing': return Compass;
      case 'medical': return HeartPulse;
      case 'withdrawal': return ShieldAlert;
      case 'breeding': return Baby;
      case 'shearing': return Scissors;
      case 'crop_harvest': return Wheat;
      default: return CalendarIcon;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header Card */}
      <div className="bg-gradient-to-br from-stone-900 via-stone-800 to-purple-950 text-white rounded-2xl p-5 sm:p-6 shadow-md border border-stone-800 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-yellow-300 text-xs font-bold uppercase tracking-wider mb-1">
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>{farmName} Master Calendar</span>
              <span className="text-white/40">·</span>
              <span className="text-stone-300 font-mono">
                {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
              <span>Farm Schedule & Operations Calendar</span>
              <span className="px-2.5 py-0.5 text-xs font-bold bg-yellow-400 text-purple-950 rounded-full">
                {filteredEvents.length} Events
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 mt-1 max-w-2xl leading-relaxed">
              Week and month view of rotational pasture moves, sick bay quarantine release dates, birthing watch countdowns, booster vaccinations, and harvest schedules for <strong className="text-white font-bold">{farmName}</strong>.
            </p>
          </div>

          {/* Top Actions: Google Calendar & iCal Export */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleSyncGoogleCalendar}
              disabled={isSyncingGoogle}
              className="px-3 py-2 text-xs font-bold text-purple-950 bg-yellow-400 hover:bg-yellow-300 border border-yellow-500 rounded-xl transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50"
              title={`Sync schedule directly to Google Calendar labeled [${farmName}]`}
            >
              <CalendarIcon className="w-4 h-4 text-purple-950" />
              <span>{isSyncingGoogle ? 'Syncing...' : `Sync to Google Calendar [${farmName}]`}</span>
            </button>

            <button
              onClick={handleDownloadICS}
              className="px-3 py-2 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
              title={`Export .ics iCalendar file for ${farmName}`}
            >
              <Download className="w-4 h-4 text-yellow-300" />
              <span>Export .ics Calendar</span>
            </button>
          </div>
        </div>

        {/* Sync Status Banner if active */}
        {syncStatusMessage && (
          <div className="relative z-10 mt-3 p-3 bg-purple-900/90 border border-yellow-400/40 rounded-xl text-xs text-yellow-200 flex items-center justify-between shadow-md">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-yellow-400 shrink-0" />
              <span>{syncStatusMessage}</span>
            </div>
            <button
              onClick={() => setSyncStatusMessage(null)}
              className="p-1 text-stone-300 hover:text-white rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Calendar View Switcher & Navigation Bar */}
        <div className="relative z-10 mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          
          {/* Left: View Mode Toggle & Navigation */}
          <div className="flex items-center gap-2">
            <div className="bg-white/10 p-1 rounded-xl border border-white/15 flex items-center gap-1">
              <button
                onClick={() => setViewMode('week')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  viewMode === 'week'
                    ? 'bg-yellow-400 text-purple-950 shadow-xs'
                    : 'text-stone-300 hover:text-white hover:bg-white/10'
                }`}
              >
                Week View
              </button>
              <button
                onClick={() => setViewMode('month')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  viewMode === 'month'
                    ? 'bg-yellow-400 text-purple-950 shadow-xs'
                    : 'text-stone-300 hover:text-white hover:bg-white/10'
                }`}
              >
                Month View
              </button>
            </div>

            {/* Navigation arrows */}
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl border border-white/15">
              <button
                onClick={handlePrev}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded-lg"
                title="Previous period"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleToday}
                className="px-2.5 py-1 text-xs font-bold text-yellow-300 hover:bg-white/10 rounded-lg"
              >
                Today
              </button>
              <button
                onClick={handleNext}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded-lg"
                title="Next period"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right: Quick Action Shortcuts */}
          <div className="flex items-center gap-2">
            {onScheduleRotation && (
              <button
                onClick={onScheduleRotation}
                className="px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700/60 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Schedule Rotation</span>
              </button>
            )}

            {onOpenNewMedical && (
              <button
                onClick={onOpenNewMedical}
                className="px-3 py-1.5 text-xs font-semibold text-rose-300 bg-rose-950/80 hover:bg-rose-900 border border-rose-700/60 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <HeartPulse className="w-3.5 h-3.5" />
                <span>Log Medical Task</span>
              </button>
            )}
          </div>

        </div>

      </div>

      {/* Category Filter Pills */}
      <div className="bg-white border border-stone-200 rounded-xl p-3 shadow-2xs flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-xs font-bold text-stone-500 flex items-center gap-1 shrink-0 mr-1 pl-1">
          <Filter className="w-3.5 h-3.5 text-purple-900" />
          <span>Category:</span>
        </span>

        {[
          { id: 'all', label: 'All Items', icon: Sparkles, count: allEvents.length },
          { id: 'grazing', label: 'Pasture Moves', icon: Compass, count: allEvents.filter(e => e.category === 'grazing').length },
          { id: 'breeding', label: 'Birthing Watch', icon: Baby, count: allEvents.filter(e => e.category === 'breeding').length },
          { id: 'medical', label: 'Veterinary', icon: HeartPulse, count: allEvents.filter(e => e.category === 'medical').length },
          { id: 'withdrawal', label: 'Withdrawal Clearances', icon: ShieldAlert, count: allEvents.filter(e => e.category === 'withdrawal').length },
          { id: 'shearing', label: 'Wool Shearing', icon: Scissors, count: allEvents.filter(e => e.category === 'shearing').length },
          { id: 'crop_harvest', label: 'Crop Harvests', icon: Wheat, count: allEvents.filter(e => e.category === 'crop_harvest').length },
        ].map(cat => {
          const Icon = cat.icon;
          const isActive = activeCategoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategoryFilter(cat.id as CalendarCategoryFilter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                isActive
                  ? 'bg-purple-900 text-yellow-300 shadow-2xs'
                  : 'bg-stone-100 hover:bg-stone-200/80 text-stone-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat.label}</span>
              <span className={`px-1.5 py-0.2 rounded font-mono text-[10px] ${
                isActive ? 'bg-purple-950 text-yellow-300' : 'bg-stone-200 text-stone-600'
              }`}>
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* CALENDAR DISPLAY MODE 1: WEEK VIEW                                  */}
      {/* =================================================================== */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map(day => {
            const dayEvents = filteredEvents.filter(e => e.dateStr === day.dateStr);

            return (
              <div 
                key={day.dateStr}
                className={`bg-white border rounded-xl shadow-2xs overflow-hidden flex flex-col min-h-[320px] ${
                  day.isToday ? 'border-purple-800 ring-2 ring-purple-900/20' : 'border-stone-200'
                }`}
              >
                {/* Column Day Header */}
                <div className={`p-2.5 text-center border-b font-bold ${
                  day.isToday 
                    ? 'bg-purple-900 text-yellow-300 border-purple-800' 
                    : 'bg-stone-100 text-stone-800 border-stone-200'
                }`}>
                  <div className="text-xs uppercase tracking-wider">{day.dayName}</div>
                  {day.isToday && (
                    <span className="inline-block mt-0.5 px-1.5 py-0.2 text-[9px] font-extrabold bg-yellow-400 text-purple-950 rounded uppercase">
                      Today
                    </span>
                  )}
                </div>

                {/* Column Events List */}
                <div className="p-2 space-y-2 flex-1 overflow-y-auto">
                  {dayEvents.length > 0 ? (
                    dayEvents.map(evt => {
                      const Icon = getCategoryIcon(evt.category);
                      return (
                        <button
                          key={evt.id}
                          onClick={() => setSelectedEvent(evt)}
                          className={`w-full text-left p-2.5 rounded-lg border text-xs transition-all ${evt.colorTheme.bg} ${evt.colorTheme.border} shadow-2xs hover:shadow-xs group`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${evt.colorTheme.badgeBg}`}>
                              {evt.status}
                            </span>
                            <Icon className="w-3.5 h-3.5 shrink-0 text-stone-600 group-hover:scale-110 transition-transform" />
                          </div>

                          <div className={`font-bold leading-tight ${evt.colorTheme.text}`}>
                            {evt.title}
                          </div>

                          <div className="text-[10px] text-stone-600 font-medium mt-1 flex items-center justify-between gap-1">
                            <span className="truncate">Tag/Loc: {evt.subjectTagOrName}</span>
                            {evt.location && <span className="text-stone-500 shrink-0">📍 {evt.location}</span>}
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center p-4 text-center text-stone-400 text-xs italic">
                      No schedule items
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =================================================================== */}
      {/* CALENDAR DISPLAY MODE 2: MONTH VIEW                                 */}
      {/* =================================================================== */}
      {viewMode === 'month' && (
        <div className="bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden">
          
          {/* Day of week headers */}
          <div className="grid grid-cols-7 border-b border-stone-200 bg-stone-100 text-stone-700 text-xs font-bold text-center py-2.5">
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
            <div>Sun</div>
          </div>

          {/* Month Cells Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-stone-200 bg-stone-100/50">
            {monthGridDays.map((cell, idx) => {
              const dayEvts = filteredEvents.filter(e => e.dateStr === cell.dateStr);

              return (
                <div 
                  key={idx}
                  className={`min-h-[110px] p-1.5 sm:p-2 bg-white flex flex-col ${
                    !cell.isCurrentMonth ? 'bg-stone-50/60 text-stone-400' : ''
                  } ${cell.isToday ? 'bg-purple-50/50 ring-2 ring-purple-900/30 inset-0 z-10 font-bold' : ''}`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`font-mono text-xs ${
                      cell.isToday ? 'text-purple-900 font-extrabold bg-yellow-300 px-1.5 py-0.5 rounded' : cell.isCurrentMonth ? 'text-stone-900 font-bold' : 'text-stone-400'
                    }`}>
                      {cell.date.getDate()}
                    </span>
                    {dayEvts.length > 0 && (
                      <span className="text-[10px] font-mono text-purple-900 bg-purple-100 px-1 py-0.2 rounded font-bold">
                        {dayEvts.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 overflow-y-auto max-h-[85px] flex-1">
                    {dayEvts.map(evt => {
                      const Icon = getCategoryIcon(evt.category);
                      return (
                        <button
                          key={evt.id}
                          onClick={() => setSelectedEvent(evt)}
                          className={`w-full text-left px-1.5 py-1 rounded text-[10px] border truncate flex items-center gap-1 ${evt.colorTheme.bg} ${evt.colorTheme.border} ${evt.colorTheme.text} transition-all hover:scale-[1.02]`}
                          title={`${evt.title}: ${evt.description}`}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span className="truncate">{evt.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      )}

      {/* =================================================================== */}
      {/* EVENT DETAILS MODAL                                                 */}
      {/* =================================================================== */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            
            <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white ${selectedEvent.colorTheme.badgeBg}`}>
                  {React.createElement(getCategoryIcon(selectedEvent.category), { className: 'w-4 h-4' })}
                </div>
                <div>
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">Farm Event Details</span>
                  <h3 className="text-base font-bold text-stone-900">{selectedEvent.title}</h3>
                </div>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between bg-stone-50 p-3 rounded-xl border border-stone-200">
                <div>
                  <span className="text-stone-400 text-[10px] block uppercase font-bold">Scheduled Date</span>
                  <span className="font-mono font-bold text-sm text-stone-900">{selectedEvent.dateStr}</span>
                </div>
                <div>
                  <span className="text-stone-400 text-[10px] block uppercase font-bold">Status</span>
                  <span className={`px-2 py-0.5 text-xs font-bold rounded ${selectedEvent.colorTheme.badgeBg}`}>
                    {selectedEvent.status}
                  </span>
                </div>
              </div>

              {selectedEvent.location && (
                <div className="flex items-center gap-2 text-stone-700 font-medium">
                  <MapPin className="w-4 h-4 text-stone-400 shrink-0" />
                  <span>Location: <strong>{selectedEvent.location}</strong></span>
                </div>
              )}

              <div className="space-y-1">
                <span className="font-bold text-stone-800">Description & Notes:</span>
                <p className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-stone-700 leading-relaxed">
                  {selectedEvent.description}
                </p>
              </div>

              {onSelectAnimalByTag && selectedEvent.subjectTagOrName && (
                <div className="pt-2 border-t border-stone-100 flex items-center justify-between">
                  <span className="text-stone-500">Subject Tag: <strong className="font-mono text-stone-900">{selectedEvent.subjectTagOrName}</strong></span>
                  <button
                    onClick={() => {
                      const tag = selectedEvent.subjectTagOrName;
                      setSelectedEvent(null);
                      onSelectAnimalByTag(tag);
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 rounded-lg transition-colors flex items-center gap-1"
                  >
                    <span>View Dossier</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-end">
              <button
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 text-xs font-bold text-stone-700 bg-white border border-stone-200 hover:bg-stone-50 rounded-xl"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
