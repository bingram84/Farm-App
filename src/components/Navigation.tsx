import React, { useState } from 'react';
import { GoogleAccountButton } from './GoogleAccountButton';
import { CenteredOverlay } from './CenteredOverlay';
import { OfflineIndicator } from './OfflineIndicator';
import { useFarm } from '../context/FarmContext';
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
  Compass,
  FileText,
  HardDrive,
  Calendar,
  ChevronDown,
  Smartphone,
  Edit2,
  X,
  Check,
  Crown,
  Menu,
  Trash2,
  Sparkles,
  Layers,
  Monitor
} from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';

import { ActiveTab } from '../types/farm';
import { FarmBadgeIcon } from './FarmBadgeIcon';
import { FarmIconData } from '../context/FarmContext';
import { reportError } from '../utils/errorReporting';
export type { ActiveTab };

const MAX_FARM_ICON_DATA_URL_LENGTH = 600 * 1024;

const compressFarmIcon = async (file: File): Promise<string> => {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file to use as the farm icon.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('The image is too large to process. Choose an image under 12 MB.');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('The selected image could not be opened.'));
      image.src = imageUrl;
    });

    for (const size of [512, 384, 256]) {
      const scale = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable in this browser.');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.85, 0.7, 0.55]) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/webp', quality);
        });
        if (!blob) continue;

        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('The selected image could not be processed.'));
          reader.onerror = () => reject(new Error('The selected image could not be processed.'));
          reader.readAsDataURL(blob);
        });
        if (dataUrl.length <= MAX_FARM_ICON_DATA_URL_LENGTH) return dataUrl;
      }
    }

    throw new Error('This image could not be compressed enough to sync. Choose a smaller image.');
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
};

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
  onOpenClearData?: () => void;
  onOpenHerdMigration?: () => void;
  onOpenPCDownload?: () => void;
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
  onOpenClearData,
  onOpenHerdMigration,
  onOpenPCDownload,
  onOpenGoogleDocsReport,
  onOpenGoogleDrive,
  onOpenGoogleCalendar
}) => {
  const { farmName, setFarmName, farmIcon, setFarmIcon } = useFarm();
  const { openSubscriptionModal, subscription, trialDaysLeft } = useSubscription();
  const [actionMenuOpen, setActionMenuOpen] = React.useState(false);
  const [navDropdownOpen, setNavDropdownOpen] = React.useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [tempFarmName, setTempFarmName] = useState(farmName);
  const [tempFarmIcon, setTempFarmIcon] = useState<FarmIconData>(farmIcon);
  const [iconUploadError, setIconUploadError] = useState<string | null>(null);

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

  const handleSaveFarmName = (e: React.FormEvent) => {
    e.preventDefault();
    if (tempFarmIcon.type === 'image' && tempFarmIcon.value && !/^data:image\/[a-z0-9.+-]+;base64,/i.test(tempFarmIcon.value)) {
      try {
        if (new URL(tempFarmIcon.value).protocol !== 'https:') {
          throw new Error('Use an HTTPS image URL or upload an image file.');
        }
      } catch {
        setIconUploadError('Enter a valid HTTPS image URL or upload an image file.');
        return;
      }
    }
    if (tempFarmName.trim()) {
      setFarmName(tempFarmName.trim());
      setFarmIcon(tempFarmIcon);
      setIsRenameModalOpen(false);
    }
  };

  const navItems = [
    { 
      id: 'dashboard' as ActiveTab, 
      label: 'Daily Overview', 
      icon: LayoutDashboard, 
      tag: 'Briefing',
      description: 'Sick animals, birthing watch, pasture days & calendar schedule' 
    },
    { 
      id: 'calendar' as ActiveTab, 
      label: 'Calendar & Schedule', 
      icon: Calendar, 
      tag: 'Schedule',
      description: 'Week & month view of rotations, birthing watch, vaccinations & harvests' 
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
      tag: 'Health',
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
      tag: 'Intake',
      description: 'Voice transcript intake notes & quick offline field observations' 
    },
  ];

  const currentNavItem = navItems.find(item => item.id === activeTab) || navItems[0];
  const CurrentNavIcon = currentNavItem.icon;

  return (
    <header className="sticky top-0 z-40 bg-[#090b0e]/95 backdrop-blur-md border-b border-stone-800 w-full overflow-visible shadow-md">
      
      {/* Mobile Top Safe-Area Border (Buffers against mobile notification pull-down & status bar) */}
      <div className="w-full bg-[#060709] border-b border-stone-800/90 pt-[max(env(safe-area-inset-top,0px),10px)] pb-1 px-3 sm:px-6 flex items-center justify-between text-[10px] text-stone-500 select-none">
        <div className="flex items-center gap-1.5 font-mono text-[10px] text-stone-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="tracking-wider uppercase font-semibold text-emerald-400/90">QK Farm Management</span>
        </div>

        {/* Visual Pull-Down Gesture Clearance Indicator */}
        <div className="flex items-center gap-2">
          <div className="w-12 h-1 bg-stone-700/60 rounded-full" title="Pull-down shade clearance zone"></div>
        </div>

        <div className="text-[10px] font-mono text-stone-500 flex items-center gap-2">
          <span className="hidden sm:inline text-stone-500">Field Console</span>
          <span className="text-emerald-500/80 font-bold">ONLINE</span>
        </div>
      </div>

      {/* Row 1: Brand Header Bar (Farm Name + Action Tools) */}
      <div className="w-full max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-1.5 sm:gap-4 h-14 sm:h-16 w-full">
          
          {/* Left: Brand Logo & Customizable Farm Name (Priority position - never hidden or squished) */}
          <div className="flex items-center gap-1.5 sm:gap-3 flex-1 min-w-0">
            <button 
              onClick={() => {
                setTempFarmName(farmName);
                setTempFarmIcon(farmIcon);
                setIconUploadError(null);
                setIsRenameModalOpen(true);
              }}
              className="flex items-center gap-2 max-w-full group focus:outline-none p-1 rounded-xl hover:bg-stone-850 transition-colors text-left"
              title="Click to edit farm name"
            >
              <FarmBadgeIcon size="md" />
              <div className="text-left leading-none min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-base sm:text-xl font-extrabold tracking-tight text-white group-hover:text-emerald-300 transition-colors truncate">
                    {farmName}
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-stone-900 text-emerald-400 rounded-md border border-emerald-500/30 group-hover:bg-emerald-500 group-hover:text-stone-950 transition-colors flex items-center gap-0.5 shadow-2xs shrink-0">
                    <Edit2 className="w-2.5 h-2.5" />
                    <span className="hidden sm:inline">Edit Name</span>
                  </span>
                </div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider hidden sm:block mt-0.5 truncate font-mono">
                  QK Farm Management Platform
                </span>
              </div>
            </button>
          </div>

          {/* Right: Actions & Tools (Row 1 top right: Subscription & Record Entry) */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0" ref={menuRef}>
            {/* Google Play Subscription Button */}
            <button
              onClick={openSubscriptionModal}
              title="Manage Google Play Farm Subscription ($9.99, $14.99, $19.99/mo)"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-black text-stone-950 bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 border border-emerald-400 rounded-lg transition-all shadow-sm active:scale-95 shrink-0 whitespace-nowrap"
            >
              <Crown className="w-3.5 h-3.5 text-stone-950 fill-stone-950 shrink-0" />
              <span className="hidden sm:inline">
                {subscription.status === 'active' 
                  ? (subscription.plan === 'pro_unlimited' || subscription.plan === 'pro_unlimited_yearly' ? 'Pro Plan ($19.99)' : subscription.plan === 'basic_qr' ? 'Basic+QR ($14.99)' : 'Basic ($9.99)')
                  : 'Plans from $9.99'}
              </span>
              <span className="sm:hidden font-mono">
                {subscription.status === 'active'
                  ? (subscription.plan === 'pro_unlimited' || subscription.plan === 'pro_unlimited_yearly' ? '$19.99' : subscription.plan === 'basic_qr' ? '$14.99' : '$9.99')
                  : '$9.99'}
              </span>
            </button>
            
            {/* Primary Action Button */}
            <div className="relative">
              <button
                onClick={() => setActionMenuOpen(prev => !prev)}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-black text-stone-950 bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 border border-emerald-400 rounded-lg transition-colors shadow-sm whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-stone-950 stroke-[3]" />
                <span className="hidden sm:inline">Record Entry</span>
                <span className="sm:hidden">Entry</span>
              </button>

              <CenteredOverlay
                isOpen={actionMenuOpen}
                onClose={() => setActionMenuOpen(false)}
                ariaLabel="Record entry menu"
                panelClassName="max-w-sm bg-[#0d0f12] border border-stone-800 py-2 text-left text-white animate-in fade-in zoom-in-95 duration-150"
              >
                {actionMenuOpen && (
                  <>
                  <button
                    onClick={() => { setActionMenuOpen(false); onOpenNewAnimal(); }}
                    className="w-full text-left px-4 py-2 text-xs text-stone-200 hover:bg-stone-850 hover:text-emerald-300 flex items-center gap-2.5 transition-colors"
                  >
                    <Beef className="w-4 h-4 text-emerald-400" />
                    <span>Add Single Animal</span>
                  </button>
                  {onOpenHerdMigration && (
                    <button
                      onClick={() => { setActionMenuOpen(false); onOpenHerdMigration(); }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-950/40 hover:text-emerald-200 flex items-center gap-2.5 transition-colors border-l-2 border-emerald-400"
                    >
                      <Layers className="w-4 h-4 text-emerald-400" />
                      <span>Migrate Herd or Flock in Mass</span>
                    </button>
                  )}
                  <button
                    onClick={() => { setActionMenuOpen(false); onOpenNewHarvest(); }}
                    className="w-full text-left px-4 py-2 text-xs text-stone-200 hover:bg-stone-850 hover:text-emerald-300 flex items-center gap-2.5 transition-colors"
                  >
                    <Wheat className="w-4 h-4 text-amber-400" />
                    <span>Log Field Crop Harvest</span>
                  </button>
                  {onOpenNewAnimalHarvest && (
                    <button
                      onClick={() => { setActionMenuOpen(false); onOpenNewAnimalHarvest(); }}
                      className="w-full text-left px-4 py-2 text-xs text-stone-200 hover:bg-stone-850 hover:text-emerald-300 flex items-center gap-2.5 transition-colors"
                    >
                      <Scissors className="w-4 h-4 text-cyan-400" />
                      <span>Log Shearing (Wool / Fiber)</span>
                    </button>
                  )}
                  {onOpenNewGrazing && (
                    <button
                      onClick={() => { setActionMenuOpen(false); onOpenNewGrazing(); }}
                      className="w-full text-left px-4 py-2 text-xs text-stone-200 hover:bg-stone-850 hover:text-emerald-300 flex items-center gap-2.5 transition-colors"
                    >
                      <Compass className="w-4 h-4 text-emerald-400" />
                      <span>Schedule Pasture Move</span>
                    </button>
                  )}
                  <button
                    onClick={() => { setActionMenuOpen(false); onOpenNewMedical(); }}
                    className="w-full text-left px-4 py-2 text-xs text-stone-200 hover:bg-stone-850 hover:text-rose-300 flex items-center gap-2.5 transition-colors"
                  >
                    <HeartPulse className="w-4 h-4 text-rose-500" />
                    <span>Add Medical Record</span>
                  </button>
                  
                  {onOpenPCDownload && (
                    <button
                      onClick={() => { setActionMenuOpen(false); onOpenPCDownload(); }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-950/40 hover:text-cyan-200 flex items-center gap-2.5 transition-colors border-l-2 border-cyan-400"
                    >
                      <Monitor className="w-4 h-4 text-cyan-400" />
                      <span>Download onto PC / Desktop</span>
                    </button>
                  )}
                  
                  <div className="border-t border-stone-800 my-1" />

                  {onOpenBackup && (
                    <button
                      onClick={() => { setActionMenuOpen(false); onOpenBackup(); }}
                      className="w-full text-left px-4 py-2 text-xs text-stone-300 hover:bg-stone-850 flex items-center gap-2.5 sm:hidden"
                    >
                      <Download className="w-4 h-4 text-stone-400" />
                      <span>Export Data (Backup CSV)</span>
                    </button>
                  )}

                  {onOpenClearData && (
                    <button
                      onClick={() => { setActionMenuOpen(false); onOpenClearData(); }}
                      className="w-full text-left px-4 py-2 text-xs text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 flex items-center gap-2.5 transition-colors font-medium"
                    >
                      <Trash2 className="w-4 h-4 text-rose-500" />
                      <span>Clear Data (Start Fresh)</span>
                    </button>
                  )}

                  <button
                    onClick={() => { setActionMenuOpen(false); onResetDemo(); }}
                    className="w-full text-left px-4 py-2 text-xs text-stone-400 hover:bg-stone-850 hover:text-stone-200 flex items-center gap-2.5 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset to Farm Demo Data</span>
                  </button>
                  </>
                )}
              </CenteredOverlay>
            </div>
          </div>
        </div>
      </div>

      {/* Row 1.5: Dedicated Quick Action sub-bar */}
      <div className="w-full bg-[#0b0e12] border-t border-stone-800/80 py-1.5 px-2 sm:px-6 lg:px-8 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between sm:justify-start gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 w-full">
            {onOpenPCDownload && (
              <button
                onClick={onOpenPCDownload}
                title="Download / Switch to PC, Mac, or Chromebook (Google Play & Desktop App)"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-cyan-950 bg-cyan-300 hover:bg-cyan-200 border border-cyan-400 rounded-lg transition-all shadow-xs active:scale-95 shrink-0 whitespace-nowrap"
              >
                <Monitor className="w-3.5 h-3.5 text-cyan-950 shrink-0" />
                <span>PC / Desktop App</span>
              </button>
            )}

            {onOpenGoogleDocsReport && (
              <button
                onClick={onOpenGoogleDocsReport}
                title="Create & Print Farm Reports (Google Docs & PDF)"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-300 bg-[#12161f] hover:bg-stone-800 border border-emerald-500/30 rounded-lg transition-colors shadow-2xs shrink-0 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Reports (Docs & PDF)</span>
              </button>
            )}

            {onOpenGoogleCalendar && (
              <button
                onClick={onOpenGoogleCalendar}
                title="Sync Farm Schedule to Google Calendar"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-stone-300 bg-[#12161f] hover:bg-stone-800 border border-stone-800 rounded-lg transition-colors shrink-0 whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">Google Calendar</span>
              </button>
            )}

            {onOpenGoogleDrive && (
              <button
                onClick={onOpenGoogleDrive}
                title="Google Drive Storage & Backups"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-stone-300 bg-[#12161f] hover:bg-stone-800 border border-stone-800 rounded-lg transition-colors shrink-0 whitespace-nowrap"
              >
                <HardDrive className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="hidden sm:inline">Google Drive</span>
              </button>
            )}

            {onOpenBackup && (
              <button
                onClick={onOpenBackup}
                title="Export Data & Backup CSV"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-stone-300 bg-[#12161f] hover:bg-stone-800 border border-stone-800 rounded-lg transition-colors shrink-0 whitespace-nowrap ml-auto"
              >
                <Download className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                <span>Export Backup CSV</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Section Navigation Menu Bar (Directly Below Farm Name Header) */}
      <div className="bg-[#0b0d10] border-t border-stone-800 py-2 px-2 sm:px-6 lg:px-8 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          
          {/* Desktop & Tablet Horizontal Section Navigation Tabs */}
          <nav className="hidden lg:flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full">
            {navItems.map(item => {
              const ItemIcon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-stone-950 shadow-md ring-1 ring-emerald-400 font-extrabold'
                      : 'text-stone-300 hover:text-white hover:bg-stone-800/80'
                  }`}
                >
                  <ItemIcon className={`w-3.5 h-3.5 ${isActive ? 'text-stone-950 stroke-[2.5]' : 'text-stone-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Mobile & Small Screen Section Hamburger Menu Button */}
          <div className="lg:hidden relative" ref={navDropdownRef}>
            <button
              onClick={() => setNavDropdownOpen(prev => !prev)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#13171e] hover:bg-[#1a202c] text-emerald-300 font-bold text-xs sm:text-sm border border-emerald-500/30 transition-all shadow-2xs group focus:outline-none shrink-0"
              aria-expanded={navDropdownOpen}
              title="Open Navigation Menu"
            >
              {navDropdownOpen ? <X className="w-4 h-4 text-emerald-400" /> : <Menu className="w-4 h-4 text-emerald-400" />}
              <span className="font-extrabold truncate max-w-[160px] sm:max-w-none">{currentNavItem.label}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform duration-200 shrink-0 ${navDropdownOpen ? 'rotate-180 text-emerald-400' : ''}`} />
            </button>

            <CenteredOverlay
              isOpen={navDropdownOpen}
              onClose={() => setNavDropdownOpen(false)}
              ariaLabel="Farm navigation menu"
              panelClassName="max-w-md bg-[#0d0f12] border border-stone-800 py-2 animate-in fade-in slide-in-from-top-1 duration-150"
            >
              {navDropdownOpen && (
                <>
                <div className="px-4 py-2.5 text-[11px] font-bold text-stone-400 uppercase tracking-wider border-b border-stone-800 flex items-center justify-between">
                  <span>Farm Navigation Sections</span>
                  <span className="text-[10px] text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full font-mono font-bold border border-emerald-500/30 shrink-0">
                    8 Sections
                  </span>
                </div>
                <div className="py-1 divide-y divide-stone-850">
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
                        className={`w-full text-left px-4 py-3 flex items-center gap-3.5 transition-colors ${
                          isActive 
                            ? 'bg-emerald-950/40 text-emerald-300 font-bold border-l-3 border-emerald-400' 
                            : 'text-stone-300 hover:bg-stone-850 hover:text-white'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isActive 
                            ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-stone-950 shadow-md font-bold' 
                            : 'bg-stone-850 text-stone-300 border border-stone-800'
                        }`}>
                          <ItemIcon className="w-4 h-4 shrink-0" />
                        </div>
                        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-stone-100 truncate whitespace-nowrap">{item.label}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 whitespace-nowrap ${
                            isActive ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30' : 'bg-stone-800 text-stone-400'
                          }`}>
                            {item.tag}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {onOpenClearData && (
                  <div className="p-2.5 border-t border-stone-800 bg-[#090c0f]">
                    <button
                      onClick={() => {
                        setNavDropdownOpen(false);
                        onOpenClearData();
                      }}
                      className="w-full text-left px-3.5 py-2.5 text-xs text-rose-400 hover:bg-rose-950/40 rounded-xl flex items-center justify-between font-bold transition-colors border border-rose-950"
                    >
                      <div className="flex items-center gap-2.5">
                        <Trash2 className="w-4 h-4 text-rose-500 shrink-0" />
                        <span className="whitespace-nowrap">Clear Data (Start Fresh)</span>
                      </div>
                      <span className="text-[10px] bg-rose-950 text-rose-300 px-2 py-0.5 rounded-full border border-rose-800/60 font-mono shrink-0 whitespace-nowrap">
                        Tester
                      </span>
                    </button>
                  </div>
                )}
                </>
              )}
            </CenteredOverlay>
          </div>

          {/* Sync Indicator & Google Account / Sign-In (Safely in Row 2 so they NEVER hide Farm Name) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <OfflineIndicator />
            <GoogleAccountButton onOpenReportModal={onOpenGoogleDocsReport} />
          </div>

        </div>
      </div>

      <CenteredOverlay
        isOpen={isRenameModalOpen}
        onClose={() => setIsRenameModalOpen(false)}
        ariaLabel="Edit farm name and icon"
        layerClassName="bg-stone-900/75 backdrop-blur-md"
        panelClassName="relative max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-stone-200 animate-in zoom-in-95 duration-150"
      >
        {isRenameModalOpen && (
          <div>
            
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 bg-gradient-to-r from-purple-950 to-stone-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-yellow-400 text-purple-950 flex items-center justify-center font-bold shadow-xs">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Edit Farm / Ranch Name</h3>
                  <p className="text-xs text-purple-200">Changes apply instantly across app headers, icons & exports</p>
                </div>
              </div>
              <button
                onClick={() => setIsRenameModalOpen(false)}
                className="p-1.5 text-purple-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFarmName} className="p-5 sm:p-6 space-y-5 text-xs">
              <div>
                <label className="block font-extrabold text-stone-900 text-sm mb-1.5">
                  Farm Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={tempFarmName}
                  onChange={(e) => setTempFarmName(e.target.value)}
                  placeholder="e.g. S&S Farms, QK Farm, Heritage Valley Ranch"
                  className="w-full px-4 py-3 bg-stone-50 border-2 border-purple-900/30 rounded-xl text-stone-900 text-base font-bold focus:outline-none focus:ring-2 focus:ring-purple-900 focus:border-purple-900 focus:bg-white shadow-2xs"
                />
                <p className="text-[11px] text-stone-500 mt-1">
                  Official farm or ranch name displayed across the app and exports.
                </p>
              </div>

              {/* Farm Logo / Icon Editor */}
              <div className="pt-2 border-t border-stone-100 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block font-extrabold text-stone-900 text-sm">
                    Farm Logo & App Icon
                  </label>
                  <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setTempFarmIcon({ type: 'text', value: tempFarmName.substring(0, 3).toUpperCase() || 'QK' })}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${tempFarmIcon.type === 'text' ? 'bg-purple-950 text-yellow-300 shadow-2xs' : 'text-stone-600 hover:text-stone-900'}`}
                    >
                      Initials
                    </button>
                    <button
                      type="button"
                      onClick={() => setTempFarmIcon({ type: 'preset', value: 'Tractor' })}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${tempFarmIcon.type === 'preset' ? 'bg-purple-950 text-yellow-300 shadow-2xs' : 'text-stone-600 hover:text-stone-900'}`}
                    >
                      Presets
                    </button>
                    <button
                      type="button"
                      onClick={() => setTempFarmIcon({ type: 'image', value: '' })}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${tempFarmIcon.type === 'image' ? 'bg-purple-950 text-yellow-300 shadow-2xs' : 'text-stone-600 hover:text-stone-900'}`}
                    >
                      Custom Image
                    </button>
                  </div>
                </div>

                {/* Option 1: Text Initials */}
                {tempFarmIcon.type === 'text' && (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      maxLength={4}
                      value={tempFarmIcon.value}
                      onChange={(e) => setTempFarmIcon({ type: 'text', value: e.target.value.toUpperCase() })}
                      placeholder="e.g. QK, S&S, 77"
                      className="w-full px-3.5 py-2 bg-stone-50 border border-stone-300 rounded-xl font-mono text-sm font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-900"
                    />
                    <p className="text-[11px] text-stone-500">
                      Short 2-3 letter initials or brand symbol for badge and app icon.
                    </p>
                  </div>
                )}

                {/* Option 2: Preset Icon Grid */}
                {tempFarmIcon.type === 'preset' && (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-6 sm:grid-cols-7 gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                      {[
                        { name: 'Tractor', emoji: '🚜' },
                        { name: 'Bull', emoji: '🐂' },
                        { name: 'Cattle', emoji: '🐄' },
                        { name: 'Wheat', emoji: '🌾' },
                        { name: 'Scissors', emoji: '✂️' },
                        { name: 'Compass', emoji: '🧩' },
                        { name: 'HeartPulse', emoji: '🩺' },
                        { name: 'Barn', emoji: '🛖' },
                        { name: 'Shield', emoji: '🛡️' },
                        { name: 'Sun', emoji: '☀️' },
                        { name: 'Tree', emoji: '🌲' },
                        { name: 'Crown', emoji: '👑' },
                        { name: 'Mountain', emoji: '⛰️' },
                      ].map((item) => (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => setTempFarmIcon({ type: 'preset', value: item.name })}
                          className={`p-2 rounded-xl text-lg flex items-center justify-center transition-all ${tempFarmIcon.value === item.name ? 'bg-purple-950 text-yellow-300 ring-2 ring-yellow-400 scale-105 shadow-md' : 'bg-white border border-stone-200 hover:bg-purple-50 text-stone-800'}`}
                          title={item.name}
                        >
                          {item.emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Option 3: Custom Image Upload / Link */}
                {tempFarmIcon.type === 'image' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      inputMode="url"
                      value={tempFarmIcon.value.startsWith('data:image/') ? '' : tempFarmIcon.value}
                      onChange={(e) => {
                        setIconUploadError(null);
                        setTempFarmIcon({ type: 'image', value: e.target.value });
                      }}
                      placeholder="Paste image URL (https://example.com/logo.png)..."
                      className="w-full px-3.5 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-purple-900"
                    />
                    <div className="flex items-center gap-2">
                      <label className="px-3 py-1.5 bg-stone-200 hover:bg-stone-300 rounded-lg cursor-pointer text-stone-800 font-semibold text-[11px] transition-colors">
                        <span>Upload Logo File</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const input = e.currentTarget;
                            const file = e.target.files?.[0];
                            if (file) {
                              setIconUploadError(null);
                              try {
                                const value = await compressFarmIcon(file);
                                setTempFarmIcon({ type: 'image', value });
                              } catch (error) {
                                const message = error instanceof Error ? error.message : 'The selected image could not be processed.';
                                setIconUploadError(message);
                                reportError(error, 'storage', 'process-farm-icon');
                              } finally {
                                input.value = '';
                              }
                            }
                          }}
                        />
                      </label>
                      <span className="text-[10px] text-stone-400">PNG, SVG, or JPG format</span>
                    </div>
                    {iconUploadError && (
                      <p role="alert" className="text-xs text-rose-700">{iconUploadError}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Live Preview Cards */}
              <div className="space-y-2 pt-2 border-t border-stone-100">
                <span className="text-[11px] font-extrabold text-stone-400 uppercase tracking-wider block">
                  Live Preview across Platform & Icons:
                </span>

                <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold text-stone-500 uppercase">App Header & Dynamic Browser Icon:</div>
                    <div className="font-bold text-stone-900 text-xs flex items-center gap-2 mt-1">
                      <FarmBadgeIcon size="sm" customIcon={tempFarmIcon} customName={tempFarmName} />
                      <span>{tempFarmName || 'Farm Name'} Management</span>
                    </div>
                  </div>
                  <span className="text-[10px] bg-purple-100 text-purple-900 font-bold px-2 py-1 rounded border border-purple-200">
                    Tab Icon Sync
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-stone-500">
                  The in-app and browser-tab icon update immediately. Existing Android launcher icons are part of the installed app and require a rebuilt app; desktop and browser-installed shortcuts may need to be reinstalled to pick up icon or name changes.
                </p>

              </div>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsRenameModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-extrabold text-purple-950 bg-yellow-400 hover:bg-yellow-300 border border-yellow-500 rounded-xl flex items-center gap-1.5 shadow-md transition-all hover:shadow-lg"
                >
                  <Check className="w-4 h-4 text-purple-950" />
                  <span>Save Name & App Icon</span>
                </button>
              </div>
            </form>

          </div>
        )}
      </CenteredOverlay>

    </header>
  );
};
