import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';
import { GoogleAccountButton } from './GoogleAccountButton';
import { 
  Tractor, 
  LayoutDashboard, 
  Beef, 
  Wheat, 
  HeartPulse, 
  CalendarClock, 
  Download, 
  Plus, 
  RotateCcw,
  Scissors,
  Mic,
  Compass,
  Store,
  FileText,
  HardDrive,
  Calendar,
  ChevronDown
} from 'lucide-react';

import { ActiveTab } from '../types/farm';
export type { ActiveTab };

interface NavigationProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenNewAnimal: () => void;
  onOpenNewHarvest: () => void;
  onOpenNewAnimalHarvest?: () => void;
  onOpenNewMedical: () => void;
  onOpenNewGrazing?: () => void;
  onOpenBackup: () => void;
  onResetDemo: () => void;
  onOpenVoice?: () => void;
  onOpenAppStore?: () => void;
  onOpenGoogleDocsReport?: () => void;
  onOpenGoogleDrive?: () => void;
  onOpenGoogleCalendar?: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  setActiveTab,
  onOpenNewAnimal,
  onOpenNewHarvest,
  onOpenNewAnimalHarvest,
  onOpenNewMedical,
  onOpenNewGrazing,
  onOpenBackup,
  onResetDemo,
  onOpenVoice,
  onOpenAppStore,
  onOpenGoogleDocsReport,
  onOpenGoogleDrive,
  onOpenGoogleCalendar
}) => {
  const [actionMenuOpen, setActionMenuOpen] = React.useState(false);
  const [navDropdownOpen, setNavDropdownOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const navDropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActionMenuOpen(false);
      }
      if (navDropdownRef.current && !navDropdownRef.current.contains(e.target as Node)) {
        setNavDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems = [
    { 
      id: 'dashboard' as ActiveTab, 
      label: 'Daily Overview', 
      icon: LayoutDashboard, 
      tag: 'Morning Briefing',
      description: 'Sick animals, birthing watch, pasture days & calendar schedule' 
    },
    { 
      id: 'livestock' as ActiveTab, 
      label: 'Livestock & Lineage', 
      icon: Beef, 
      tag: 'Registry',
      description: 'Animal registry, registration numbers, horn status & pedigrees' 
    },
    { 
      id: 'grazing' as ActiveTab, 
      label: 'Grazing & Pastures', 
      icon: Compass, 
      tag: 'Rotations',
      description: 'Paddocks, rotational grazing calendar & days in pasture' 
    },
    { 
      id: 'harvest' as ActiveTab, 
      label: 'Harvest Yields', 
      icon: Wheat, 
      tag: 'Yields & Wool',
      description: 'Field crops, tonnage, round bales & wool shearing harvests' 
    },
    { 
      id: 'medical' as ActiveTab, 
      label: 'Veterinary & Medical', 
      icon: HeartPulse, 
      tag: 'Health Ledger',
      description: 'Treatments, vaccinations, dosages & withdrawal hold periods' 
    },
    { 
      id: 'breeding' as ActiveTab, 
      label: 'Breeding & Gestation', 
      icon: CalendarClock, 
      tag: 'Gestation',
      description: 'Breeding pairings, confirmed pregnancies & due date countdowns' 
    },
    { 
      id: 'field-notes' as ActiveTab, 
      label: 'Field Notes', 
      icon: FileText, 
      tag: 'Field Intake',
      description: 'Voice transcript intake notes & quick offline field observations' 
    },
  ];

  const currentNavItem = navItems.find(item => item.id === activeTab) || navItems[0];
  const CurrentNavIcon = currentNavItem.icon;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-stone-200">
      {/* Top Bar Contract: 3 zones, gap-8 */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 sm:gap-8 h-16">
          
          {/* Zone 1: Wordmark & Navigation Dropdown */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="flex items-center gap-2.5">
              <img 
                src="/icon.svg" 
                alt="QK Farm Logo" 
                className="w-9 h-9 rounded-xl border border-purple-900/40 shadow-xs object-cover" 
              />
              <a 
                href="#" 
                onClick={(e) => { e.preventDefault(); setActiveTab('dashboard'); }} 
                className="text-base sm:text-lg font-bold tracking-tight text-stone-900 whitespace-nowrap hover:text-purple-900 transition-colors hidden sm:inline"
              >
                QK Farm Management
              </a>
            </div>

            {/* Zone 2: Navigation Dropdown Menu (Replaces horizontal list across top) */}
            <div className="relative" ref={navDropdownRef}>
              <button
                onClick={() => setNavDropdownOpen(prev => !prev)}
                className="flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 sm:py-2 rounded-xl bg-stone-100 hover:bg-stone-200/90 text-stone-900 font-bold text-xs sm:text-sm border border-stone-200/90 transition-all shadow-2xs group focus:outline-none focus:ring-2 focus:ring-purple-900/30"
                aria-expanded={navDropdownOpen}
                title="Open navigation dropdown to switch sections"
              >
                <div className="w-6 h-6 rounded-lg bg-purple-900 text-yellow-300 flex items-center justify-center shrink-0 shadow-2xs">
                  <CurrentNavIcon className="w-3.5 h-3.5" />
                </div>
                <span className="font-bold text-purple-950 whitespace-nowrap">
                  {currentNavItem.label}
                </span>
                <ChevronDown className={`w-4 h-4 text-stone-500 group-hover:text-purple-900 transition-transform duration-200 ${navDropdownOpen ? 'rotate-180 text-purple-900' : ''}`} />
              </button>

              {navDropdownOpen && (
                <div className="absolute left-0 mt-2 w-72 sm:w-80 bg-white rounded-xl shadow-xl border border-stone-200 py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="px-3.5 py-2 text-[11px] font-bold text-stone-400 uppercase tracking-wider border-b border-stone-100 flex items-center justify-between">
                    <span>Farm Navigation</span>
                    <span className="text-[10px] text-purple-900 bg-purple-50 px-1.5 py-0.5 rounded font-mono font-bold">
                      7 Sections
                    </span>
                  </div>
                  <div className="py-1">
                    {navItems.map(item => {
                      const ItemIcon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setActiveTab(item.id);
                            setNavDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3.5 py-2.5 flex items-start gap-3 transition-colors ${
                            isActive 
                              ? 'bg-purple-50/90 text-purple-950 font-bold' 
                              : 'text-stone-700 hover:bg-stone-50 hover:text-stone-900'
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isActive 
                              ? 'bg-purple-900 text-yellow-300 shadow-2xs' 
                              : 'bg-stone-100 text-stone-600'
                          }`}>
                            <ItemIcon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-stone-900">{item.label}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                isActive ? 'bg-purple-200 text-purple-950 font-bold' : 'bg-stone-100 text-stone-500'
                              }`}>
                                {item.tag}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-500 font-normal leading-snug line-clamp-1 mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Zone 3: Primary action, PWA app install, voice entry, app store, and export */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0" ref={menuRef}>
            {/* Google Login Account Button */}
            <GoogleAccountButton onOpenReportModal={onOpenGoogleDocsReport} />

            <PWAInstallButton />

            {onOpenAppStore && (
              <button
                onClick={onOpenAppStore}
                title="App Store Publishing Center (Apple & Google Play)"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-400 hover:bg-amber-300 border border-amber-500 rounded-lg transition-colors shadow-2xs"
              >
                <Store className="w-3.5 h-3.5 text-purple-950" />
                <span className="hidden lg:inline">App Store Publish</span>
              </button>
            )}

            {onOpenVoice && (
              <button
                onClick={onOpenVoice}
                title="Hey Google & Gemini Voice Command (Hands-free field operations)"
                className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-stone-800 bg-white hover:bg-stone-50 border border-stone-200 rounded-lg transition-colors shadow-2xs group"
              >
                <div className="flex items-center gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4285F4]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#EA4335]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FBBC05]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34A853]" />
                </div>
                <span className="hidden sm:inline font-medium">Hey Google</span>
                <Mic className="w-3.5 h-3.5 text-stone-500 group-hover:text-purple-800" />
              </button>
            )}

            {onOpenGoogleCalendar && (
              <button
                onClick={onOpenGoogleCalendar}
                title="Sync Farm Schedule to Google Calendar"
                className="p-2 text-stone-600 hover:text-purple-900 hover:bg-purple-50 rounded-lg transition-colors"
              >
                <Calendar className="w-4 h-4 text-purple-900" />
              </button>
            )}

            {onOpenGoogleDrive && (
              <button
                onClick={onOpenGoogleDrive}
                title="Google Drive Storage & Backups"
                className="p-2 text-stone-600 hover:text-purple-900 hover:bg-purple-50 rounded-lg transition-colors"
              >
                <HardDrive className="w-4 h-4 text-purple-900" />
              </button>
            )}

            {onOpenGoogleDocsReport && (
              <button
                onClick={onOpenGoogleDocsReport}
                title="Create & Print Reports with Google Docs"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-purple-950 bg-purple-100 hover:bg-purple-200 border border-purple-300 rounded-lg transition-colors shadow-2xs"
              >
                <FileText className="w-3.5 h-3.5 text-purple-900" />
                <span className="hidden xl:inline">Google Docs Report</span>
              </button>
            )}

            {onOpenBackup && (
              <button
                onClick={onOpenBackup}
                title="Export Data & Backup CSV"
                className="p-2 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            
            <div className="relative">
              <button
                onClick={() => setActionMenuOpen(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-bold text-yellow-300 bg-purple-900 hover:bg-purple-800 border border-purple-950 rounded-lg transition-colors shadow-xs whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-yellow-400" />
                <span>Record Entry</span>
              </button>

              {actionMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-stone-200 py-1.5 z-50 text-left">
                  <button
                    onClick={() => { setActionMenuOpen(false); onOpenNewAnimal(); }}
                    className="w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-purple-50 flex items-center gap-2"
                  >
                    <Beef className="w-3.5 h-3.5 text-purple-800" />
                    <span>Add Livestock Animal</span>
                  </button>
                  <button
                    onClick={() => { setActionMenuOpen(false); onOpenNewHarvest(); }}
                    className="w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-purple-50 flex items-center gap-2"
                  >
                    <Wheat className="w-3.5 h-3.5 text-yellow-600" />
                    <span>Log Field Crop Harvest</span>
                  </button>
                  {onOpenNewAnimalHarvest && (
                    <button
                      onClick={() => { setActionMenuOpen(false); onOpenNewAnimalHarvest(); }}
                      className="w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-purple-50 flex items-center gap-2"
                    >
                      <Scissors className="w-3.5 h-3.5 text-purple-700" />
                      <span>Log Shearing (Wool / Fiber)</span>
                    </button>
                  )}
                  {onOpenNewGrazing && (
                    <button
                      onClick={() => { setActionMenuOpen(false); onOpenNewGrazing(); }}
                      className="w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-purple-50 flex items-center gap-2"
                    >
                      <Compass className="w-3.5 h-3.5 text-purple-800" />
                      <span>Schedule Pasture Move</span>
                    </button>
                  )}
                  <button
                    onClick={() => { setActionMenuOpen(false); onOpenNewMedical(); }}
                    className="w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-purple-50 flex items-center gap-2"
                  >
                    <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
                    <span>Add Medical Record</span>
                  </button>
                  <div className="border-t border-stone-100 my-1" />
                  <button
                    onClick={() => { setActionMenuOpen(false); onResetDemo(); }}
                    className="w-full text-left px-4 py-2 text-xs text-stone-500 hover:bg-stone-50 flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset to Farm Demo Data</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Nav strip */}
        <div className="md:hidden flex items-center gap-2 py-2 overflow-x-auto no-scrollbar border-t border-stone-100 text-xs">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap ${
              activeTab === 'dashboard' ? 'bg-purple-900 text-yellow-300' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('livestock')}
            className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap ${
              activeTab === 'livestock' ? 'bg-purple-900 text-yellow-300' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Livestock & Progeny
          </button>
          <button
            onClick={() => setActiveTab('grazing')}
            className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap ${
              activeTab === 'grazing' ? 'bg-purple-900 text-yellow-300' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Grazing Rotation
          </button>
          <button
            onClick={() => setActiveTab('harvest')}
            className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap ${
              activeTab === 'harvest' ? 'bg-purple-900 text-yellow-300' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Harvest Yields
          </button>
          <button
            onClick={() => setActiveTab('medical')}
            className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap ${
              activeTab === 'medical' ? 'bg-purple-900 text-yellow-300' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Medical
          </button>
          <button
            onClick={() => setActiveTab('breeding')}
            className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap ${
              activeTab === 'breeding' ? 'bg-purple-900 text-yellow-300' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Breeding
          </button>
          <button
            onClick={() => setActiveTab('field-notes')}
            className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap ${
              activeTab === 'field-notes' ? 'bg-purple-900 text-yellow-300' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Field Notes
          </button>
        </div>
      </div>
    </header>
  );
};
