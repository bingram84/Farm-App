import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { GrazingRotation, Pasture, LivestockGroup } from '../types/farm';
import { 
  Calendar as CalendarIcon, 
  Compass, 
  RotateCcw, 
  Plus, 
  Mic, 
  ChevronLeft, 
  ChevronRight, 
  Download, 
  Clock, 
  CheckCircle2, 
  CalendarClock, 
  Layers, 
  Sparkles,
  MapPin,
  Beef,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  Info,
  X
} from 'lucide-react';

interface GrazingViewProps {
  onScheduleRotation: (prefill?: { pastureId?: string; groupId?: string; date?: string }) => void;
  onOpenVoice: () => void;
  onSelectAnimalByTag?: (tag: string) => void;
}

type ViewMode = 'calendar' | 'timeline' | 'agenda';

export const GrazingView: React.FC<GrazingViewProps> = ({
  onScheduleRotation,
  onOpenVoice,
  onSelectAnimalByTag
}) => {
  const { 
    pastures, 
    livestockGroups, 
    grazingRotations, 
    deleteGrazingRotation,
    quickMoveGroup,
    exportGrazingCSV,
    animals 
  } = useFarm();

  const [viewMode, setViewMode] = useState<ViewMode>('calendar');
  const [selectedMonthDate, setSelectedMonthDate] = useState<Date>(new Date());
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<string>(new Date().toISOString().split('T')[0]);
  const [speciesFilter, setSpeciesFilter] = useState<string>('all');
  const [pastureFilter, setPastureFilter] = useState<string>('all');

  // Quick Move Modal State
  const [isQuickMoveOpen, setIsQuickMoveOpen] = useState(false);
  const [quickMoveGroupId, setQuickMoveGroupId] = useState<string>('');
  const [quickMovePastureId, setQuickMovePastureId] = useState<string>('');
  const [quickMoveDays, setQuickMoveDays] = useState<number>(7);

  // Today reference string
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Filtered rotations
  const filteredRotations = useMemo(() => {
    return grazingRotations.filter(rot => {
      if (speciesFilter !== 'all' && rot.species !== speciesFilter) return false;
      if (pastureFilter !== 'all' && rot.pastureId !== pastureFilter) return false;
      return true;
    });
  }, [grazingRotations, speciesFilter, pastureFilter]);

  // Compute status for each pasture: Occupied vs Resting
  const pastureStatuses = useMemo(() => {
    return pastures.map(pasture => {
      // Find active rotation in this pasture
      const activeRotation = grazingRotations.find(
        r => r.pastureId === pasture.id && r.status === 'Active'
      );

      // Find most recent completed rotation to calculate rest days
      const completedRotations = grazingRotations
        .filter(r => r.pastureId === pasture.id && r.status === 'Completed')
        .sort((a, b) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime());
      
      const lastCompleted = completedRotations[0];
      let daysRested = 0;
      if (lastCompleted && !activeRotation) {
        const exitTime = new Date(lastCompleted.endDate).getTime();
        const nowTime = new Date(todayStr).getTime();
        daysRested = Math.max(0, Math.round((nowTime - exitTime) / (1000 * 60 * 60 * 24)));
      }

      // Animals currently recorded in this pasture
      const animalsInPasture = animals.filter(
        a => a.pasture && a.pasture.toLowerCase().includes(pasture.name.toLowerCase())
      );

      return {
        pasture,
        activeRotation,
        isOccupied: Boolean(activeRotation),
        daysRested,
        restPercent: pasture.targetRestDays > 0 ? Math.min(100, Math.round((daysRested / pasture.targetRestDays) * 100)) : 100,
        animalsInPasture
      };
    });
  }, [pastures, grazingRotations, animals, todayStr]);

  // Calendar calculations
  const year = selectedMonthDate.getFullYear();
  const month = selectedMonthDate.getMonth();

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const startDayIndex = firstDayOfMonth.getDay(); // 0 = Sun
    const totalDays = lastDayOfMonth.getDate();

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];

    // Previous month padding
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDayIndex - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const prevDate = new Date(year, month - 1, d);
      days.push({
        dateStr: prevDate.toISOString().split('T')[0],
        dayNum: d,
        isCurrentMonth: false
      });
    }

    // Current month days
    for (let i = 1; i <= totalDays; i++) {
      const currDate = new Date(year, month, i);
      days.push({
        dateStr: currDate.toISOString().split('T')[0],
        dayNum: i,
        isCurrentMonth: true
      });
    }

    // Next month padding to fill grid
    const remaining = 35 - days.length > 0 ? 35 - days.length : (42 - days.length > 0 ? 42 - days.length : 0);
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(year, month + 1, i);
      days.push({
        dateStr: nextDate.toISOString().split('T')[0],
        dayNum: i,
        isCurrentMonth: false
      });
    }

    return days;
  }, [year, month]);

  // Find rotations for a given day
  const getRotationsForDay = (dateStr: string) => {
    return filteredRotations.filter(r => {
      return dateStr >= r.startDate && dateStr <= r.endDate;
    });
  };

  // Month navigation
  const prevMonth = () => {
    setSelectedMonthDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setSelectedMonthDate(new Date(year, month + 1, 1));
  };

  const setMonthToday = () => {
    setSelectedMonthDate(new Date());
    setSelectedCalendarDay(todayStr);
  };

  // Group color helper
  const getGroupBadgeColor = (colorName: string) => {
    switch (colorName) {
      case 'emerald':
        return 'bg-emerald-100 text-emerald-900 border-emerald-300';
      case 'sky':
        return 'bg-sky-100 text-sky-900 border-sky-300';
      case 'amber':
        return 'bg-amber-100 text-amber-900 border-amber-300';
      case 'purple':
        return 'bg-purple-100 text-purple-900 border-purple-300';
      case 'rose':
        return 'bg-rose-100 text-rose-900 border-rose-300';
      default:
        return 'bg-stone-100 text-stone-800 border-stone-300';
    }
  };

  // Rotations for the currently selected day
  const selectedDayRotations = useMemo(() => {
    return getRotationsForDay(selectedCalendarDay);
  }, [selectedCalendarDay, filteredRotations]);

  // Execute Quick Move
  const handleExecuteQuickMove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMoveGroupId || !quickMovePastureId) return;

    quickMoveGroup(quickMoveGroupId, quickMovePastureId, quickMoveDays);
    setIsQuickMoveOpen(false);
  };

  // Summary Metrics
  const totalOccupied = pastureStatuses.filter(p => p.isOccupied).length;
  const totalResting = pastureStatuses.filter(p => !p.isOccupied).length;
  const totalHeadOnPasture = pastureStatuses.reduce((acc, p) => acc + (p.activeRotation?.headCount || 0), 0);

  // Upcoming moves in next 7 days
  const upcomingMoves = useMemo(() => {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekStr = nextWeek.toISOString().split('T')[0];

    return grazingRotations.filter(r => {
      return r.startDate > todayStr && r.startDate <= nextWeekStr;
    }).sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [grazingRotations, todayStr]);

  return (
    <div className="space-y-6">

      {/* Top Header & Mobile Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight flex items-center gap-2">
              <span>Pastures & Grazing Rotation</span>
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-900">
              <Compass className="w-3.5 h-3.5" />
              <span>Regenerative Grazing</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Calendar-based livestock assignments, paddock rest periods & forage height tracking.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Universal Voice Mic Trigger */}
          <button
            onClick={onOpenVoice}
            className="px-3 py-2 bg-white hover:bg-stone-50 text-stone-900 border border-stone-200 rounded-lg text-xs font-semibold transition-all shadow-2xs flex items-center gap-2 min-h-[40px] group"
            title="Speak grazing rotation move with 'Hey Google' & Gemini"
          >
            <div className="flex items-center gap-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4285F4]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#EA4335]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#FBBC05]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#34A853]" />
            </div>
            <span>Hey Google / Voice</span>
            <Mic className="w-3.5 h-3.5 text-stone-500 group-hover:text-purple-800" />
          </button>

          {/* Quick Rotate Herd Button */}
          <button
            onClick={() => {
              setQuickMoveGroupId(livestockGroups[0]?.id || '');
              setQuickMovePastureId(pastures[0]?.id || '');
              setIsQuickMoveOpen(true);
            }}
            className="px-3.5 py-2 bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 min-h-[40px] shadow-2xs"
          >
            <RotateCcw className="w-3.5 h-3.5 text-stone-600" />
            <span>Quick Move</span>
          </button>

          {/* Schedule Move Button */}
          <button
            onClick={() => onScheduleRotation()}
            className="px-4 py-2 bg-purple-900 hover:bg-purple-800 text-yellow-300 rounded-lg text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5 min-h-[40px] border border-purple-950"
          >
            <Plus className="w-4 h-4 text-yellow-400" />
            <span>Schedule Move</span>
          </button>

          {/* Export CSV */}
          <button
            onClick={() => {
              const csv = exportGrazingCSV();
              const blob = new Blob([csv], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `grazing-rotation-${new Date().toISOString().split('T')[0]}.csv`;
              a.click();
            }}
            title="Export Grazing History to CSV"
            className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-2xs">
          <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Occupied Pastures</div>
          <div className="text-xl sm:text-2xl font-bold text-stone-900 mt-1 flex items-baseline gap-1.5">
            <span>{totalOccupied}</span>
            <span className="text-xs font-normal text-stone-400">of {pastures.length}</span>
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
            {totalHeadOnPasture} total head grazing
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-2xs">
          <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Resting for Regrowth</div>
          <div className="text-xl sm:text-2xl font-bold text-stone-900 mt-1 flex items-baseline gap-1.5">
            <span>{totalResting}</span>
            <span className="text-xs font-normal text-stone-400">paddocks</span>
          </div>
          <div className="text-[11px] text-stone-500 font-medium mt-0.5">
            Average rest: 24+ days
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-2xs">
          <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Total Grazing Acres</div>
          <div className="text-xl sm:text-2xl font-bold text-stone-900 mt-1">
            {pastures.reduce((acc, p) => acc + p.acres, 0)} <span className="text-xs font-normal text-stone-400">acres</span>
          </div>
          <div className="text-[11px] text-stone-500 font-medium mt-0.5">
            {livestockGroups.length} herds in rotation
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-2xs">
          <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Upcoming Moves (7d)</div>
          <div className="text-xl sm:text-2xl font-bold text-stone-900 mt-1 flex items-baseline gap-1.5">
            <span>{upcomingMoves.length}</span>
            <span className="text-xs font-normal text-stone-400">scheduled</span>
          </div>
          <div className="text-[11px] text-amber-700 font-medium mt-0.5 truncate">
            {upcomingMoves[0] ? `Next: ${upcomingMoves[0].startDate}` : 'None pending'}
          </div>
        </div>
      </div>

      {/* Live Pasture Cards Overview (At-a-glance status) */}
      <div className="bg-white rounded-xl border border-stone-200 p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-purple-800" />
            <h2 className="text-sm font-bold text-stone-900">Current Pasture Assignments & Rest Status</h2>
          </div>
          <span className="text-xs text-stone-400">
            {pastures.length} Total Paddocks
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {pastureStatuses.map(({ pasture, activeRotation, isOccupied, daysRested, restPercent, animalsInPasture }) => {
            const group = activeRotation 
              ? livestockGroups.find(g => g.id === activeRotation.groupId) 
              : null;

            return (
              <div 
                key={pasture.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  isOccupied 
                    ? 'border-purple-300 bg-purple-50/40 shadow-xs' 
                    : 'border-stone-200 bg-stone-50/50'
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="font-bold text-xs text-stone-900 flex items-center gap-1.5">
                      <span>{pasture.name}</span>
                      <span className="text-[10px] text-stone-400 font-normal">({pasture.acres} ac)</span>
                    </div>
                    <div className="text-[11px] text-stone-500 truncate max-w-[200px]">
                      {pasture.forageType}
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    isOccupied 
                      ? 'bg-purple-900 text-yellow-300' 
                      : 'bg-stone-200 text-stone-700'
                  }`}>
                    {isOccupied ? 'OCCUPIED' : 'RESTING'}
                  </span>
                </div>

                {/* State Details */}
                {isOccupied && activeRotation ? (
                  <div className="space-y-2 mt-2 pt-2 border-t border-purple-200/60 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-purple-950 flex items-center gap-1">
                        <Beef className="w-3.5 h-3.5 text-purple-700" />
                        <span>{activeRotation.groupName}</span>
                      </span>
                      <span className="font-mono text-[11px] text-stone-600">
                        {activeRotation.headCount} head
                      </span>
                    </div>

                    <div className="text-[11px] text-stone-500 flex items-center justify-between">
                      <span>In pasture: {activeRotation.startDate}</span>
                      <span>Exit: {activeRotation.endDate}</span>
                    </div>

                    {/* Animal tags preview */}
                    {animalsInPasture.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap pt-0.5">
                        <span className="text-[10px] text-stone-400">Animals:</span>
                        {animalsInPasture.slice(0, 3).map(a => (
                          <button
                            key={a.id}
                            onClick={() => onSelectAnimalByTag?.(a.tagNumber)}
                            className="font-mono text-[10px] px-1 rounded bg-white border border-stone-200 text-stone-700 hover:text-purple-800"
                          >
                            {a.tagNumber}
                          </button>
                        ))}
                        {animalsInPasture.length > 3 && (
                          <span className="text-[10px] text-stone-400">+{animalsInPasture.length - 3}</span>
                        )}
                      </div>
                    )}

                    {/* Quick Move Button */}
                    <div className="pt-1 flex items-center justify-end">
                      <button
                        onClick={() => {
                          setQuickMoveGroupId(activeRotation.groupId);
                          setQuickMovePastureId(pastures.find(p => p.id !== pasture.id)?.id || '');
                          setIsQuickMoveOpen(true);
                        }}
                        className="text-[11px] text-purple-900 hover:text-purple-950 font-bold flex items-center gap-1 hover:underline min-h-[28px]"
                      >
                        <span>Rotate Out</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 mt-2 pt-2 border-t border-stone-200 text-xs">
                    {/* Rest Progress */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-stone-500">Forage Rest:</span>
                        <span className="font-semibold text-stone-700">
                          {daysRested} / {pasture.targetRestDays} days ({restPercent}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-stone-200 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all ${
                            restPercent >= 100 ? 'bg-purple-700' : 'bg-yellow-500'
                          }`}
                          style={{ width: `${restPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-stone-400">
                      <span>Water: {pasture.waterSource ? 'Active' : 'Dry'}</span>
                      <button
                        onClick={() => {
                          setQuickMovePastureId(pasture.id);
                          setQuickMoveGroupId(livestockGroups[0]?.id || '');
                          setIsQuickMoveOpen(true);
                        }}
                        className="font-bold text-purple-900 hover:text-purple-950 hover:underline min-h-[28px]"
                      >
                        + Move Herd Here
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Grazing Calendar Section */}
      <div className="bg-white rounded-xl border border-stone-200 shadow-2xs overflow-hidden">
        
        {/* Calendar Toolbar Header */}
        <div className="p-4 border-b border-stone-200 bg-stone-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          
          {/* Month / Year Navigator */}
          <div className="flex items-center gap-2">
            <button
              onClick={prevMonth}
              className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            
            <div className="font-bold text-sm sm:text-base text-stone-900 min-w-[140px] text-center">
              {selectedMonthDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </div>

            <button
              onClick={nextMonth}
              className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              onClick={setMonthToday}
              className="px-2.5 py-1 text-xs font-semibold bg-white border border-stone-300 text-stone-700 hover:bg-stone-100 rounded-md transition-colors min-h-[32px]"
            >
              Today
            </button>
          </div>

          {/* View Modes & Filters */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Species Filter */}
            <select
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-medium text-stone-700 focus:outline-none min-h-[36px]"
            >
              <option value="all">All Livestock Species</option>
              <option value="Cattle">Cattle Herds</option>
              <option value="Sheep">Sheep Flocks</option>
              <option value="Goat">Goat Herds</option>
            </select>

            {/* View Mode Toggle */}
            <div className="flex items-center p-0.5 bg-stone-200/80 rounded-lg text-xs font-semibold">
              <button
                onClick={() => setViewMode('calendar')}
                className={`px-3 py-1 rounded-md transition-colors min-h-[32px] ${
                  viewMode === 'calendar' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Month Grid
              </button>
              <button
                onClick={() => setViewMode('timeline')}
                className={`px-3 py-1 rounded-md transition-colors min-h-[32px] ${
                  viewMode === 'timeline' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Paddock Timeline
              </button>
              <button
                onClick={() => setViewMode('agenda')}
                className={`px-3 py-1 rounded-md transition-colors min-h-[32px] ${
                  viewMode === 'agenda' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Agenda List
              </button>
            </div>

          </div>

        </div>

        {/* View Mode 1: Month Calendar Grid */}
        {viewMode === 'calendar' && (
          <div>
            {/* Days of Week Header */}
            <div className="grid grid-cols-7 border-b border-stone-200 bg-stone-100/50 text-center text-[11px] font-bold text-stone-500 py-2">
              <span>SUN</span>
              <span>MON</span>
              <span>TUE</span>
              <span>WED</span>
              <span>THU</span>
              <span>FRI</span>
              <span>SAT</span>
            </div>

            {/* 7-column Calendar Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-stone-200">
              {calendarDays.map(({ dateStr, dayNum, isCurrentMonth }) => {
                const dayRotations = getRotationsForDay(dateStr);
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === selectedCalendarDay;

                return (
                  <div
                    key={dateStr}
                    onClick={() => setSelectedCalendarDay(dateStr)}
                    className={`min-h-[85px] sm:min-h-[110px] p-1.5 sm:p-2 flex flex-col justify-between cursor-pointer transition-colors ${
                      !isCurrentMonth 
                        ? 'bg-stone-50/60 text-stone-300' 
                        : isSelected 
                        ? 'bg-purple-50/70 ring-2 ring-purple-800 inset-0' 
                        : 'bg-white hover:bg-stone-50/80 text-stone-800'
                    }`}
                  >
                    {/* Day Number and Today Indicator */}
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday 
                          ? 'bg-purple-900 text-yellow-300' 
                          : isSelected 
                          ? 'text-purple-950 font-extrabold' 
                          : 'text-stone-700'
                      }`}>
                        {dayNum}
                      </span>
                      {dayRotations.length > 0 && (
                        <span className="text-[10px] font-mono font-semibold text-stone-400 hidden sm:inline">
                          {dayRotations.length} herd{dayRotations.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>

                    {/* Day Rotation Badges (max 2 visible, with +count) */}
                    <div className="space-y-1 my-1 flex-1 overflow-hidden">
                      {dayRotations.slice(0, 2).map(rot => {
                        const group = livestockGroups.find(g => g.id === rot.groupId);
                        const badgeColor = getGroupBadgeColor(group?.color || 'purple');

                        return (
                          <div
                            key={rot.id}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border truncate ${badgeColor}`}
                            title={`${rot.groupName} in ${rot.pastureName} (${rot.headCount} head)`}
                          >
                            <span className="truncate">{rot.groupName.split(' ')[0]}</span>
                            <span className="opacity-75 text-[9px] ml-1">@{rot.pastureName.split(' ')[0]}</span>
                          </div>
                        );
                      })}
                      {dayRotations.length > 2 && (
                        <div className="text-[9px] font-bold text-stone-400 pl-1">
                          +{dayRotations.length - 2} more
                        </div>
                      )}
                    </div>

                    {/* Subtle dot on phone screens if occupied */}
                    <div className="sm:hidden flex items-center justify-center">
                      {dayRotations.length > 0 && (
                        <div className="w-1.5 h-1.5 rounded-full bg-purple-700" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* View Mode 2: Paddock Gantt Timeline */}
        {viewMode === 'timeline' && (
          <div className="overflow-x-auto p-4">
            <div className="min-w-[700px] space-y-3">
              <div className="text-xs text-stone-500 font-medium pb-2">
                Paddock occupancy timeline for {selectedMonthDate.toLocaleString('default', { month: 'long', year: 'numeric' })}:
              </div>

              {pastures.map(pas => {
                const pasRotations = filteredRotations.filter(r => r.pastureId === pas.id);

                return (
                  <div key={pas.id} className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-stone-900">
                      <div className="flex items-center gap-2">
                        <span>{pas.name}</span>
                        <span className="text-[10px] text-stone-400 font-normal">({pas.acres} acres · {pas.forageType})</span>
                      </div>
                      <button
                        onClick={() => onScheduleRotation({ pastureId: pas.id })}
                        className="text-[11px] text-purple-900 hover:text-purple-950 hover:underline font-bold"
                      >
                        + Schedule Paddock
                      </button>
                    </div>

                    {/* Rotations list in this paddock */}
                    {pasRotations.length === 0 ? (
                      <div className="text-[11px] text-stone-400 italic py-1">
                        No rotations logged for this paddock in this timeframe. Pasture resting.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {pasRotations.map(rot => {
                          const group = livestockGroups.find(g => g.id === rot.groupId);
                          const badgeColor = getGroupBadgeColor(group?.color || 'purple');

                          return (
                            <div 
                              key={rot.id}
                              className={`p-2 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${badgeColor}`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-xs">{rot.groupName}</span>
                                <span className="text-[11px] opacity-80">({rot.headCount} {rot.species})</span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold uppercase ${
                                  rot.status === 'Active' ? 'bg-purple-900 text-yellow-300' : 'bg-stone-200 text-stone-800'
                                }`}>
                                  {rot.status}
                                </span>
                              </div>
                              <div className="text-xs font-mono font-medium opacity-90 flex items-center gap-2">
                                <span>{rot.startDate} → {rot.endDate}</span>
                                {rot.entryForageHeightInches && (
                                  <span className="text-[10px] opacity-75">({rot.entryForageHeightInches}" in / {rot.exitForageHeightInches}" out)</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* View Mode 3: Agenda / Mobile Schedule */}
        {viewMode === 'agenda' && (
          <div className="p-4 space-y-3">
            <div className="text-xs text-stone-500 font-medium">
              Upcoming & Active Grazing Rotations:
            </div>

            {filteredRotations.length === 0 ? (
              <div className="p-8 text-center text-stone-400 text-xs">
                No grazing rotations match the active filters.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredRotations.map(rot => {
                  const group = livestockGroups.find(g => g.id === rot.groupId);
                  const isCurrent = rot.status === 'Active';

                  return (
                    <div 
                      key={rot.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isCurrent 
                          ? 'border-purple-300 bg-purple-50/50 shadow-xs' 
                          : 'border-stone-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isCurrent ? 'bg-purple-900 text-yellow-300' : 'bg-stone-100 text-stone-700'
                          }`}>
                            {rot.status}
                          </span>
                          <span className="font-bold text-xs sm:text-sm text-stone-900">
                            {rot.groupName}
                          </span>
                          <span className="text-xs text-stone-500 font-mono">
                            ({rot.headCount} head)
                          </span>
                        </div>
                        <div className="text-xs text-stone-600 mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-purple-800 shrink-0" />
                          <span className="font-semibold text-stone-800">{rot.pastureName}</span>
                          <span className="text-stone-400">·</span>
                          <span>Dates: {rot.startDate} to {rot.endDate}</span>
                        </div>
                        {rot.notes && (
                          <div className="text-[11px] text-stone-500 mt-1 italic">
                            "{rot.notes}"
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => onScheduleRotation({ pastureId: rot.pastureId, groupId: rot.groupId })}
                          className="px-3 py-1.5 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors"
                        >
                          Plan Next Move
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Remove this rotation record for ${rot.groupName}?`)) {
                              deleteGrazingRotation(rot.id);
                            }
                          }}
                          className="px-2 py-1.5 text-xs text-stone-400 hover:text-red-600 transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Selected Calendar Day Detail Panel */}
      {viewMode === 'calendar' && (
        <div className="bg-stone-50 rounded-xl border border-stone-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-purple-800" />
              <h3 className="text-xs sm:text-sm font-bold text-stone-900">
                Paddock Assignments for {selectedCalendarDay}
                {selectedCalendarDay === todayStr && (
                  <span className="ml-2 text-[10px] bg-purple-100 text-purple-900 px-1.5 py-0.5 rounded font-bold uppercase">
                    Today
                  </span>
                )}
              </h3>
            </div>

            <button
              onClick={() => onScheduleRotation({ date: selectedCalendarDay })}
              className="text-xs font-bold text-purple-900 hover:underline flex items-center gap-1 min-h-[36px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule Move on this Day</span>
            </button>
          </div>

          {selectedDayRotations.length === 0 ? (
            <div className="p-4 bg-white rounded-lg border border-stone-200 text-center text-xs text-stone-500">
              No grazing rotations logged for {selectedCalendarDay}. 
              All livestock herds are resting or in regular winter holding pens.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {selectedDayRotations.map(rot => (
                <div key={rot.id} className="p-3 bg-white rounded-lg border border-stone-200 shadow-2xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-stone-900">{rot.groupName}</span>
                    <span className="text-[10px] font-mono text-stone-500">{rot.headCount} head</span>
                  </div>
                  <div className="text-xs text-purple-950 font-semibold flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-purple-700" />
                    <span>{rot.pastureName}</span>
                  </div>
                  <div className="text-[11px] text-stone-400">
                    Duration: {rot.startDate} to {rot.endDate}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Move Dialog Modal */}
      {isQuickMoveOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-t-2xl sm:rounded-xl w-full max-w-md p-5 shadow-2xl border border-stone-200 space-y-4 animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-purple-800" />
                <h3 className="font-bold text-sm text-stone-900">Quick Move Livestock Herd</h3>
              </div>
              <button
                onClick={() => setIsQuickMoveOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteQuickMove} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Select Herd / Livestock Group
                </label>
                <select
                  required
                  value={quickMoveGroupId}
                  onChange={(e) => setQuickMoveGroupId(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium text-stone-900 focus:outline-none"
                >
                  {livestockGroups.map(grp => (
                    <option key={grp.id} value={grp.id}>
                      {grp.name} ({grp.species} - {grp.headCount} head)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Destination Pasture / Paddock
                </label>
                <select
                  required
                  value={quickMovePastureId}
                  onChange={(e) => setQuickMovePastureId(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium text-stone-900 focus:outline-none"
                >
                  {pastures.map(pas => (
                    <option key={pas.id} value={pas.id}>
                      {pas.name} ({pas.acres} ac - {pas.forageType.split(',')[0]})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Planned Days in Pasture
                </label>
                <div className="flex items-center gap-2">
                  {[3, 5, 7, 10, 14, 21].map(days => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setQuickMoveDays(days)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${
                        quickMoveDays === days 
                          ? 'bg-purple-900 text-yellow-300' 
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsQuickMoveOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 bg-white border border-stone-200 rounded-lg hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-yellow-300 bg-purple-900 hover:bg-purple-800 rounded-lg shadow-xs flex items-center gap-1.5 border border-purple-950"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Execute Move Today</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
