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
  Calendar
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
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActionMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-stone-200">
      {/* Top Bar Contract: 3 zones, gap-8 */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-8 h-16">
          
          {/* Zone 1: Single text element wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <img 
              src="/icon.svg" 
              alt="QK Farm Logo" 
              className="w-9 h-9 rounded-xl border border-purple-900/40 shadow-xs object-cover" 
            />
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); setActiveTab('dashboard'); }} 
              className="text-lg font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0 hover:text-purple-900 transition-colors"
            >
              QK Farm Management
            </a>
          </div>

          {/* Zone 2: 4-5 single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'dashboard'
                  ? 'text-purple-950 font-bold border-b-2 border-yellow-400 -mb-px'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Overview
            </button>
            <button
              onClick={() => setActiveTab('livestock')}
              className={`flex items-center gap-2 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'livestock'
                  ? 'text-purple-950 font-bold border-b-2 border-yellow-400 -mb-px'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Beef className="w-4 h-4" />
              Livestock & Lineage
            </button>
            <button
              onClick={() => setActiveTab('grazing')}
              className={`flex items-center gap-2 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'grazing'
                  ? 'text-purple-950 font-bold border-b-2 border-yellow-400 -mb-px'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Compass className="w-4 h-4" />
              Grazing & Pastures
            </button>
            <button
              onClick={() => setActiveTab('harvest')}
              className={`flex items-center gap-2 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'harvest'
                  ? 'text-purple-950 font-bold border-b-2 border-yellow-400 -mb-px'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Wheat className="w-4 h-4" />
              Harvest Yields
            </button>
            <button
              onClick={() => setActiveTab('medical')}
              className={`flex items-center gap-2 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'medical'
                  ? 'text-purple-950 font-bold border-b-2 border-yellow-400 -mb-px'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <HeartPulse className="w-4 h-4" />
              Veterinary & Medical
            </button>
            <button
              onClick={() => setActiveTab('breeding')}
              className={`flex items-center gap-2 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'breeding'
                  ? 'text-purple-950 font-bold border-b-2 border-yellow-400 -mb-px'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <CalendarClock className="w-4 h-4" />
              Breeding & Gestation
            </button>
            <button
              onClick={() => setActiveTab('field-notes')}
              className={`flex items-center gap-2 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'field-notes'
                  ? 'text-purple-950 font-bold border-b-2 border-yellow-400 -mb-px'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <FileText className="w-4 h-4" />
              Field Notes
            </button>
          </nav>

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
