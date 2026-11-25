import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useFarmSharing } from '../context/FarmSharingContext';
import { useSubscription } from '../context/SubscriptionContext';
import { Animal, Species, Sex } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { 
  Search, 
  Filter, 
  Plus, 
  GitFork, 
  HeartPulse, 
  ExternalLink, 
  Trash2, 
  Edit3, 
  ChevronRight,
  Beef,
  Sparkles,
  Download,
  Scissors,
  Mic,
  Tag,
  X,
  FileText,
  Clock,
  QrCode,
  Printer,
  Camera,
  Lock,
  Layers,
  FileSpreadsheet
} from 'lucide-react';
import { VoiceDictationButton } from './VoiceDictationButton';
import { AnimalQRCodeModal } from './AnimalQRCodeModal';
import { BatchPrintQRTagsModal } from './BatchPrintQRTagsModal';
import { QRScannerModal } from './QRScannerModal';

interface LivestockViewProps {
  onSelectAnimal: (animal: Animal) => void;
  onOpenNewAnimal: () => void;
  onOpenEditAnimal: (animal: Animal) => void;
  onRegisterProgeny: (parent: Animal) => void;
  onAddMedicalForAnimal: (animal: Animal) => void;
  onLogWoolForAnimal?: (animal: Animal) => void;
  onOpenHerdMigration?: () => void;
}

export const LivestockView: React.FC<LivestockViewProps> = ({
  onSelectAnimal,
  onOpenNewAnimal,
  onOpenEditAnimal,
  onRegisterProgeny,
  onAddMedicalForAnimal,
  onLogWoolForAnimal,
  onOpenHerdMigration
}) => {
  const { animals, fieldNotes, deleteAnimal, getProgenyForAnimal, exportLivestockCSV } = useFarm();
  const { selectedFarm } = useFarmSharing();
  const { hasQRCodeAccess, canAddAnimal, openSubscriptionModal } = useSubscription();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState<string>('All');
  const [selectedSex, setSelectedSex] = useState<string>('All');
  const [selectedBreed, setSelectedBreed] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'tag' | 'name' | 'registration' | 'horns' | 'breed' | 'age' | 'progeny' | 'weight'>('tag');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // QR Modal States
  const [selectedAnimalForQR, setSelectedAnimalForQR] = useState<Animal | null>(null);
  const [isBatchQRModalOpen, setIsBatchQRModalOpen] = useState(false);
  const [isScannerModalOpen, setIsScannerModalOpen] = useState(false);

  const handleOpenScanner = () => {
    if (!hasQRCodeAccess) {
      openSubscriptionModal();
      return;
    }
    setIsScannerModalOpen(true);
  };

  const handleOpenBatchPrint = () => {
    if (!hasQRCodeAccess) {
      openSubscriptionModal();
      return;
    }
    setIsBatchQRModalOpen(true);
  };

  const handleOpenSingleQR = (animal: Animal, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!hasQRCodeAccess) {
      openSubscriptionModal();
      return;
    }
    setSelectedAnimalForQR(animal);
  };

  const handleCreateNewAnimal = () => {
    if (!canAddAnimal(animals.length)) {
      openSubscriptionModal();
      return;
    }
    onOpenNewAnimal();
  };

  const searchRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: Press '/' to focus search input, 'Escape' to clear
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape' && document.activeElement === searchRef.current) {
        setSearchQuery('');
        searchRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Extract unique breeds
  const availableBreeds = useMemo(() => {
    const breeds = new Set(animals.map(a => a.breed));
    return Array.from(breeds).sort();
  }, [animals]);

  // Calculate age helper
  const calculateAge = (dob: string) => {
    if (!dob) return 'Unknown';
    const birth = new Date(dob);
    const now = new Date();
    const diffMonths = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
    if (diffMonths < 1) return 'Newborn';
    if (diffMonths < 12) return `${diffMonths} mo`;
    const years = Math.floor(diffMonths / 12);
    const remMonths = diffMonths % 12;
    return remMonths > 0 ? `${years}y ${remMonths}m` : `${years} yr`;
  };

  // Filter and sort animals
  const filteredAnimals = useMemo(() => {
    return animals.filter(animal => {
      // Search filter matching breed, ear tag, status, name, pasture, sire, dam, rfid
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = 
        !q ||
        animal.tagNumber.toLowerCase().includes(q) ||
        animal.name.toLowerCase().includes(q) ||
        animal.breed.toLowerCase().includes(q) ||
        (animal.status && animal.status.toLowerCase().includes(q)) ||
        (animal.pasture && animal.pasture.toLowerCase().includes(q)) ||
        (animal.rfid && animal.rfid.toLowerCase().includes(q)) ||
        (animal.scrapieTag && animal.scrapieTag.toLowerCase().includes(q)) ||
        (animal.damTag && animal.damTag.toLowerCase().includes(q)) ||
        (animal.sireTag && animal.sireTag.toLowerCase().includes(q)) ||
        (animal.registrationNumber && animal.registrationNumber.toLowerCase().includes(q)) ||
        (animal.hornsDescription && animal.hornsDescription.toLowerCase().includes(q));

      if (!matchSearch) return false;

      // Species filter
      if (selectedSpecies !== 'All' && animal.species !== selectedSpecies) {
        return false;
      }

      // Sex filter
      if (selectedSex !== 'All' && animal.sex !== selectedSex) {
        return false;
      }

      // Breed filter
      if (selectedBreed !== 'All' && animal.breed !== selectedBreed) {
        return false;
      }

      // Status filter
      if (selectedStatus !== 'All' && animal.status !== selectedStatus) {
        return false;
      }

      return true;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'tag') {
        comparison = a.tagNumber.localeCompare(b.tagNumber);
      } else if (sortBy === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === 'registration') {
        comparison = (a.registrationNumber || '').localeCompare(b.registrationNumber || '');
      } else if (sortBy === 'horns') {
        comparison = (a.hornsDescription || '').localeCompare(b.hornsDescription || '');
      } else if (sortBy === 'breed') {
        comparison = a.breed.localeCompare(b.breed);
      } else if (sortBy === 'age') {
        comparison = new Date(b.dateOfBirth).getTime() - new Date(a.dateOfBirth).getTime();
      } else if (sortBy === 'weight') {
        comparison = (a.currentWeightLbs || 0) - (b.currentWeightLbs || 0);
      } else if (sortBy === 'progeny') {
        const progA = getProgenyForAnimal(a.tagNumber).length;
        const progB = getProgenyForAnimal(b.tagNumber).length;
        comparison = progA - progB;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [animals, searchQuery, selectedSpecies, selectedSex, selectedBreed, selectedStatus, sortBy, sortOrder, getProgenyForAnimal]);

  const handleDownloadCSV = () => {
    const csv = exportLivestockCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `livestock_roster_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      
      {/* Header and Primary CTA */}
      <div className="border-b border-stone-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Livestock Registry & Pedigree Lineage
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Manage breed profiles, ear tag identifiers, complete medical history logs, and progeny offspring relations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleOpenScanner}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-purple-900 bg-purple-100 border border-purple-200 rounded-lg hover:bg-purple-200 transition-colors shadow-2xs"
            title="Scan Animal Ear Tag QR Code in field"
          >
            <Camera className="w-3.5 h-3.5 text-purple-800" />
            <span>Scan Tag</span>
          </button>

          <button
            onClick={handleOpenBatchPrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-950 bg-amber-300 border border-amber-400 rounded-lg hover:bg-amber-400 transition-colors shadow-2xs"
            title="Print sheet of QR ear tags for herd"
          >
            <Printer className="w-3.5 h-3.5 text-purple-950" />
            <span>Print All QR Tags</span>
          </button>

          <button
            onClick={handleDownloadCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {onOpenHerdMigration && (
            <button
              onClick={onOpenHerdMigration}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold text-emerald-950 bg-emerald-400 hover:bg-emerald-300 border border-emerald-500 rounded-lg transition-all shadow-xs active:scale-95"
              title="Migrate your herd or flock in mass via spreadsheet or sequential tag generator"
            >
              <Layers className="w-4 h-4 text-emerald-950" />
              <span>Migrate Herd or Flock in Mass</span>
            </button>
          )}

          <button
            onClick={handleCreateNewAnimal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-yellow-300 bg-purple-900 rounded-lg hover:bg-purple-800 transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Animal</span>
          </button>
        </div>
      </div>

      {/* Persistent Sticky Search Bar & Filter Toolbar */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border border-stone-200 rounded-xl p-4 shadow-xs space-y-3">
        
        {/* Row 1: Search Box & Species Segmented Control */}
        <div className="flex flex-col md:flex-row gap-3.5 justify-between items-stretch md:items-center">
          
          {/* Quick-Access Search Box */}
          <div className="relative flex-1 max-w-lg flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-purple-900/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ear tag, scrapie tag, breed, or status..."
                className="w-full pl-9 pr-24 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm sm:text-xs placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-purple-800 focus:bg-white transition-all min-h-[44px] sm:min-h-0 font-medium text-stone-900"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold text-purple-900 bg-purple-100/70 rounded border border-purple-200/80" title="Press '/' to quick search">
                  /
                </kbd>
                <VoiceDictationButton 
                  onTranscript={(text) => setSearchQuery(text)} 
                  title="Speak livestock search query" 
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery('')}
                    className="p-1 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-full transition-colors"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Species Segmented Button Tab */}
          <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg overflow-x-auto">
            {['All', 'Cattle', 'Sheep', 'Swine', 'Goat', 'Equine'].map((species) => (
              <button
                key={species}
                onClick={() => setSelectedSpecies(species)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedSpecies === species
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {speciesLabel(species)}
              </button>
            ))}
          </div>

        </div>

        {/* Row 2: Secondary Dropdown Filters (Status, Sex, Breed, Sort) */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-stone-100 text-xs">
          
          <div className="flex items-center gap-1.5">
            <span className="text-stone-500 font-medium">Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-purple-800 font-medium"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Quarantined">Quarantined</option>
              <option value="Nursing">Nursing</option>
              <option value="Cull">Cull</option>
              <option value="Sold">Sold</option>
              <option value="Deceased">Deceased</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-stone-500 font-medium">Sex:</span>
            <select
              value={selectedSex}
              onChange={(e) => setSelectedSex(e.target.value)}
              className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-purple-800"
            >
              <option value="All">All Sexes</option>
              <option value="Female">Female (Dam)</option>
              <option value="Male">Male (Sire)</option>
              <option value="Steer">Steer</option>
              <option value="Wether">Wether</option>
              <option value="Barrow">Barrow</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-stone-500 font-medium">Breed:</span>
            <select
              value={selectedBreed}
              onChange={(e) => setSelectedBreed(e.target.value)}
              className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-purple-800"
            >
              <option value="All">All Breeds ({availableBreeds.length})</option>
              {availableBreeds.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-stone-500 font-medium">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-purple-800"
            >
              <option value="tag">Ear Tag #</option>
              <option value="name">Name</option>
              <option value="registration">Registration #</option>
              <option value="horns">Horn Status</option>
              <option value="breed">Breed</option>
              <option value="age">Age</option>
              <option value="weight">Weight</option>
              <option value="progeny">Progeny Count</option>
            </select>
            <button
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="px-2 py-1 bg-stone-50 border border-stone-200 rounded text-xs text-stone-600 hover:text-stone-900"
            >
              {sortOrder === 'asc' ? '↑ Asc' : '↓ Desc'}
            </button>
          </div>

        </div>

      </div>

      {/* Filter Count & Metadata Strip */}
      <div className="flex items-center justify-between text-xs text-stone-500 px-1">
        <div>
          Showing <span className="font-mono tabular-nums font-semibold text-stone-900">{filteredAnimals.length}</span> of{' '}
          <span className="font-mono tabular-nums">{animals.length}</span> livestock records
        </div>
        {(searchQuery || selectedSpecies !== 'All' || selectedSex !== 'All' || selectedBreed !== 'All' || selectedStatus !== 'All') && (
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedSpecies('All');
              setSelectedSex('All');
              setSelectedBreed('All');
              setSelectedStatus('All');
            }}
            className="text-purple-800 hover:underline font-medium"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Main Table / Mobile Card View */}
      {filteredAnimals.length > 0 ? (
        <div className="bg-white border border-stone-200 rounded-lg overflow-hidden shadow-2xs">
          
          {/* Mobile Touch Cards (< md) */}
          <div className="block md:hidden divide-y divide-stone-100">
            {filteredAnimals.map(animal => {
              const progeny = getProgenyForAnimal(animal.tagNumber);
              const age = calculateAge(animal.dateOfBirth);

              return (
                <div 
                  key={animal.id} 
                  className="p-4 active:bg-stone-50 transition-colors"
                  onClick={() => onSelectAnimal(animal)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-base text-purple-950">{animal.tagNumber}</span>
                        <span className="text-xs font-semibold text-stone-600">· {animal.breed}</span>
                      </div>
                      {animal.name && (
                        <div className="text-sm font-medium text-stone-800 mt-0.5">"{animal.name}"</div>
                      )}
                    </div>
                    <span className="font-mono font-bold text-xs text-stone-900 bg-stone-100 px-2.5 py-1 rounded">
                      {animal.currentWeightLbs ? `${animal.currentWeightLbs} lbs` : '—'}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs text-stone-500">
                    <div>Sex & Age: <span className="text-stone-800 font-medium">{animal.sex} · {age}</span></div>
                    <div>Status: <span className="text-stone-800 font-medium">{animal.status}</span></div>
                    <div>Location: <span className="text-stone-800 font-medium truncate">{animal.pasture || 'Unassigned'}</span></div>
                    <div>Lineage: <span className="text-stone-800 font-medium truncate">{animal.sireTag || animal.damTag ? `S: ${animal.sireTag || '—'} · D: ${animal.damTag || '—'}` : 'Foundation'}</span></div>
                    <div>Progeny: <span className="text-purple-800 font-bold font-mono">{progeny.length} offspring</span></div>
                  </div>

                  {(animal.registrationNumber || animal.hornsDescription) && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {animal.registrationNumber && (
                        <span className="bg-purple-50 text-purple-950 border border-purple-200 px-2 py-0.5 rounded font-mono font-bold">
                          Reg: {animal.registrationNumber}
                        </span>
                      )}
                      {animal.hornsDescription && (
                        <span className="bg-stone-100 text-stone-700 border border-stone-200 px-2 py-0.5 rounded font-medium">
                          Horns: {animal.hornsDescription}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Mobile Quick Action Buttons (Min 44px touch targets) */}
                  <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onSelectAnimal(animal)}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-purple-900 bg-purple-50 rounded-lg text-center min-h-[40px] flex items-center justify-center hover:bg-purple-100"
                    >
                      Dossier
                    </button>
                    <button
                      onClick={(e) => handleOpenSingleQR(animal, e)}
                      className="p-2 text-purple-900 bg-purple-100 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center hover:bg-purple-200"
                      title="Print/View QR Ear Tag"
                    >
                      <QrCode className="w-4 h-4 text-purple-800" />
                    </button>
                    <button
                      onClick={() => onRegisterProgeny(animal)}
                      className="p-2 text-stone-600 bg-stone-100 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
                      title="Log Offspring"
                    >
                      <GitFork className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onAddMedicalForAnimal(animal)}
                      className="p-2 text-rose-700 bg-rose-50 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
                      title="Add Medical"
                    >
                      <HeartPulse className="w-4 h-4" />
                    </button>
                    {(animal.species === 'Sheep' || animal.species === 'Goat') && onLogWoolForAnimal && (
                      <button
                        onClick={() => onLogWoolForAnimal(animal)}
                        className="p-2 text-amber-800 bg-amber-50 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
                        title="Log Wool Shearing"
                      >
                        <Scissors className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => onOpenEditAnimal(animal)}
                      className="p-2 text-stone-600 bg-stone-100 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
                      title="Edit"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 text-stone-600 border-b border-stone-200">
                  <th className="py-3 px-4 font-semibold">Ear Tag #</th>
                  <th className="py-3 px-4 font-semibold">Animal Name</th>
                  <th className="py-3 px-4 font-semibold">Registration #</th>
                  <th className="py-3 px-4 font-semibold">Horn Status</th>
                  <th className="py-3 px-4 font-semibold">Breed & Species</th>
                  <th className="py-3 px-4 font-semibold">Sex · Age</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Pedigree (Sire / Dam)</th>
                  <th className="py-3 px-4 font-semibold">Progeny Offspring</th>
                  <th className="py-3 px-4 font-semibold">Location / Pasture</th>
                  <th className="py-3 px-4 font-semibold text-right">Weight (lbs)</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredAnimals.map(animal => {
                  const progeny = getProgenyForAnimal(animal.tagNumber);
                  const age = calculateAge(animal.dateOfBirth);

                  return (
                    <tr 
                      key={animal.id}
                      className="hover:bg-stone-50/80 transition-colors group cursor-pointer"
                      onClick={() => onSelectAnimal(animal)}
                    >
                      {/* Ear Tag */}
                      <td className="py-3 px-4 font-mono font-semibold text-stone-900 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="text-purple-950 font-bold">{animal.tagNumber}</span>
                          {animal.rfid && (
                            <span className="text-[10px] text-stone-400 font-mono hidden xl:inline">
                              [{animal.rfid.slice(-6)}]
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Name */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-stone-900">{animal.name || 'Unnamed'}</div>
                        {animal.registeredAssociation && (
                          <div className="text-[10px] text-stone-400 font-sans truncate max-w-[140px]">
                            {animal.registeredAssociation}
                          </div>
                        )}
                      </td>

                      {/* Registration # */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {animal.registrationNumber ? (
                          <span className="font-mono font-bold text-xs text-purple-950 bg-purple-50 px-2.5 py-1 rounded-md border border-purple-200">
                            {animal.registrationNumber}
                          </span>
                        ) : (
                          <span className="text-stone-300 font-mono text-xs">—</span>
                        )}
                      </td>

                      {/* Horn Status */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {animal.hornsDescription ? (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            animal.hornsDescription.toLowerCase().includes('polled')
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : animal.hornsDescription.toLowerCase().includes('horn')
                              ? 'bg-amber-50 text-amber-900 border-amber-200'
                              : 'bg-stone-100 text-stone-700 border-stone-200'
                          }`}>
                            {animal.hornsDescription}
                          </span>
                        ) : (
                          <span className="text-stone-300 text-xs">—</span>
                        )}
                      </td>

                      {/* Breed & Species */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-stone-800">{animal.breed}</div>
                        <div className="text-stone-400 text-[11px]">{speciesLabel(animal.species)}</div>
                      </td>

                      {/* Sex · Age */}
                      <td className="py-3 px-4 whitespace-nowrap text-stone-600">
                        <span>{animal.sex}</span>
                        <span className="mx-1 text-stone-300">·</span>
                        <span className="font-mono text-stone-500">{age}</span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap font-medium text-stone-700">
                        {animal.status}
                      </td>

                      {/* Lineage / Parents */}
                      <td className="py-3 px-4">
                        {(animal.sireTag || animal.damTag) ? (
                          <div className="text-[11px] space-y-0.5">
                            {animal.sireTag && (
                              <div className="text-stone-600">
                                <span className="text-stone-400">S:</span> <span className="font-mono">{animal.sireTag}</span> {animal.sireName ? `(${animal.sireName})` : ''}
                              </div>
                            )}
                            {animal.damTag && (
                              <div className="text-stone-600">
                                <span className="text-stone-400">D:</span> <span className="font-mono">{animal.damTag}</span> {animal.damName ? `(${animal.damName})` : ''}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-stone-400 text-[11px]">Foundation</span>
                        )}
                      </td>

                      {/* Progeny Offspring */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {progeny.length > 0 ? (
                          <div className="inline-flex items-center gap-1.5 text-stone-700">
                            <GitFork className="w-3.5 h-3.5 text-stone-500" />
                            <span className="font-mono font-medium">{progeny.length}</span>
                            <span className="text-[11px] text-stone-500">offspring</span>
                          </div>
                        ) : (
                          <span className="text-stone-400 text-[11px]">0 logged</span>
                        )}
                      </td>

                      {/* Location / Pasture */}
                      <td className="py-3 px-4 text-stone-600 truncate max-w-[150px]">
                        {animal.pasture || 'Unassigned'}
                      </td>

                      {/* Weight */}
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900 whitespace-nowrap">
                        {animal.currentWeightLbs ? `${animal.currentWeightLbs.toLocaleString()} lbs` : '—'}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={(e) => handleOpenSingleQR(animal, e)}
                            title="Print / View QR Ear Tag"
                            className="p-1.5 text-purple-700 hover:text-purple-900 hover:bg-purple-100 rounded transition-colors"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onSelectAnimal(animal)}
                            title="View Pedigree & Medical History"
                            className="p-1.5 text-stone-500 hover:text-purple-800 hover:bg-stone-100 rounded"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                          
                          <button
                            onClick={() => onRegisterProgeny(animal)}
                            title="Register New Offspring from this animal"
                            className="p-1.5 text-stone-500 hover:text-purple-800 hover:bg-stone-100 rounded"
                          >
                            <GitFork className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onAddMedicalForAnimal(animal)}
                            title="Log Medical Treatment"
                            className="p-1.5 text-stone-500 hover:text-rose-600 hover:bg-stone-100 rounded"
                          >
                            <HeartPulse className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onOpenEditAnimal(animal)}
                            title="Edit Animal"
                            className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {!selectedFarm && <button
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete animal ${animal.tagNumber} (${animal.name})?`)) {
                                deleteAnimal(animal.id);
                              }
                            }}
                            title="Delete Animal"
                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-stone-100 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="bg-white border border-stone-200 rounded-lg p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center mx-auto mb-3">
            <Beef className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-stone-900">No livestock found</h3>
          <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
            {searchQuery || selectedSpecies !== 'All' 
              ? 'No animals match your search and filter criteria. Try adjusting your query.'
              : 'Start by registering your first farm animal with breed, tag ID, and lineage.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {onOpenHerdMigration && (
              <button
                onClick={onOpenHerdMigration}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-emerald-950 bg-emerald-300 border border-emerald-400 rounded-lg hover:bg-emerald-400 transition-colors shadow-xs"
              >
                <Layers className="w-3.5 h-3.5 text-emerald-900" />
                <span>Migrate Existing Herd in Bulk</span>
              </button>
            )}
            <button
              onClick={handleCreateNewAnimal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-purple-900 rounded-lg hover:bg-purple-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Individual Animal</span>
            </button>
          </div>
        </div>
      )}

      {/* QR Code Modals */}
      <AnimalQRCodeModal
        animal={selectedAnimalForQR}
        isOpen={Boolean(selectedAnimalForQR)}
        onClose={() => setSelectedAnimalForQR(null)}
      />

      <BatchPrintQRTagsModal
        animals={filteredAnimals}
        isOpen={isBatchQRModalOpen}
        onClose={() => setIsBatchQRModalOpen(false)}
      />

      <QRScannerModal
        animals={animals}
        isOpen={isScannerModalOpen}
        onClose={() => setIsScannerModalOpen(false)}
        onSelectAnimal={onSelectAnimal}
      />

    </div>
  );
};
