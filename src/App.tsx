/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { FarmProvider, useFarm } from './context/FarmContext';
import { Navigation, ActiveTab } from './components/Navigation';
import { DashboardView } from './components/DashboardView';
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
import { OfflineIndicator } from './components/OfflineIndicator';
import { AppStorePublishModal } from './components/AppStorePublishModal';
import { GoogleDocsReportModal } from './components/GoogleDocsReportModal';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { GoogleCalendarModal } from './components/GoogleCalendarModal';
import { Animal, HarvestYield, AnimalHarvest, MedicalRecord, GrazingRotation, FieldNote } from './types/farm';
import { Mic, Plus, Scissors, Beef, Wheat, HeartPulse, Compass, X, Store, FileText, HardDrive, Calendar } from 'lucide-react';
function FarmApp() {
  const { animals, resetToDemoData, markNoteMigrated } = useFarm();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');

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
  const [isAppStoreModalOpen, setIsAppStoreModalOpen] = useState(false);
  const [isGoogleDocsReportOpen, setIsGoogleDocsReportOpen] = useState(false);
  const [isGoogleDriveOpen, setIsGoogleDriveOpen] = useState(false);
  const [isGoogleCalendarOpen, setIsGoogleCalendarOpen] = useState(false);

  // Helper to open detail modal by ear tag
  const handleSelectAnimalByTag = (tag: string) => {
    const found = animals.find(a => a.tagNumber.toUpperCase() === tag.trim().toUpperCase());
    if (found) {
      setSelectedAnimalForDetail(found);
    }
  };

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
      <OfflineIndicator />
      <div className="min-h-full bg-stone-50 flex flex-col font-sans">
        
        {/* Top Bar Contract Navigation */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenNewAnimal={handleOpenNewAnimal}
        onOpenNewHarvest={handleOpenNewHarvest}
        onOpenNewAnimalHarvest={() => handleOpenNewAnimalHarvest()}
        onOpenNewMedical={() => handleOpenNewMedical()}
        onOpenNewGrazing={() => handleOpenNewGrazing()}
        onOpenBackup={() => setIsExportImportOpen(true)}
        onOpenVoice={() => setIsVoiceModalOpen(true)}
        onOpenAppStore={() => setIsAppStoreModalOpen(true)}
        onOpenGoogleDocsReport={() => setIsGoogleDocsReportOpen(true)}
        onOpenGoogleDrive={() => setIsGoogleDriveOpen(true)}
        onOpenGoogleCalendar={() => setIsGoogleCalendarOpen(true)}
        onResetDemo={() => {
          if (confirm('Reset to standard farm demo dataset?')) {
            resetToDemoData();
          }
        }}
      />

      {/* Prominent Leaderboard Banner Ad Spot (728x90 desktop / 320x50 mobile responsive) */}
      <BannerAdSpot placement="top-leaderboard" />

      {/* Main Viewport (pb-24 on mobile so MobileBottomNav never blocks content) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-8">
        
        {activeTab === 'dashboard' && (
          <DashboardView
            onSelectAnimal={(animal) => setSelectedAnimalForDetail(animal)}
            onNavigateTab={(tab) => setActiveTab(tab as ActiveTab)}
            onOpenNewAnimal={handleOpenNewAnimal}
            onOpenNewHarvest={handleOpenNewHarvest}
            onOpenNewAnimalHarvest={() => handleOpenNewAnimalHarvest()}
            onOpenNewMedical={() => handleOpenNewMedical()}
            onOpenNewGrazing={handleOpenNewGrazing}
            onOpenVoice={() => setIsVoiceModalOpen(true)}
            onRegisterProgeny={handleRegisterProgeny}
            onAddMedicalForAnimal={(animal) => handleOpenNewMedical(animal)}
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
          />
        )}

        {activeTab === 'grazing' && (
          <GrazingView
            onScheduleRotation={handleOpenNewGrazing}
            onOpenVoice={() => setIsVoiceModalOpen(true)}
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
      <footer className="mt-auto border-t border-stone-200 bg-white py-6 mb-14 md:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div className="flex items-center gap-2">
            <span className="font-bold text-purple-950">QK Farm Management</span>
            <span aria-hidden="true">·</span>
            <span>Agricultural Inventory, Pedigree Lineage, Rotational Grazing & Voice Entry</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsExportImportOpen(true)}
              className="hover:text-purple-900 transition-colors font-medium"
            >
              Export CSV & Backup
            </button>
            <span aria-hidden="true">·</span>
            <button
              onClick={() => {
                if (confirm('Reset to default farm demo dataset?')) {
                  resetToDemoData();
                }
              }}
              className="hover:text-purple-900 transition-colors font-medium"
            >
              Reset Demo Dataset
            </button>
          </div>
        </div>
      </footer>

      {/* Phone Friendly Mobile Bottom Nav Dock (Fixed at bottom on <md screens) */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenVoice={() => setIsVoiceModalOpen(true)}
        onOpenQuickMenu={() => setIsMobileQuickMenuOpen(true)}
      />

      {/* Mobile Quick Actions Bottom Sheet Drawer */}
      {isMobileQuickMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-end justify-center p-0 animate-in fade-in duration-150">
          <div className="bg-white rounded-t-2xl w-full p-5 space-y-4 shadow-2xl border-t border-stone-200 animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="font-bold text-stone-900 text-sm">Quick Field Actions</div>
              <button
                onClick={() => setIsMobileQuickMenuOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsVoiceModalOpen(true); }}
                className="p-3 bg-purple-900 text-yellow-300 rounded-xl text-left flex items-center gap-2.5 shadow-xs font-semibold text-xs col-span-2 border border-purple-950"
              >
                <div className="w-8 h-8 rounded-lg bg-purple-950 flex items-center justify-center shrink-0">
                  <Mic className="w-5 h-5 text-yellow-400" />
                </div>
                <div>
                  <div className="text-white font-bold">Hands-Free Voice Command</div>
                  <div className="text-[11px] text-yellow-200/90 font-normal">Speak wool harvest, animal, dose, or crop</div>
                </div>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewAnimal(); }}
                className="p-3 bg-stone-50 hover:bg-purple-50/50 rounded-xl border border-stone-200 flex items-center gap-2 text-stone-800 font-medium text-xs"
              >
                <Beef className="w-4 h-4 text-purple-800 shrink-0" />
                <span>Add Animal</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewAnimalHarvest(); }}
                className="p-3 bg-yellow-50 hover:bg-yellow-100/60 rounded-xl border border-yellow-200 flex items-center gap-2 text-stone-800 font-medium text-xs"
              >
                <Scissors className="w-4 h-4 text-purple-800 shrink-0" />
                <span>Log Wool Shearing</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewHarvest(); }}
                className="p-3 bg-stone-50 hover:bg-stone-100 rounded-xl border border-stone-200 flex items-center gap-2 text-stone-800 font-medium text-xs"
              >
                <Wheat className="w-4 h-4 text-yellow-600 shrink-0" />
                <span>Log Crop Harvest</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewMedical(); }}
                className="p-3 bg-rose-50 hover:bg-rose-100 rounded-xl border border-rose-200 flex items-center gap-2 text-stone-800 font-medium text-xs"
              >
                <HeartPulse className="w-4 h-4 text-rose-700 shrink-0" />
                <span>Add Medical</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); handleOpenNewGrazing(); }}
                className="p-3 bg-purple-50 hover:bg-purple-100/70 rounded-xl border border-purple-200 flex items-center gap-2 text-purple-950 font-medium text-xs col-span-2"
              >
                <Compass className="w-4 h-4 text-purple-800 shrink-0" />
                <span>Schedule Pasture Move (Grazing Rotation)</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setActiveTab('field-notes'); }}
                className="p-3 bg-yellow-50 hover:bg-yellow-100/70 border border-yellow-300 rounded-xl flex items-center justify-center gap-2 text-purple-950 font-bold text-xs col-span-2 shadow-2xs"
              >
                <FileText className="w-4 h-4 text-purple-900 shrink-0" />
                <span>Field Birth & Intake Notes (Migrate to Animal)</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsGoogleDocsReportOpen(true); }}
                className="p-3 bg-purple-100 hover:bg-purple-200/80 border border-purple-300 rounded-xl flex items-center justify-center gap-2 text-purple-950 font-bold text-xs col-span-2 shadow-xs"
              >
                <FileText className="w-4 h-4 text-purple-900 shrink-0" />
                <span>Create Printable Report in Google Docs</span>
              </button>

              <button
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsAppStoreModalOpen(true); }}
                className="p-3 bg-amber-400 hover:bg-amber-300 rounded-xl border border-amber-500 flex items-center justify-center gap-2 text-purple-950 font-bold text-xs col-span-2 shadow-xs"
              >
                <Store className="w-4 h-4 text-purple-950 shrink-0" />
                <span>Publish to App Stores (Apple & Google Play)</span>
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

      {/* Modal 8: App Store Publishing Center (Apple & Google Play) */}
      <AppStorePublishModal
        isOpen={isAppStoreModalOpen}
        onClose={() => setIsAppStoreModalOpen(false)}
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

      {/* Modal 11: Google Calendar Schedule Sync */}
      <GoogleCalendarModal
        isOpen={isGoogleCalendarOpen}
        onClose={() => setIsGoogleCalendarOpen(false)}
      />

      </div>
    </PhoneAppFrame>
  );
}

export default function App() {
  return (
    <FarmProvider>
      <FarmApp />
    </FarmProvider>
  );
}
