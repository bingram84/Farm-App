/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { FarmProvider, useFarm } from './context/FarmContext';
import { Navigation, ActiveTab } from './components/Navigation';
import { DashboardView } from './components/DashboardView';
import { CalendarView } from './components/CalendarView';
import { LivestockView } from './components/LivestockView';
import { HarvestView } from './components/HarvestView';
import { MedicalView } from './components/MedicalView';
import { BreedingView } from './components/BreedingView';
import { FieldNotesView } from './components/FieldNotesView';
import { AnimalDetailModal } from './components/AnimalDetailModal';
import { AnimalFormModal } from './components/AnimalFormModal';
import { HarvestFormModal } from './components/HarvestFormModal';
import { AnimalHarvestFormModal } from './components/AnimalHarvestFormModal';
import { MedicalLogModal } from './components/MedicalLogModal';
import { GrazingView } from './components/GrazingView';
import { GrazingRotationModal } from './components/GrazingRotationModal';
import { BannerAdSpot } from './components/BannerAdSpot';
import { ExportImportModal } from './components/ExportImportModal';
import { VoiceCommandModal } from './components/VoiceCommandModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PhoneAppFrame } from './components/PhoneAppFrame';
import { GoogleDocsReportModal } from './components/GoogleDocsReportModal';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { GoogleCalendarModal } from './components/GoogleCalendarModal';
import { SubscriptionProvider, useSubscription } from './context/SubscriptionContext';
import { FarmSharingProvider, useFarmSharing } from './context/FarmSharingContext';
import { FarmInvitationPrompt } from './components/FarmSharingModal';
import { useAndroidInterstitial } from './hooks/useAndroidInterstitial';
import { SubscriptionModal } from './components/SubscriptionModal';
import { ClearDataModal } from './components/ClearDataModal';
import { HerdMigrationModal } from './components/HerdMigrationModal';
import { HandsFreeFieldModal } from './components/HandsFreeFieldModal';
import { PCDesktopDownloadModal } from './components/PCDesktopDownloadModal';
import { Animal, HarvestYield, AnimalHarvest, MedicalRecord, GrazingRotation, FieldNote } from './types/farm';
import { Plus, Scissors, Beef, Wheat, HeartPulse, Compass, X, FileText, HardDrive, Calendar, Trash2, Layers, Monitor } from 'lucide-react';

declare global {
  interface Window {
    __qkHandleAssistantIntent?: (action: string, text?: string) => void;
  }
}

function FarmApp() {
  const { farmName, animals, markNoteMigrated } = useFarm();
  const { selectedFarm } = useFarmSharing();
  const { androidAdsAllowed, isSignedIn, isPro, isLifetimeAccess } = useSubscription();
  const [adConsent, setAdConsent] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    const supportedTabs = new Set<string>([
      'dashboard', 'livestock', 'grazing', 'harvest',
      'medical', 'breeding', 'calendar', 'field-notes'
    ]);
    return requestedTab && supportedTabs.has(requestedTab)
      ? requestedTab as ActiveTab
      : 'dashboard';
  });
  const navigateWithInterstitial = useAndroidInterstitial(
    adConsent && androidAdsAllowed && isSignedIn && !isPro && !isLifetimeAccess,
    activeTab,
    setActiveTab
  );
  const [isClearDataOpen, setIsClearDataOpen] = useState(false);
  const [isPCDownloadOpen, setIsPCDownloadOpen] = useState(false);

  // Universal Voice Modal State
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isMobileQuickMenuOpen, setIsMobileQuickMenuOpen] = useState(false);

  // Pre-filled Voice Draft States
  const [initialVoiceDataForAnimal, setInitialVoiceDataForAnimal] = useState<any>(null);
  const [initialVoiceDataForHarvest, setInitialVoiceDataForHarvest] = useState<any>(null);
  const [initialVoiceDataForAnimalHarvest, setInitialVoiceDataForAnimalHarvest] = useState<any>(null);
  const [initialVoiceDataForMedical, setInitialVoiceDataForMedical] = useState<any>(null);
  const [initialVoiceDataForGrazing, setInitialVoiceDataForGrazing] = useState<any>(null);

  // Modal States
  const [selectedAnimalForDetail, setSelectedAnimalForDetail] = useState<Animal | null>(null);
  const [isAnimalFormOpen, setIsAnimalFormOpen] = useState(false);
  const [editingAnimal, setEditingAnimal] = useState<Animal | null>(null);
  const [initialParentForNewAnimal, setInitialParentForNewAnimal] = useState<Animal | null>(null);
  const [selectedNoteForMigration, setSelectedNoteForMigration] = useState<FieldNote | null>(null);

  const handleMigrateFieldNoteToAnimal = (note: FieldNote) => {
    setEditingAnimal(null);
    setInitialParentForNewAnimal(null);
    setInitialVoiceDataForAnimal(null);
    setSelectedNoteForMigration(note);
    setIsAnimalFormOpen(true);
  };

  // Field Crop Harvest Modal States
  const [isHarvestFormOpen, setIsHarvestFormOpen] = useState(false);
  const [editingHarvest, setEditingHarvest] = useState<HarvestYield | null>(null);

  // Animal Harvest (Wool / Fiber) Modal States
  const [isAnimalHarvestFormOpen, setIsAnimalHarvestFormOpen] = useState(false);
  const [editingAnimalHarvest, setEditingAnimalHarvest] = useState<AnimalHarvest | null>(null);
  const [targetAnimalForAnimalHarvest, setTargetAnimalForAnimalHarvest] = useState<Animal | null>(null);

  // Medical Modal States
  const [isMedicalFormOpen, setIsMedicalFormOpen] = useState(false);
  const [targetAnimalForMedical, setTargetAnimalForMedical] = useState<Animal | null>(null);
  const [editingMedical, setEditingMedical] = useState<MedicalRecord | null>(null);

  // Grazing Rotation Modal States
  const [isGrazingFormOpen, setIsGrazingFormOpen] = useState(false);
  const [editingGrazingRotation, setEditingGrazingRotation] = useState<GrazingRotation | null>(null);
  const [preselectedPastureId, setPreselectedPastureId] = useState<string | null>(null);
  const [preselectedGroupId, setPreselectedGroupId] = useState<string | null>(null);
  const [preselectedDate, setPreselectedDate] = useState<string | null>(null);

  const [isExportImportOpen, setIsExportImportOpen] = useState(false);
  const [isHerdMigrationOpen, setIsHerdMigrationOpen] = useState(false);
  const [isHandsFreeOpen, setIsHandsFreeOpen] = useState(false);
  const [handsFreeAction, setHandsFreeAction] = useState<'briefing' | 'note' | 'voice' | null>(null);
  const [handsFreeNoteText, setHandsFreeNoteText] = useState<string | null>(null);
  const [assistantRequestId, setAssistantRequestId] = useState(0);
  const [isGoogleDocsReportOpen, setIsGoogleDocsReportOpen] = useState(false);
  const [isGoogleDriveOpen, setIsGoogleDriveOpen] = useState(false);
  const [isGoogleCalendarOpen, setIsGoogleCalendarOpen] = useState(false);

  // Google Assistant App Actions & Native Intent Listener
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleAssistantAction = (action: string, text?: string) => {
      if (action === 'briefing') {
        setHandsFreeAction('briefing');
        setAssistantRequestId(id => id + 1);
        setIsHandsFreeOpen(true);
      } else if (action === 'note') {
        setHandsFreeAction('note');
        setHandsFreeNoteText(text || null);
        setAssistantRequestId(id => id + 1);
        setIsHandsFreeOpen(true);
      } else if (action === 'voice') {
        setHandsFreeAction('voice');
        setAssistantRequestId(id => id + 1);
        setIsHandsFreeOpen(true);
      } else {
        console.warn('Received unsupported Google Assistant action:', action);
      }
    };

    window.__qkHandleAssistantIntent = handleAssistantAction;

    // Check query params on startup
    const params = new URLSearchParams(window.location.search);
    const assistantAction = params.get('assistant') || params.get('action');
    const noteText = params.get('text') || params.get('q');

    if (assistantAction === 'briefing') {
      setHandsFreeAction('briefing');
      setAssistantRequestId(id => id + 1);
      setIsHandsFreeOpen(true);
    } else if (assistantAction === 'note') {
      setHandsFreeAction('note');
      setHandsFreeNoteText(noteText);
      setAssistantRequestId(id => id + 1);
      setIsHandsFreeOpen(true);
    } else if (assistantAction === 'voice') {
      setHandsFreeAction('voice');
      setAssistantRequestId(id => id + 1);
      setIsHandsFreeOpen(true);
    }

    // Listen for custom event from Android MainActivity
    const handleAssistantCustomEvent = (e: any) => {
      const detail = e.detail || {};
      handleAssistantAction(detail.action, detail.text);
    };

    const handleWindowMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'GOOGLE_ASSISTANT_INTENT') {
        handleAssistantAction(event.data.action, event.data.text);
      }
    };

    window.addEventListener('assistantAction', handleAssistantCustomEvent);
    window.addEventListener('message', handleWindowMessage);

    return () => {
      delete window.__qkHandleAssistantIntent;
      window.removeEventListener('assistantAction', handleAssistantCustomEvent);
      window.removeEventListener('message', handleWindowMessage);
    };
  }, []);

  // Helper to open detail modal by ear tag
  const handleSelectAnimalByTag = (tag: string) => {
    const found = animals.find(a => a.tagNumber.toUpperCase() === tag.trim().toUpperCase());
    if (found) {
      setSelectedAnimalForDetail(found);
    }
  };

  // Deep-link handling for QR code ear tag scans
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tagParam = params.get('animalTag') || params.get('tag');
    const idParam = params.get('animalId') || params.get('id');

    if (tagParam && animals.length > 0) {
      const match = animals.find(a => a.tagNumber.toLowerCase() === tagParam.trim().toLowerCase());
      if (match) {
        setSelectedAnimalForDetail(match);
        setActiveTab('livestock');
      }
    } else if (idParam && animals.length > 0) {
      const match = animals.find(a => a.id === idParam);
      if (match) {
        setSelectedAnimalForDetail(match);
        setActiveTab('livestock');
      }
    }
  }, [animals]);

  // Open Animal Form for new animal
  const handleOpenNewAnimal = () => {
    setEditingAnimal(null);
    setInitialParentForNewAnimal(null);
    setInitialVoiceDataForAnimal(null);
    setIsAnimalFormOpen(true);
  };

  // Open Animal Form for edit
  const handleOpenEditAnimal = (animal: Animal) => {
    setEditingAnimal(animal);
    setInitialParentForNewAnimal(null);
    setInitialVoiceDataForAnimal(null);
    setIsAnimalFormOpen(true);
  };

  // Register progeny offspring from existing parent
  const handleRegisterProgeny = (parent: Animal) => {
    setEditingAnimal(null);
    setInitialParentForNewAnimal(parent);
    setInitialVoiceDataForAnimal(null);
    setIsAnimalFormOpen(true);
  };

  // Open Crop Harvest Form for new record
  const handleOpenNewHarvest = () => {
    setEditingHarvest(null);
    setInitialVoiceDataForHarvest(null);
    setIsHarvestFormOpen(true);
  };

  // Open Crop Harvest Form for edit
  const handleEditHarvest = (item: HarvestYield) => {
    setEditingHarvest(item);
    setInitialVoiceDataForHarvest(null);
    setIsHarvestFormOpen(true);
  };

  // Open Animal Harvest (Wool / Shearing) Form for new record
  const handleOpenNewAnimalHarvest = (animal?: Animal) => {
    setEditingAnimalHarvest(null);
    setTargetAnimalForAnimalHarvest(animal || null);
    setInitialVoiceDataForAnimalHarvest(null);
    setIsAnimalHarvestFormOpen(true);
  };

  // Open Animal Harvest Form for edit
  const handleEditAnimalHarvest = (item: AnimalHarvest) => {
    setEditingAnimalHarvest(item);
    setTargetAnimalForAnimalHarvest(null);
    setInitialVoiceDataForAnimalHarvest(null);
    setIsAnimalHarvestFormOpen(true);
  };

  // Open Medical Form
  const handleOpenNewMedical = (animal?: Animal) => {
    setEditingMedical(null);
    setTargetAnimalForMedical(animal || null);
    setInitialVoiceDataForMedical(null);
    setIsMedicalFormOpen(true);
  };

  // Edit Medical Form
  const handleEditMedical = (record: MedicalRecord) => {
    setEditingMedical(record);
    setTargetAnimalForMedical(null);
    setInitialVoiceDataForMedical(null);
    setIsMedicalFormOpen(true);
  };

  // Open Grazing Rotation Form
  const handleOpenNewGrazing = (prefill?: { pastureId?: string; groupId?: string; date?: string }) => {
    setEditingGrazingRotation(null);
    setInitialVoiceDataForGrazing(null);
    setPreselectedPastureId(prefill?.pastureId || null);
    setPreselectedGroupId(prefill?.groupId || null);
    setPreselectedDate(prefill?.date || null);
    setIsGrazingFormOpen(true);
  };

  return (
    <PhoneAppFrame activeTabTitle={activeTab}>
      <div className="min-h-full bg-stone-50 flex flex-col font-sans">
        
        {/* Top Bar Contract Navigation */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={navigateWithInterstitial}
        onOpenNewAnimal={handleOpenNewAnimal}
        onOpenNewHarvest={handleOpenNewHarvest}
        onOpenNewAnimalHarvest={() => handleOpenNewAnimalHarvest()}
        onOpenNewMedical={() => handleOpenNewMedical()}
        onOpenNewGrazing={() => handleOpenNewGrazing()}
        onOpenBackup={() => setIsExportImportOpen(true)}
        onOpenClearData={selectedFarm ? undefined : () => setIsClearDataOpen(true)}
        onOpenHerdMigration={() => setIsHerdMigrationOpen(true)}
        onOpenPCDownload={() => setIsPCDownloadOpen(true)}
        onOpenGoogleDocsReport={() => setIsGoogleDocsReportOpen(true)}
        onOpenGoogleDrive={() => setIsGoogleDriveOpen(true)}
        onOpenGoogleCalendar={() => setIsGoogleCalendarOpen(true)}
      />
      <FarmInvitationPrompt />

      {/* Prominent Leaderboard Banner Ad Spot (728x90 desktop / 320x50 mobile responsive) */}
      <BannerAdSpot placement="top-leaderboard" onAdConsentChange={setAdConsent} />

      {/* Main Viewport (pb-32 on mobile so MobileBottomNav and bottom border bar never block content) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-32 md:pb-8">
        
        {activeTab === 'dashboard' && (
          <DashboardView
            onSelectAnimal={(animal) => setSelectedAnimalForDetail(animal)}
            onNavigateTab={(tab) => setActiveTab(tab as ActiveTab)}
            onOpenNewAnimal={handleOpenNewAnimal}
            onOpenNewHarvest={handleOpenNewHarvest}
            onOpenNewAnimalHarvest={() => handleOpenNewAnimalHarvest()}
            onOpenNewMedical={() => handleOpenNewMedical()}
            onOpenNewGrazing={handleOpenNewGrazing}
            onRegisterProgeny={handleRegisterProgeny}
            onAddMedicalForAnimal={(animal) => handleOpenNewMedical(animal)}
            onOpenClearData={selectedFarm ? undefined : () => setIsClearDataOpen(true)}
            onOpenHerdMigration={() => setIsHerdMigrationOpen(true)}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            onScheduleRotation={handleOpenNewGrazing}
            onOpenNewMedical={() => handleOpenNewMedical()}
            onSelectAnimalByTag={handleSelectAnimalByTag}
          />
        )}

        {activeTab === 'livestock' && (
          <LivestockView
            onSelectAnimal={(animal) => setSelectedAnimalForDetail(animal)}
            onOpenNewAnimal={handleOpenNewAnimal}
            onOpenEditAnimal={handleOpenEditAnimal}
            onRegisterProgeny={handleRegisterProgeny}
            onAddMedicalForAnimal={(animal) => handleOpenNewMedical(animal)}
            onLogWoolForAnimal={(animal) => handleOpenNewAnimalHarvest(animal)}
            onOpenHerdMigration={() => setIsHerdMigrationOpen(true)}
          />
        )}

        {activeTab === 'grazing' && (
          <GrazingView
            onScheduleRotation={handleOpenNewGrazing}
            onSelectAnimalByTag={handleSelectAnimalByTag}
          />
        )}

        {activeTab === 'harvest' && (
          <HarvestView
            onOpenNewHarvest={handleOpenNewHarvest}
            onEditHarvest={handleEditHarvest}
            onOpenNewAnimalHarvest={() => handleOpenNewAnimalHarvest()}
            onEditAnimalHarvest={handleEditAnimalHarvest}
            onSelectAnimalByTag={handleSelectAnimalByTag}
          />
        )}

        {activeTab === 'medical' && (
          <MedicalView
            onOpenNewMedical={() => handleOpenNewMedical()}
            onEditMedical={handleEditMedical}
            onSelectAnimalByTag={handleSelectAnimalByTag}
          />
        )}

        {activeTab === 'breeding' && (
          <BreedingView
            onRegisterProgenyFromDam={handleRegisterProgeny}
            onSelectAnimalByTag={handleSelectAnimalByTag}
          />
        )}

        {activeTab === 'field-notes' && (
          <FieldNotesView
            onMigrateToAnimal={(note) => handleMigrateFieldNoteToAnimal(note)}
            onSelectAnimalByTag={(tag) => handleSelectAnimalByTag(tag)}
          />
        )}

      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-stone-850 bg-[#0d0f12] text-stone-300 py-6 mb-24 md:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white">{farmName} Management</span>
            <span aria-hidden="true">·</span>
            <span>Agricultural Inventory, Pedigree Lineage & Rotational Grazing</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsExportImportOpen(true)}
              className="hover:text-emerald-400 transition-colors font-medium"
            >
              Export CSV & Backup
            </button>
            <span aria-hidden="true">·</span>
            <button
              onClick={() => setIsClearDataOpen(true)}
              className="hover:text-rose-400 transition-colors font-medium text-rose-300"
            >
              Clear Data (Fresh Start)
            </button>
            <span aria-hidden="true">·</span>
          </div>
        </div>
      </footer>

      {/* Phone Friendly Mobile Bottom Nav Dock (Fixed at bottom on <md screens) */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={navigateWithInterstitial}
        onOpenQuickMenu={() => setIsMobileQuickMenuOpen(true)}
      />

      {/* Mobile Quick Actions Bottom Sheet Drawer */}
      {isMobileQuickMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end justify-center p-0 animate-in fade-in duration-150">
          <div className="bg-[#0d0f12] text-white rounded-t-3xl w-full max-h-[85vh] overflow-y-auto p-4 sm:p-5 pb-[max(env(safe-area-inset-bottom,0px),24px)] space-y-3 shadow-2xl border-t-2 border-stone-800 animate-in slide-in-from-bottom duration-200">
            {/* Visual sheet pull bar */}
            <div className="w-12 h-1 bg-stone-700/80 rounded-full mx-auto -mt-1 mb-2"></div>
            
            <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
              <div className="font-bold text-white text-sm flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>Quick Field Actions</span>
              </div>
              <button
                onClick={() => setIsMobileQuickMenuOpen(false)}
                className="p-1 text-stone-400 hover:text-white rounded-md transition-colors"
              >
                <X className="w-5 h-5 text-stone-400" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {/* 2-Column Grid for Standard Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewAnimal(); }}
                  className="p-2.5 bg-[#13171f] hover:bg-[#1a212d] rounded-xl border border-stone-800 flex items-center gap-2 text-stone-200 font-bold text-xs whitespace-nowrap truncate transition-colors"
                >
                  <Beef className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">Add Animal</span>
                </button>

                <button
                  onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewAnimalHarvest(); }}
                  className="p-2.5 bg-[#13171f] hover:bg-[#1a212d] rounded-xl border border-stone-800 flex items-center gap-2 text-stone-200 font-bold text-xs whitespace-nowrap truncate transition-colors"
                >
                  <Scissors className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="truncate">Log Wool Shearing</span>
                </button>

                <button
                  onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewHarvest(); }}
                  className="p-2.5 bg-[#13171f] hover:bg-[#1a212d] rounded-xl border border-stone-800 flex items-center gap-2 text-stone-200 font-bold text-xs whitespace-nowrap truncate transition-colors"
                >
                  <Wheat className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="truncate">Log Crop Harvest</span>
                </button>

                <button
                  onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewMedical(); }}
                  className="p-2.5 bg-[#13171f] hover:bg-[#1a212d] rounded-xl border border-stone-800 flex items-center gap-2 text-stone-200 font-bold text-xs whitespace-nowrap truncate transition-colors"
                >
                  <HeartPulse className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="truncate">Add Medical</span>
                </button>
              </div>

              {/* Single Line Full-Width Buttons */}
              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewGrazing(); }}
                className="w-full p-2.5 bg-[#13171f] hover:bg-[#1a212d] rounded-xl border border-stone-800 flex items-center gap-2 text-stone-200 font-bold text-xs whitespace-nowrap truncate transition-colors"
              >
                <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">Pasture Move & Rotational Grazing</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setActiveTab('field-notes'); }}
                className="w-full p-2.5 bg-[#13171f] hover:bg-[#1a212d] border border-stone-800 rounded-xl flex items-center gap-2 text-stone-200 font-bold text-xs whitespace-nowrap truncate shadow-2xs transition-colors"
              >
                <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">Field Birth & Intake Notes</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsGoogleDocsReportOpen(true); }}
                className="w-full p-2.5 bg-[#13171f] hover:bg-[#1a212d] border border-stone-800 rounded-xl flex items-center gap-2 text-emerald-300 font-bold text-xs whitespace-nowrap truncate shadow-2xs transition-colors"
              >
                <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">Printable Google Docs Report</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsHerdMigrationOpen(true); }}
                className="w-full p-2.5 bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-500/40 rounded-xl flex items-center gap-2 text-emerald-300 hover:text-white font-bold text-xs whitespace-nowrap truncate shadow-sm transition-colors"
              >
                <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">Migrate Herd or Flock in Mass</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsPCDownloadOpen(true); }}
                className="w-full p-2.5 bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/40 rounded-xl flex items-center gap-2 text-cyan-300 hover:text-white font-bold text-xs whitespace-nowrap truncate shadow-sm transition-colors"
              >
                <Monitor className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="truncate">PC / Office Desktop App Download</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsClearDataOpen(true); }}
                className="w-full p-2.5 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-500/40 rounded-xl flex items-center gap-2 text-rose-300 hover:text-white font-bold text-xs whitespace-nowrap truncate shadow-sm transition-colors"
              >
                <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="truncate">Clear Demo Data (Start Fresh)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hands-Free Voice Command Assistant Modal */}
      <VoiceCommandModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onOpenNewAnimalWithData={(data) => {
          setInitialVoiceDataForAnimal(data);
          setEditingAnimal(null);
          setInitialParentForNewAnimal(null);
          setIsAnimalFormOpen(true);
        }}
        onOpenNewHarvestWithData={(data) => {
          setInitialVoiceDataForHarvest(data);
          setEditingHarvest(null);
          setIsHarvestFormOpen(true);
        }}
        onOpenNewAnimalHarvestWithData={(data) => {
          setInitialVoiceDataForAnimalHarvest(data);
          setEditingAnimalHarvest(null);
          setTargetAnimalForAnimalHarvest(null);
          setIsAnimalHarvestFormOpen(true);
        }}
        onOpenNewMedicalWithData={(data) => {
          setInitialVoiceDataForMedical(data);
          setEditingMedical(null);
          setTargetAnimalForMedical(null);
          setIsMedicalFormOpen(true);
        }}
        onOpenNewGrazingWithData={(data) => {
          setInitialVoiceDataForGrazing(data);
          setEditingGrazingRotation(null);
          setIsGrazingFormOpen(true);
        }}
      />

      {/* Modal 1: Full Animal Dossier (Pedigree, Progeny, Medical, Weights, Wool Harvests) */}
      {selectedAnimalForDetail && (
        <AnimalDetailModal
          animal={selectedAnimalForDetail}
          onClose={() => setSelectedAnimalForDetail(null)}
          onEditAnimal={(animal) => {
            handleOpenEditAnimal(animal);
          }}
          onRegisterProgeny={(parent) => {
            setSelectedAnimalForDetail(null);
            handleRegisterProgeny(parent);
          }}
          onAddMedical={(animal) => {
            handleOpenNewMedical(animal);
          }}
          onSelectAnimalByTag={handleSelectAnimalByTag}
          onAddAnimalHarvest={(animal) => {
            handleOpenNewAnimalHarvest(animal);
          }}
        />
      )}

      {/* Modal 2: Animal Add / Edit Form */}
      <AnimalFormModal
        isOpen={isAnimalFormOpen}
        onClose={() => {
          setIsAnimalFormOpen(false);
          setEditingAnimal(null);
          setInitialParentForNewAnimal(null);
          setInitialVoiceDataForAnimal(null);
          setSelectedNoteForMigration(null);
        }}
        editAnimal={editingAnimal}
        initialParent={initialParentForNewAnimal}
        initialVoiceData={initialVoiceDataForAnimal}
        initialFieldNote={selectedNoteForMigration}
        onMigrateSuccess={(noteId, animalId, animalTag) => {
          markNoteMigrated(noteId, animalId, animalTag);
        }}
      />

      {/* Modal 3: Field Crop Harvest Add / Edit Form */}
      <HarvestFormModal
        isOpen={isHarvestFormOpen}
        onClose={() => {
          setIsHarvestFormOpen(false);
          setEditingHarvest(null);
          setInitialVoiceDataForHarvest(null);
        }}
        editHarvest={editingHarvest}
        initialVoiceData={initialVoiceDataForHarvest}
      />

      {/* Modal 4: Animal Harvest (Wool / Fiber) Add / Edit Form */}
      <AnimalHarvestFormModal
        isOpen={isAnimalHarvestFormOpen}
        onClose={() => {
          setIsAnimalHarvestFormOpen(false);
          setEditingAnimalHarvest(null);
          setTargetAnimalForAnimalHarvest(null);
          setInitialVoiceDataForAnimalHarvest(null);
        }}
        targetAnimal={targetAnimalForAnimalHarvest}
        editHarvest={editingAnimalHarvest}
        initialVoiceData={initialVoiceDataForAnimalHarvest}
      />

      {/* Modal 5: Medical Treatment Add / Edit Form */}
      <MedicalLogModal
        isOpen={isMedicalFormOpen}
        onClose={() => {
          setIsMedicalFormOpen(false);
          setEditingMedical(null);
          setTargetAnimalForMedical(null);
          setInitialVoiceDataForMedical(null);
        }}
        targetAnimal={targetAnimalForMedical}
        editRecord={editingMedical}
        initialVoiceData={initialVoiceDataForMedical}
      />

      {/* Modal 6: Export / Import / Backup */}
      <ExportImportModal
        isOpen={isExportImportOpen}
        onClose={() => setIsExportImportOpen(false)}
        onOpenClearData={selectedFarm ? undefined : () => setIsClearDataOpen(true)}
        onOpenHerdMigration={() => setIsHerdMigrationOpen(true)}
      />

      {/* Modal 6a: Mass Herd & Flock Migration */}
      <HerdMigrationModal
        isOpen={isHerdMigrationOpen}
        onClose={() => setIsHerdMigrationOpen(false)}
        onViewLivestock={() => setActiveTab('livestock')}
      />

      {/* Modal 6aa: Muddy Hands & Google Assistant Hands-Free Field Mode */}
      <HandsFreeFieldModal
        isOpen={isHandsFreeOpen}
        onClose={() => setIsHandsFreeOpen(false)}
        initialAction={handsFreeAction}
        initialNoteText={handsFreeNoteText}
        initialRequestId={assistantRequestId}
      />

      {/* Modal 6b: Clear Farm Data & Start Fresh */}
      <ClearDataModal
        isOpen={isClearDataOpen}
        onClose={() => setIsClearDataOpen(false)}
      />

      {/* Modal 7: Grazing Pasture Rotation Schedule / Move Form */}
      <GrazingRotationModal
        isOpen={isGrazingFormOpen}
        onClose={() => {
          setIsGrazingFormOpen(false);
          setEditingGrazingRotation(null);
          setInitialVoiceDataForGrazing(null);
          setPreselectedPastureId(null);
          setPreselectedGroupId(null);
          setPreselectedDate(null);
        }}
        editRotation={editingGrazingRotation}
        initialVoiceData={initialVoiceDataForGrazing}
        preselectedPastureId={preselectedPastureId}
        preselectedGroupId={preselectedGroupId}
        preselectedDate={preselectedDate}
      />


      {/* Modal 9: Google Docs Report Generator & Printable Exporter */}
      <GoogleDocsReportModal
        isOpen={isGoogleDocsReportOpen}
        onClose={() => setIsGoogleDocsReportOpen(false)}
      />

      {/* Modal 10: Google Drive Storage & Backup Manager */}
      <GoogleDriveModal
        isOpen={isGoogleDriveOpen}
        onClose={() => setIsGoogleDriveOpen(false)}
      />

      {/* Modal 11: Switch Between Phone & PC (Play Store on PC & 1-Click Desktop PWA) */}
      <PCDesktopDownloadModal
        isOpen={isPCDownloadOpen}
        onClose={() => setIsPCDownloadOpen(false)}
      />

      {/* Modal 12: Pro Farm Subscription & Billing ($5/mo) */}
      <SubscriptionModal />

      </div>
    </PhoneAppFrame>
  );
}

function ActiveFarmApp() {
  const { userId, selectedFarm } = useFarmSharing();
  return (
    <FarmProvider key={`${userId ?? 'guest'}:${selectedFarm?.ownerId ?? 'own'}`}>
      <FarmApp />
    </FarmProvider>
  );
}

export default function App() {
  return (
    <FarmSharingProvider>
      <SubscriptionProvider>
        <ActiveFarmApp />
      </SubscriptionProvider>
    </FarmSharingProvider>
  );
}
