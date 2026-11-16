import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { DailyOverview } from './DailyOverview';
import { 
  Beef, 
  Wheat, 
  AlertTriangle, 
  GitFork, 
  Calendar, 
  ArrowRight, 
  PlusCircle, 
  DollarSign, 
  Activity, 
  CheckCircle2, 
  ShieldAlert,
  Sparkles,
  Scissors,
  Compass,
  FileText,
  BarChart3,
  CalendarClock,
  ChevronDown,
  Check,
  Trash2,
  Layers,
  Monitor
} from 'lucide-react';
import { Animal } from '../types/farm';

interface DashboardViewProps {
  onSelectAnimal: (animal: Animal) => void;
  onNavigateTab: (tab: 'livestock' | 'harvest' | 'medical' | 'breeding' | 'grazing' | 'field-notes') => void;
  onOpenNewAnimal: () => void;
  onOpenNewHarvest: () => void;
  onOpenNewAnimalHarvest?: () => void;
  onOpenNewMedical: () => void;
  onOpenNewGrazing?: () => void;
  onRegisterProgeny?: (damAnimal: Animal) => void;
  onAddMedicalForAnimal?: (animal: Animal) => void;
  onOpenClearData?: () => void;
  onOpenHerdMigration?: () => void;
  onOpenPCDownload?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onSelectAnimal,
  onNavigateTab,
  onOpenNewAnimal,
  onOpenNewHarvest,
  onOpenNewAnimalHarvest,
  onOpenNewMedical,
  onOpenNewGrazing,
  onRegisterProgeny,
  onAddMedicalForAnimal,
  onOpenClearData,
  onOpenHerdMigration,
  onOpenPCDownload
}) => {
  const [dashboardMode, setDashboardMode] = useState<'briefing' | 'analytics' | 'both'>('briefing');
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);
  const modeDropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modeDropdownRef.current && !modeDropdownRef.current.contains(e.target as Node)) {
        setModeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { 
    animals, 
    harvestYields, 
    breedingRecords, 
    pastures,
    grazingRotations,
    getActiveWithdrawals, 
    getUpcomingMedicalTasks, 
    getProgenyForAnimal,
    summary 
  } = useFarm();

  const activeWithdrawals = getActiveWithdrawals();
  const upcomingTasks = getUpcomingMedicalTasks();
  const pendingBirths = breedingRecords.filter(b => b.confirmedPregnant && b.outcome === 'Pending');

  // Recent animals with progeny counts
  const recentAnimals = animals.slice(0, 5);

  return (
    <div className="space-y-6">
      
      {/* Editorial Welcome Header with View Mode Switcher */}
      <div className="border-b border-stone-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2.5">
            <span>Farm Operations & Daily Overview</span>
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Real-time daily herd briefing, sick animal watch, gestation birthing countdowns, pasture days, and harvest yield analytics.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto flex-wrap">
          {onOpenHerdMigration && (
            <button
              onClick={onOpenHerdMigration}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm transition-all shadow-sm active:scale-95 border border-emerald-700"
              title="Migrate your herd or flock in bulk via CSV spreadsheet or tag generator"
            >
              <Layers className="w-4 h-4 text-emerald-100" />
              <span>Migrate Herd or Flock in Mass</span>
            </button>
          )}

          {/* View Mode Dropdown Menu (Replaces horizontal buttons across top) */}
          <div className="relative shrink-0" ref={modeDropdownRef}>
          <button
            onClick={() => setModeDropdownOpen(prev => !prev)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-900 text-yellow-300 hover:bg-purple-800 font-bold text-xs sm:text-sm border border-purple-950 transition-all shadow-2xs group"
            aria-expanded={modeDropdownOpen}
            title="Switch Dashboard View Mode"
          >
            {dashboardMode === 'briefing' && <CalendarClock className="w-4 h-4 text-yellow-300" />}
            {dashboardMode === 'analytics' && <BarChart3 className="w-4 h-4 text-yellow-300" />}
            {dashboardMode === 'both' && <FileText className="w-4 h-4 text-yellow-300" />}
            <span>
              {dashboardMode === 'briefing' ? 'Daily Briefing' :
               dashboardMode === 'analytics' ? 'Herd & Yield Analytics' :
               'Combined Overview'}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-yellow-300/80 transition-transform duration-200 ${modeDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {modeDropdownOpen && (
            <div className="absolute right-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-stone-200 py-2 z-50 text-xs animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="px-4 py-2 text-[11px] font-bold text-stone-400 uppercase tracking-wider border-b border-stone-100 flex items-center justify-between">
                <span>Dashboard View</span>
                <span className="text-[10px] text-purple-900 font-mono">Mode</span>
              </div>
              <div className="py-1">
                <button
                  onClick={() => { setDashboardMode('briefing'); setModeDropdownOpen(false); }}
                  className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                    dashboardMode === 'briefing' ? 'bg-purple-50 text-purple-950 font-bold' : 'text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-purple-900" />
                    <span>Daily Briefing</span>
                  </div>
                  {dashboardMode === 'briefing' && <Check className="w-3.5 h-3.5 text-purple-900" />}
                </button>
                <button
                  onClick={() => { setDashboardMode('analytics'); setModeDropdownOpen(false); }}
                  className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                    dashboardMode === 'analytics' ? 'bg-purple-50 text-purple-950 font-bold' : 'text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-purple-900" />
                    <span>Herd & Yield Analytics</span>
                  </div>
                  {dashboardMode === 'analytics' && <Check className="w-3.5 h-3.5 text-purple-900" />}
                </button>
                <button
                  onClick={() => { setDashboardMode('both'); setModeDropdownOpen(false); }}
                  className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                    dashboardMode === 'both' ? 'bg-purple-50 text-purple-950 font-bold' : 'text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-purple-900" />
                    <span>Combined Overview</span>
                  </div>
                  {dashboardMode === 'both' && <Check className="w-3.5 h-3.5 text-purple-900" />}
                </button>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Tester & Farm Setup Mode Banner */}
      {onOpenClearData && (
        <div className="bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
              <Sparkles className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-extrabold text-white">Tester & Farm Setup Mode</span>
                <span className="text-[10px] bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded-full font-mono border border-emerald-500/30 font-bold">
                  Demo Data Active
                </span>
              </div>
              <p className="text-xs text-stone-300 mt-1 max-w-2xl leading-relaxed">
                Currently running sample demo livestock & crop data for demonstration. Ready to test with your own real farm records? Clear demo data to start fresh anytime.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto flex-wrap">
            {onOpenPCDownload && (
              <button
                onClick={onOpenPCDownload}
                className="px-3.5 py-2 bg-cyan-300 hover:bg-cyan-200 active:bg-cyan-400 text-cyan-950 font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 hover:scale-[1.02]"
                title="Download and switch to PC, Mac, or Chromebook for Office Desktop"
              >
                <Monitor className="w-4 h-4 text-cyan-950" />
                <span>PC & Desktop App</span>
              </button>
            )}
            {onOpenHerdMigration && (
              <button
                onClick={onOpenHerdMigration}
                className="px-3.5 py-2 bg-emerald-400 hover:bg-emerald-300 active:bg-emerald-500 text-emerald-950 font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 hover:scale-[1.02]"
                title="Migrate your herd or flock in mass from CSV, Excel, or sequential tags"
              >
                <Layers className="w-4 h-4 text-emerald-950" />
                <span>Migrate Herd / Flock in Mass</span>
              </button>
            )}
            <button
              onClick={onOpenClearData}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 hover:scale-[1.02]"
              title="Clear all demo records and start fresh"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Demo Data (Start Fresh)</span>
            </button>
          </div>
        </div>
      )}

      {/* RENDER DAILY OVERVIEW BRIEFING */}
      {(dashboardMode === 'briefing' || dashboardMode === 'both') && (
        <DailyOverview
          onSelectAnimal={onSelectAnimal}
          onNavigateTab={onNavigateTab}
          onRegisterProgeny={onRegisterProgeny}
          onAddMedicalForAnimal={onAddMedicalForAnimal}
          onOpenNewMedical={onOpenNewMedical}
          onOpenNewGrazing={onOpenNewGrazing}
        />
      )}

      {/* RENDER ANALYTICS & PRODUCTION SECTIONS */}
      {(dashboardMode === 'analytics' || dashboardMode === 'both') && (
        <div className="space-y-8 pt-2">
          {/* Section Divider if combined */}
          {dashboardMode === 'both' && (
            <div className="border-t border-stone-200 pt-6">
              <h3 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-purple-900" />
                <span>Production Metrics, Livestock Herd Roster & Field Yields</span>
              </h3>
            </div>
          )}

      {/* Critical Food Safety / Withdrawal Alert Banner if any animals under active withdrawal */}
      {activeWithdrawals.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-300 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-amber-900">
                Active Medical Withdrawal Hold ({activeWithdrawals.length} record{activeWithdrawals.length > 1 ? 's' : ''})
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Animals undergoing medication hold periods must not be sent for meat or milk harvesting until the withdrawal date has cleared.
              </p>
              <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                {activeWithdrawals.map(record => (
                  <div key={record.id} className="bg-white/80 p-2 rounded border border-amber-200 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-stone-900">{record.animalTag}</span>
                      <span className="text-stone-600"> — {record.title}</span>
                    </div>
                    <span className="font-mono text-amber-800 font-medium">Hold until {record.withdrawalEndDate}</span>
                  </div>
                ))}
              </div>
            </div>
            <button
              onClick={() => onNavigateTab('medical')}
              className="text-xs font-semibold text-amber-900 underline hover:text-amber-950 shrink-0"
            >
              Review Ledger
            </button>
          </div>
        </div>
      )}

      {/* Executive Key Metric Cards (Single-Elevation Depth, Hairline Borders) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Metric 1: Total Livestock */}
        <div className="bg-white border border-stone-200 rounded-lg p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">Total Livestock</span>
            <Beef className="w-4 h-4 text-purple-800" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
              {summary.totalAnimals}
            </span>
            <span className="text-xs text-stone-500">head registered</span>
          </div>
          <div className="mt-3 text-xs text-stone-500 flex items-center gap-1.5 flex-wrap">
            <span>{summary.speciesBreakdown.Cattle || 0} Cattle</span>
            <span aria-hidden="true">·</span>
            <span>{summary.speciesBreakdown.Sheep || 0} Sheep</span>
            <span aria-hidden="true">·</span>
            <span>{summary.speciesBreakdown.Swine || 0} Swine</span>
          </div>
        </div>

        {/* Metric 2: Progeny & Lineage */}
        <div className="bg-white border border-stone-200 rounded-lg p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">Genetic Progeny</span>
            <GitFork className="w-4 h-4 text-stone-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
              {summary.activeProgenyCount}
            </span>
            <span className="text-xs text-stone-500">offspring linked</span>
          </div>
          <div className="mt-3 text-xs text-stone-500">
            Sire & Dam pedigree trees verified across generations
          </div>
        </div>

        {/* Metric 3: Harvest Yield Production */}
        <div className="bg-white border border-stone-200 rounded-lg p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">Harvest Production</span>
            <Wheat className="w-4 h-4 text-yellow-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
              {harvestYields.length}
            </span>
            <span className="text-xs text-stone-500">field cuts</span>
            <span className="text-stone-300">·</span>
            <span className="text-lg font-bold font-mono tabular-nums text-yellow-700">
              {summary.totalWoolWeightLbs.toFixed(1)}
            </span>
            <span className="text-xs text-stone-500">lbs wool</span>
          </div>
          <div className="mt-3 text-xs text-stone-500 flex items-center gap-1.5">
            <span className="font-mono tabular-nums">{summary.totalHarvestAcres}</span>
            <span>field acres</span>
            <span aria-hidden="true">·</span>
            <span>${summary.totalWoolValue.toFixed(0)} fiber value</span>
          </div>
        </div>

        {/* Metric 4: Estimated Harvest Value */}
        <div className="bg-white border border-stone-200 rounded-lg p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">Estimated Harvest Value</span>
            <DollarSign className="w-4 h-4 text-purple-900" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
              ${summary.totalHarvestValue.toLocaleString()}
            </span>
            <span className="text-xs text-stone-500">market valuation</span>
          </div>
          <div className="mt-3 text-xs text-stone-500">
            Calculated across grain, forage & oilseed inventory
          </div>
        </div>
      </div>

      {/* Two-Column Working Grid: Left (Livestock Roster & Progeny) / Right (Harvest Yields & Gestation) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Livestock Herd & Progeny (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          
          <div className="bg-white border border-stone-200 rounded-lg overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-stone-900">
                  Livestock Herd Roster
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Recent animals with tag ID, breed, progeny counts, and status.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onOpenNewAnimal}
                  className="px-3 py-1.5 text-xs font-semibold text-purple-950 bg-purple-100 hover:bg-purple-200 rounded-md transition-colors border border-purple-200"
                >
                  + Add Animal
                </button>
                <button
                  onClick={() => onNavigateTab('livestock')}
                  className="px-3 py-1.5 text-xs font-medium text-stone-700 hover:text-stone-900 transition-colors flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* High Density Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-stone-50 text-stone-600 border-b border-stone-200">
                    <th className="py-2.5 px-4 font-semibold">Tag Number</th>
                    <th className="py-2.5 px-4 font-semibold">Name & Breed</th>
                    <th className="py-2.5 px-4 font-semibold">Sex</th>
                    <th className="py-2.5 px-4 font-semibold">Progeny</th>
                    <th className="py-2.5 px-4 font-semibold">Pasture</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Weight (lbs)</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {recentAnimals.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-stone-500">
                        <div className="max-w-sm mx-auto space-y-2">
                          <p className="font-bold text-stone-800 text-sm">Clean Slate / No Animals Logged</p>
                          <p className="text-xs text-stone-500">Your farm database is fresh and ready. Record your real livestock, tag IDs, and pedigrees to get started.</p>
                          <button
                            onClick={onOpenNewAnimal}
                            className="mt-2 px-3.5 py-1.5 text-xs font-bold text-stone-950 bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-lg inline-flex items-center gap-1.5 shadow-xs hover:from-emerald-300 hover:to-cyan-300 transition-colors"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                            <span>Add First Livestock Animal</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    recentAnimals.map(animal => {
                      const progenyList = getProgenyForAnimal(animal.tagNumber);
                      return (
                        <tr 
                          key={animal.id} 
                          className="hover:bg-purple-50/40 transition-colors cursor-pointer"
                          onClick={() => onSelectAnimal(animal)}
                        >
                          <td className="py-3 px-4 font-mono font-medium text-stone-900 whitespace-nowrap">
                            {animal.tagNumber}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-stone-900">{animal.name}</div>
                            <div className="text-stone-500 text-[11px]">{animal.breed}</div>
                          </td>
                          <td className="py-3 px-4 text-stone-600 whitespace-nowrap">
                            {animal.sex}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {progenyList.length > 0 ? (
                              <span className="text-stone-700 font-mono">
                                {progenyList.length} offspring
                              </span>
                            ) : (
                              <span className="text-stone-400">None</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-stone-600 truncate max-w-[140px]">
                            {animal.pasture || 'Unassigned'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                            {animal.currentWeightLbs ? animal.currentWeightLbs.toLocaleString() : '—'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="text-purple-900 font-bold hover:underline text-xs">
                              Details
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Harvest Yields Snapshot */}
          <div className="bg-white border border-stone-200 rounded-lg p-5">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  Harvest Yield Performance by Crop
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Aggregated production totals and average market revenue.
                </p>
              </div>
              <button
                onClick={() => onNavigateTab('harvest')}
                className="text-xs font-semibold text-purple-900 hover:text-purple-950 flex items-center gap-1"
              >
                <span>Full Ledger</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              {Object.entries(summary.cropYieldBreakdown).map(([crop, data]) => (
                <div key={crop} className="border border-stone-100 bg-stone-50/50 rounded-lg p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-stone-900">{crop}</span>
                    <span className="text-xs text-stone-500">{data.unit}</span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-lg font-bold font-mono tabular-nums text-stone-900">
                      {data.totalYield.toLocaleString()} {data.unit}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-purple-900 font-bold">
                      ${data.totalValue.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Gestation Alerts, Quick Entry, Tasks (1 Col) */}
        <div className="space-y-6">
          
          {/* Quick Action Shortcuts */}
          <div className="bg-white border border-stone-200 rounded-lg p-4">
            <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">
              Quick Farm Actions
            </h3>
            <div className="space-y-2">
              <button
                onClick={onOpenNewAnimal}
                className="w-full text-left p-2.5 rounded-lg border border-stone-200 hover:border-purple-800 hover:bg-purple-50/40 transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-2.5">
                  <Beef className="w-4 h-4 text-purple-800" />
                  <div>
                    <div className="text-xs font-semibold text-stone-900">Register Animal</div>
                    <div className="text-[11px] text-stone-500">Record tag, breed, and parents</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-purple-800 transition-colors" />
              </button>

              <button
                onClick={onOpenNewHarvest}
                className="w-full text-left p-2.5 rounded-lg border border-stone-200 hover:border-yellow-600 hover:bg-yellow-50/40 transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-2.5">
                  <Wheat className="w-4 h-4 text-yellow-600" />
                  <div>
                    <div className="text-xs font-semibold text-stone-900">Log Crop Harvest</div>
                    <div className="text-[11px] text-stone-500">Record field, bushels/tons, and moisture</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-yellow-600 transition-colors" />
              </button>

              {onOpenNewAnimalHarvest && (
                <button
                  onClick={onOpenNewAnimalHarvest}
                  className="w-full text-left p-2.5 rounded-lg border border-stone-200 hover:border-purple-800 hover:bg-purple-50/40 transition-colors flex items-center justify-between group"
                >
                  <div className="flex items-center gap-2.5">
                    <Scissors className="w-4 h-4 text-purple-800" />
                    <div>
                      <div className="text-xs font-semibold text-stone-900">Log Wool Shearing</div>
                      <div className="text-[11px] text-stone-500">Record fleece weight, quality & color</div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-purple-800 transition-colors" />
                </button>
              )}

              <button
                onClick={onOpenNewMedical}
                className="w-full text-left p-2.5 rounded-lg border border-stone-200 hover:border-rose-700 hover:bg-rose-50/40 transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-rose-600" />
                  <div>
                    <div className="text-xs font-semibold text-stone-900">Veterinary Treatment</div>
                    <div className="text-[11px] text-stone-500">Vaccine, antibiotic, or withdrawal log</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-rose-700 transition-colors" />
              </button>

              <button
                onClick={() => onNavigateTab('grazing')}
                className="w-full text-left p-2.5 rounded-lg border border-stone-200 hover:border-purple-800 hover:bg-purple-50/40 transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-2.5">
                  <Compass className="w-4 h-4 text-purple-800" />
                  <div>
                    <div className="text-xs font-semibold text-stone-900">Grazing Rotation & Pastures</div>
                    <div className="text-[11px] text-stone-500">Calendar paddock assignments & rest cycles</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-purple-800 transition-colors" />
              </button>

              {onOpenClearData && (
                <button
                  onClick={onOpenClearData}
                  className="w-full text-left p-2.5 rounded-lg border border-rose-200 bg-rose-50/40 hover:bg-rose-100/60 hover:border-rose-300 transition-colors flex items-center justify-between group"
                >
                  <div className="flex items-center gap-2.5">
                    <Trash2 className="w-4 h-4 text-rose-600" />
                    <div>
                      <div className="text-xs font-semibold text-rose-950">Clear Demo Data</div>
                      <div className="text-[11px] text-rose-700">Start fresh for testers with your own data</div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-rose-400 group-hover:text-rose-600 transition-colors" />
                </button>
              )}
            </div>
          </div>

          {/* Current Grazing & Pasture Occupancy Widget */}
          <div className="bg-white border border-stone-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-purple-800" />
                <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                  Active Pasture Grazing
                </h3>
              </div>
              <button
                onClick={() => onNavigateTab('grazing')}
                className="text-xs text-purple-900 font-bold hover:underline"
              >
                Calendar View →
              </button>
            </div>

            <div className="space-y-2">
              {grazingRotations.filter(r => r.status === 'Active').slice(0, 3).map(rot => (
                <div key={rot.id} className="p-2.5 bg-purple-50/60 rounded-lg border border-purple-200 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold text-stone-900">
                    <span className="truncate">{rot.groupName}</span>
                    <span className="font-mono text-[10px] text-purple-900 bg-purple-100 px-1.5 py-0.5 rounded font-bold">
                      {rot.headCount} head
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-stone-600">
                    <span className="font-semibold text-purple-950">📍 {rot.pastureName}</span>
                    <span className="font-mono text-stone-500">until {rot.endDate}</span>
                  </div>
                </div>
              ))}

              <div className="pt-2 text-center">
                <button
                  onClick={() => onNavigateTab('grazing')}
                  className="w-full py-1.5 px-3 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-md text-xs font-semibold text-stone-700 hover:text-purple-900 transition-colors"
                >
                  Manage All {pastures.length} Paddocks & Rotations
                </button>
              </div>
            </div>
          </div>

          {/* Pending Gestations / Birthing Watch */}
          <div className="bg-white border border-stone-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                Gestation & Due Dates
              </h3>
              <button
                onClick={() => onNavigateTab('breeding')}
                className="text-xs text-purple-900 font-bold hover:underline"
              >
                View ({pendingBirths.length})
              </button>
            </div>
            
            {pendingBirths.length > 0 ? (
              <div className="space-y-2.5">
                {pendingBirths.map(brd => (
                  <div key={brd.id} className="p-2.5 bg-stone-50 rounded border border-stone-100 text-xs">
                    <div className="flex items-center justify-between font-medium text-stone-900">
                      <span>Dam: {brd.damTag} ({brd.damName})</span>
                      <span className="font-mono text-purple-900 font-semibold">{brd.species}</span>
                    </div>
                    <div className="text-stone-500 text-[11px] mt-1 flex items-center justify-between">
                      <span>Sire: {brd.sireTag}</span>
                      <span className="font-mono">Due: {brd.expectedDueDate}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-stone-500 py-3 text-center">
                No active gestations logged.
              </div>
            )}
          </div>

          {/* Upcoming Booster Vaccinations */}
          <div className="bg-white border border-stone-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                Scheduled Immunizations
              </h3>
              <button
                onClick={() => onNavigateTab('medical')}
                className="text-xs text-purple-900 font-bold hover:underline"
              >
                View
              </button>
            </div>
            {upcomingTasks.length > 0 ? (
              <div className="space-y-2">
                {upcomingTasks.slice(0, 3).map(task => (
                  <div key={task.id} className="p-2.5 border border-stone-100 rounded bg-stone-50/50 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-900">{task.animalTag}</span>
                      <span className="font-mono text-stone-600">{task.nextDueDate}</span>
                    </div>
                    <div className="text-stone-500 text-[11px] mt-0.5 truncate">{task.title}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-500">No pending vaccination dates scheduled.</p>
            )}
          </div>

        </div>

      </div>
        </div>
      )}

    </div>
  );
};
