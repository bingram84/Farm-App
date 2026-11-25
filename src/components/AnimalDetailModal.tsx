import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { Animal, MedicalRecord, AnimalStatus } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { 
  X, 
  Beef,
  GitFork, 
  HeartPulse, 
  Scale, 
  Info, 
  Plus, 
  AlertTriangle, 
  ShieldCheck, 
  Calendar, 
  MapPin, 
  ArrowRight,
  TrendingUp,
  Award,
  Scissors,
  Palette,
  Edit3,
  Save,
  Check,
  FileText,
  Tag,
  Sparkles,
  QrCode,
} from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';
import { AnimalQRCodeModal } from './AnimalQRCodeModal';
import { currentStatusRecord, localDate } from '../utils/animalStatus';

interface AnimalDetailModalProps {
  animal: Animal | null;
  onClose: () => void;
  onRegisterProgeny: (parent: Animal) => void;
  onAddMedical: (animal: Animal) => void;
  onSelectAnimalByTag: (tag: string) => void;
  onAddAnimalHarvest?: (animal: Animal) => void;
  onEditAnimal?: (animal: Animal) => void;
}

export const AnimalDetailModal: React.FC<AnimalDetailModalProps> = ({
  animal,
  onClose,
  onRegisterProgeny,
  onAddMedical,
  onSelectAnimalByTag,
  onAddAnimalHarvest,
  onEditAnimal
}) => {
  const { 
    animals,
    updateAnimal,
    getProgenyForAnimal, 
    getMedicalRecordsForAnimal, 
    getAnimalHarvestsForAnimal,
    getPedigreeTree, 
    addWeightRecord, 
    getActiveWithdrawals 
  } = useFarm();

  const { hasQRCodeAccess, openSubscriptionModal } = useSubscription();
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);

  // Always bind to the latest version of this animal in farm context
  const currentAnimal = animals.find(a => a.id === animal?.id) || animal;

  const [activeTab, setActiveTab] = useState<'overview' | 'progeny' | 'pedigree' | 'medical' | 'weights' | 'wool' | 'photos'>('overview');
  const [newWeightInput, setNewWeightInput] = useState('');
  const [newWeightDate, setNewWeightDate] = useState(new Date().toISOString().split('T')[0]);
  const [showWeightForm, setShowWeightForm] = useState(false);

  // Inline Dossier Editing State
  const [isInlineEditing, setIsInlineEditing] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [editName, setEditName] = useState(currentAnimal?.name || '');
  const [editRegNum, setEditRegNum] = useState(currentAnimal?.registrationNumber || '');
  const [editScrapieTag, setEditScrapieTag] = useState(currentAnimal?.scrapieTag || '');
  const [editHorns, setEditHorns] = useState(currentAnimal?.hornsDescription || '');
  const [editAssoc, setEditAssoc] = useState(currentAnimal?.registeredAssociation || '');
  const [editPasture, setEditPasture] = useState(currentAnimal?.pasture || '');
  const [editStatus, setEditStatus] = useState<AnimalStatus>(currentAnimal?.status || 'Active');
  const [editStatusDate, setEditStatusDate] = useState('');
  const [editSaleAmount, setEditSaleAmount] = useState('');
  const [editSoldTo, setEditSoldTo] = useState('');
  const [historyEditIndex, setHistoryEditIndex] = useState<number | null>(null);
  const [historyStatus, setHistoryStatus] = useState<AnimalStatus>('Active');
  const [historyDate, setHistoryDate] = useState('');
  const [historySaleAmount, setHistorySaleAmount] = useState('');
  const [historySoldTo, setHistorySoldTo] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [editColor, setEditColor] = useState(currentAnimal?.colorMarkings || '');
  const [editNotes, setEditNotes] = useState(currentAnimal?.notes || '');

  // Keep form in sync when animal updates
  useEffect(() => {
    if (currentAnimal) {
      setEditName(currentAnimal.name || '');
      setEditRegNum(currentAnimal.registrationNumber || '');
      setEditScrapieTag(currentAnimal.scrapieTag || '');
      setEditHorns(currentAnimal.hornsDescription || '');
      setEditAssoc(currentAnimal.registeredAssociation || '');
      setEditPasture(currentAnimal.pasture || '');
      setEditStatus(currentAnimal.status || 'Active');
      const currentStatus = currentStatusRecord(currentAnimal);
      setEditStatusDate(currentStatus?.date ?? '');
      setEditSaleAmount(currentStatus?.saleAmount !== undefined ? String(currentStatus.saleAmount) : '');
      setEditSoldTo(currentStatus?.soldTo ?? '');
      setEditColor(currentAnimal.colorMarkings || '');
      setEditNotes(currentAnimal.notes || '');
    }
  }, [
    currentAnimal?.id,
    currentAnimal?.name,
    currentAnimal?.registrationNumber,
    currentAnimal?.scrapieTag,
    currentAnimal?.hornsDescription,
    currentAnimal?.registeredAssociation,
    currentAnimal?.pasture,
    currentAnimal?.status,
    currentAnimal?.statusHistory,
    currentAnimal?.colorMarkings,
    currentAnimal?.notes,
    isInlineEditing
  ]);

  useEffect(() => {
    setHistoryEditIndex(null);
    setStatusError(null);
    setIsInlineEditing(false);
  }, [currentAnimal?.id]);

  const handleSaveInline = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentAnimal) return;
    const amount = editSaleAmount.trim() ? Number(editSaleAmount) : undefined;
    if (editStatus === 'Sold' && amount !== undefined && (!Number.isFinite(amount) || amount < 0)) {
      setStatusError('Enter a valid sale amount of zero or more.');
      return;
    }
    updateAnimal(currentAnimal.id, {
      name: editName.trim(),
      registrationNumber: editRegNum.trim() || undefined,
      scrapieTag: editScrapieTag.trim(),
      hornsDescription: editHorns.trim() || undefined,
      registeredAssociation: editAssoc.trim() || undefined,
      pasture: editPasture.trim() || undefined,
      status: editStatus,
      colorMarkings: editColor.trim() || undefined,
      notes: editNotes.trim() || undefined
    }, {
      date: editStatusDate,
      ...(editStatus === 'Sold' && amount !== undefined ? { saleAmount: amount } : {}),
      ...(editStatus === 'Sold' && editSoldTo.trim() ? { soldTo: editSoldTo.trim() } : {}),
    });
    setStatusError(null);
    setSaveSuccess(true);
    setIsInlineEditing(false);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  if (!animal || !currentAnimal) return null;

  const saveHistoryEntry = (index: number) => {
    const history = currentAnimal.statusHistory;
    if (!history || !history[index]) return;
    const amount = historySaleAmount.trim() ? Number(historySaleAmount) : undefined;
    if (historyStatus === 'Sold' && amount !== undefined && (!Number.isFinite(amount) || amount < 0)) {
      setStatusError('Enter a valid sale amount of zero or more.');
      return;
    }
    const updatedHistory = history.map((entry, entryIndex) => entryIndex === index ? {
      status: historyStatus,
      date: historyDate,
      ...(historyStatus === 'Sold' && amount !== undefined ? { saleAmount: amount } : {}),
      ...(historyStatus === 'Sold' && historySoldTo.trim() ? { soldTo: historySoldTo.trim() } : {}),
    } : entry);
    const isCurrent = index === history.length - 1 && history[index].status === currentAnimal.status;
    updateAnimal(currentAnimal.id, {
      statusHistory: updatedHistory,
      ...(isCurrent ? { status: historyStatus } : {}),
    });
    setStatusError(null);
    setHistoryEditIndex(null);
  };

  const progenyList = getProgenyForAnimal(animal.tagNumber);
  const medicalRecords = getMedicalRecordsForAnimal(animal.tagNumber);
  const woolHarvests = getAnimalHarvestsForAnimal(animal.tagNumber);
  const pedigree = getPedigreeTree(animal);
  const activeWithdrawals = getActiveWithdrawals().filter(m => m.animalTag === animal.tagNumber);

  // Calculate age
  const calculateAge = (dob: string) => {
    if (!dob) return 'Unknown';
    const birth = new Date(dob);
    const now = new Date();
    const diffMonths = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
    if (diffMonths < 1) return 'Newborn';
    if (diffMonths < 12) return `${diffMonths} months`;
    const years = Math.floor(diffMonths / 12);
    const remMonths = diffMonths % 12;
    return remMonths > 0 ? `${years} years, ${remMonths} months` : `${years} years`;
  };

  const handleAddWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(newWeightInput);
    if (isNaN(val) || val <= 0) return;
    addWeightRecord(animal.id, val, newWeightDate);
    setNewWeightInput('');
    setShowWeightForm(false);
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-stone-900/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="relative my-auto bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/70 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-stone-500 mb-1">
              <span className="font-semibold text-emerald-900">{speciesLabel(currentAnimal.species)}</span>
              <span aria-hidden="true">·</span>
              <span>{currentAnimal.breed}</span>
              <span aria-hidden="true">·</span>
              <span>{currentAnimal.sex}</span>
              <span aria-hidden="true">·</span>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                currentAnimal.status === 'Active' ? 'bg-emerald-100 text-emerald-800' :
                currentAnimal.status === 'Quarantined' ? 'bg-rose-100 text-rose-800' :
                'bg-stone-200 text-stone-700'
              }`}>{currentAnimal.status}</span>
            </div>
            <div className="flex items-baseline gap-3">
              <h2 className="text-xl font-bold text-stone-900 tracking-tight font-mono">
                {currentAnimal.tagNumber}
              </h2>
              {currentAnimal.name && (
                <span className="text-lg font-medium text-stone-700">
                  "{currentAnimal.name}"
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {saveSuccess && (
              <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-md animate-in fade-in">
                <Check className="w-3.5 h-3.5" />
                <span>Saved</span>
              </span>
            )}
            <button
              onClick={() => {
                if (!hasQRCodeAccess) {
                  openSubscriptionModal();
                  return;
                }
                setIsQRModalOpen(true);
              }}
              className="px-3 py-1.5 text-xs font-semibold text-purple-900 bg-purple-100 hover:bg-purple-200 border border-purple-200 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
              title="Print or View QR Ear Tag"
            >
              <QrCode className="w-3.5 h-3.5 text-purple-800" />
              <span>QR Tag</span>
            </button>
            <button
              onClick={() => {
                if (onEditAnimal) {
                  onEditAnimal(currentAnimal);
                } else {
                  setIsInlineEditing(prev => !prev);
                  setActiveTab('overview');
                }
              }}
              className="px-3 py-1.5 text-xs font-semibold text-purple-950 bg-yellow-400 hover:bg-yellow-300 border border-yellow-500 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
              title="Edit Animal Dossier"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Dossier</span>
            </button>
            <button
              onClick={() => onRegisterProgeny(currentAnimal)}
              className="hidden sm:flex px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg transition-colors items-center gap-1.5"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Register Offspring</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/50 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Withdrawal warning banner if this animal has active withdrawal hold */}
        {activeWithdrawals.length > 0 && (
          <div className="bg-rose-50 border-b border-rose-200 px-5 py-2.5 flex items-center justify-between text-xs text-rose-900">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                Active Medical Withdrawal Hold: {activeWithdrawals[0].title} (Hold until {activeWithdrawals[0].withdrawalEndDate})
              </span>
            </div>
            <span className="font-mono text-[11px] text-rose-700 font-semibold">NOT SAFE FOR HARVEST</span>
          </div>
        )}

        {/* Isolation Quarantine Banner */}
        {currentAnimal.status === 'Quarantined' && (
          <div className="bg-rose-100/90 border-b border-rose-300 px-5 py-2.5 flex items-center justify-between text-xs text-rose-950">
            <div className="flex items-center gap-2 font-bold">
              <HeartPulse className="w-4 h-4 text-rose-700 shrink-0 animate-pulse" />
              <span>
                Animal in Isolation: Location Spot <strong className="text-rose-950 font-extrabold">{currentAnimal.pasture || 'Barn Sick Bay Pen 1'}</strong>
              </span>
            </div>
            <span className="font-mono text-[11px] text-white bg-rose-800 font-bold px-2 py-0.5 rounded">
              QUARANTINE ACTIVE
            </span>
          </div>
        )}

        {/* Quick Identity Stat Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-white border-b border-stone-200 text-xs">
          <div>
            <div className="text-stone-400">Date of Birth / Age</div>
            <div className="font-medium text-stone-800 mt-0.5">
              {currentAnimal.dateOfBirth} <span className="text-stone-400 font-mono">({calculateAge(currentAnimal.dateOfBirth)})</span>
            </div>
          </div>

          <div>
            <div className="text-stone-400">Current Pasture / Location</div>
            <div className="font-medium text-stone-800 mt-0.5 truncate">
              {currentAnimal.pasture || 'Not assigned'}
            </div>
          </div>

          <div>
            <div className="text-stone-400">Current Weight</div>
            <div className="font-mono font-semibold text-stone-900 mt-0.5">
              {currentAnimal.currentWeightLbs ? `${currentAnimal.currentWeightLbs.toLocaleString()} lbs` : 'Not recorded'}
            </div>
          </div>

          <div>
            <div className="text-stone-400">Lineage Status</div>
            <div className="font-medium text-stone-800 mt-0.5">
              {progenyList.length} Progeny Offspring
            </div>
          </div>
        </div>

        {/* Extended Identification & Physical Attributes Banner */}
        {(currentAnimal.registrationNumber || currentAnimal.registeredAssociation || currentAnimal.hornsDescription || currentAnimal.colorMarkings || (currentAnimal.species === 'Sheep' && currentAnimal.scrapieTag)) && (
          <div className="px-5 py-2.5 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            {currentAnimal.species === 'Sheep' && currentAnimal.scrapieTag && (
              <div><span className="text-stone-400 font-medium">Scrapie tag:</span> <span className="font-semibold">{currentAnimal.scrapieTag}</span></div>
            )}
            {currentAnimal.registrationNumber && (
              <div className="flex items-center gap-1.5">
                <span className="text-stone-400 font-medium">Registration #:</span>
                <span className="font-mono font-bold text-purple-950 bg-purple-100 px-2 py-0.5 rounded border border-purple-200">
                  {currentAnimal.registrationNumber}
                </span>
              </div>
            )}
            {currentAnimal.registeredAssociation && (
              <div className="flex items-center gap-1.5">
                <span className="text-stone-400 font-medium">Registry:</span>
                <span className="font-semibold text-stone-800">{currentAnimal.registeredAssociation}</span>
              </div>
            )}
            {currentAnimal.hornsDescription && (
              <div className="flex items-center gap-1.5">
                <span className="text-stone-400 font-medium">Horns:</span>
                <span className="font-semibold text-stone-800 bg-stone-200/70 px-2 py-0.5 rounded border border-stone-300">
                  {currentAnimal.hornsDescription}
                </span>
              </div>
            )}
            {currentAnimal.colorMarkings && (
              <div className="flex items-center gap-1.5">
                <span className="text-stone-400 font-medium">Markings:</span>
                <span className="text-stone-700">{currentAnimal.colorMarkings}</span>
              </div>
            )}
          </div>
        )}

        {/* Modal Tab Controls */}
        <div className="flex h-[54px] min-h-[54px] shrink-0 items-center gap-1 px-5 py-2 border-b border-stone-200 bg-stone-50/40 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'overview'
                ? 'border-purple-900 text-purple-950 font-bold'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Profile & Notes</span>
          </button>
          <button
            onClick={() => setActiveTab('progeny')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'progeny'
                ? 'border-emerald-800 text-emerald-950 font-bold'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            Progeny Offspring ({progenyList.length})
          </button>
          <button
            onClick={() => setActiveTab('pedigree')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'pedigree'
                ? 'border-emerald-800 text-emerald-950 font-bold'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            Family Pedigree Tree
          </button>
          <button
            onClick={() => setActiveTab('medical')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'medical'
                ? 'border-emerald-800 text-emerald-950 font-bold'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            Medical History ({medicalRecords.length})
          </button>
          <button
            onClick={() => setActiveTab('weights')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'weights'
                ? 'border-emerald-800 text-emerald-950 font-bold'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            Weight & Growth ({animal.weights?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('wool')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'wool'
                ? 'border-amber-800 text-amber-950 font-bold'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Animal Harvest & Wool ({woolHarvests.length})</span>
          </button>
        </div>

        {/* Tab Content Body (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-5">
          
          {/* TAB 0: DOSSIER PROFILE, NOTES & INLINE EDITING */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Header inside overview tab with mode toggle */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-200">
                <div>
                  <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                    <span>Animal Dossier Profile & Records</span>
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                      currentAnimal.status === 'Active' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                      currentAnimal.status === 'Quarantined' ? 'bg-rose-50 text-rose-800 border-rose-200' :
                      'bg-stone-100 text-stone-700 border-stone-200'
                    }`}>
                      {currentAnimal.status}
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Complete registration identity, phenotypic horn traits, physical markers, and ongoing dossier notes.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {onEditAnimal && (
                    <button
                      onClick={() => onEditAnimal(currentAnimal)}
                      className="px-3 py-1.5 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors flex items-center gap-1.5"
                      title="Open full 20+ field editing form"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-900" />
                      <span>Full Form Editor</span>
                    </button>
                  )}
                  <button
                    onClick={() => setIsInlineEditing(!isInlineEditing)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 ${
                      isInlineEditing
                        ? 'bg-stone-200 text-stone-800'
                        : 'bg-yellow-400 text-purple-950 hover:bg-yellow-300 border border-yellow-500 shadow-2xs'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isInlineEditing ? 'Cancel Quick Edit' : 'Quick Edit Dossier'}</span>
                  </button>
                </div>
              </div>

              {/* If Inline Editing Mode is Active */}
              {isInlineEditing ? (
                <form onSubmit={handleSaveInline} className="bg-stone-50 border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4 text-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <span className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                      <Edit3 className="w-4 h-4 text-purple-900" />
                      <span>Edit Animal Dossier Details</span>
                    </span>
                    <span className="text-[11px] text-stone-500 font-mono">Ear Tag #{currentAnimal.tagNumber}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">Animal Name</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="e.g. Bessie, Kingmaker, 401..."
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-800"
                      />
                    </div>

                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">Status</label>
                      <select
                        value={editStatus}
                        onChange={(e) => {
                          const nextStatus = e.target.value as AnimalStatus;
                          const saved = nextStatus === currentAnimal.status ? currentStatusRecord(currentAnimal) : undefined;
                          setEditStatus(nextStatus);
                          setEditStatusDate(saved?.date ?? (nextStatus === currentAnimal.status ? '' : localDate()));
                          setEditSaleAmount(saved?.saleAmount !== undefined ? String(saved.saleAmount) : '');
                          setEditSoldTo(saved?.soldTo ?? '');
                        }}
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-800 font-medium"
                      >
                        <option value="Active">Active</option>
                        <option value="Quarantined">Quarantined</option>
                        <option value="Nursing">Nursing</option>
                        <option value="Cull">Cull</option>
                        <option value="Sold">Sold</option>
                        <option value="Deceased">Deceased</option>
                      </select>
                    </div>

                    <label className="block text-stone-700 font-semibold">
                      Status Date (optional)
                      <input type="date" value={editStatusDate} onChange={(e) => setEditStatusDate(e.target.value)}
                        className="mt-1 w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-stone-900" />
                    </label>
                    {currentAnimal.species === 'Sheep' && (
                      <label className="block text-stone-700 font-semibold">
                        Scrapie Tag Number (optional)
                        <input type="text" value={editScrapieTag} onChange={(e) => setEditScrapieTag(e.target.value)}
                          className="mt-1 w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-stone-900" />
                      </label>
                    )}
                    {editStatus === 'Sold' && <>
                      <label className="block text-stone-700 font-semibold">
                        Sale Amount ($, optional)
                        <input type="number" min="0" step="0.01" value={editSaleAmount} onChange={(e) => setEditSaleAmount(e.target.value)}
                          className="mt-1 w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-stone-900" />
                      </label>
                      <label className="block text-stone-700 font-semibold">
                        Sold To (optional)
                        <input type="text" value={editSoldTo} onChange={(e) => setEditSoldTo(e.target.value)}
                          className="mt-1 w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-stone-900" />
                      </label>
                    </>}
                    {statusError && <p role="alert" className="text-rose-700">{statusError}</p>}

                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">
                        Registration Number <span className="font-normal text-stone-400">(Alpha-numeric / Numeric)</span>
                      </label>
                      <input
                        type="text"
                        value={editRegNum}
                        onChange={(e) => setEditRegNum(e.target.value)}
                        placeholder="e.g. AAA-2019401 or 982310"
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs font-mono font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-800"
                      />
                    </div>

                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">
                        Horn Status / Description
                      </label>
                      <input
                        type="text"
                        value={editHorns}
                        onChange={(e) => setEditHorns(e.target.value)}
                        placeholder="e.g. Polled, Horned, Dehorned, Scurs..."
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-800"
                      />
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {['Polled', 'Horned', 'Dehorned', 'Scurs', 'Tipped'].map(p => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setEditHorns(p)}
                            className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                              editHorns === p
                                ? 'bg-purple-900 text-yellow-300 border-purple-950 font-bold'
                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">Breed Registry / Association</label>
                      <input
                        type="text"
                        value={editAssoc}
                        onChange={(e) => setEditAssoc(e.target.value)}
                        placeholder="e.g. American Angus Association"
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-800"
                      />
                    </div>

                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">Pasture / Location</label>
                      <input
                        type="text"
                        value={editPasture}
                        onChange={(e) => setEditPasture(e.target.value)}
                        placeholder="e.g. North Pasture 1, Barn B..."
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-800"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-stone-700 font-semibold mb-1">Color & Markings</label>
                      <input
                        type="text"
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value)}
                        placeholder="e.g. Solid black, white blaze on forehead"
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-800"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-stone-700 font-semibold mb-1">
                        Dossier Notes & Observations
                      </label>
                      <textarea
                        rows={3}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Record health, temperament, calving history, breeding observations..."
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-800"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-200">
                    <button
                      type="button"
                      onClick={() => setIsInlineEditing(false)}
                      className="px-3.5 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-lg hover:bg-stone-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Dossier Changes</span>
                    </button>
                  </div>
                </form>
              ) : (
                /* View Mode */
                <div className="space-y-4">
                  {/* Grid of Profile Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 bg-stone-50/80 border border-stone-200 rounded-xl space-y-1">
                      <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Registration</div>
                      <div className="font-mono font-bold text-sm text-purple-950">
                        {currentAnimal.registrationNumber ? (
                          <span className="bg-purple-100 text-purple-950 px-2 py-0.5 rounded border border-purple-200 inline-block">
                            {currentAnimal.registrationNumber}
                          </span>
                        ) : (
                          <span className="text-stone-400 font-normal text-xs">Unregistered</span>
                        )}
                      </div>
                      <div className="text-xs text-stone-600 truncate">
                        {currentAnimal.registeredAssociation || 'No association recorded'}
                      </div>
                    </div>

                    <div className="p-3.5 bg-stone-50/80 border border-stone-200 rounded-xl space-y-1">
                      <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Horn Trait</div>
                      <div className="font-semibold text-sm text-stone-900">
                        {currentAnimal.hornsDescription ? (
                          <span className="bg-stone-200/80 text-stone-800 px-2 py-0.5 rounded border border-stone-300 inline-block text-xs font-bold">
                            {currentAnimal.hornsDescription}
                          </span>
                        ) : (
                          <span className="text-stone-400 font-normal text-xs">Not recorded</span>
                        )}
                      </div>
                      <div className="text-xs text-stone-500">
                        {currentAnimal.hornsDescription?.toLowerCase().includes('polled') ? 'Naturally Polled (Hornless)' : 'Phenotypic expression'}
                      </div>
                    </div>

                    <div className="p-3.5 bg-stone-50/80 border border-stone-200 rounded-xl space-y-1">
                      <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Color & Markings</div>
                      <div className="font-medium text-xs text-stone-900 line-clamp-2">
                        {currentAnimal.colorMarkings || <span className="text-stone-400">Standard breed coat</span>}
                      </div>
                    </div>
                  </div>

                  {/* Lineage & Parentage Card */}
                  <div className="p-4 bg-white border border-stone-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold text-stone-800">Pedigree Lineage Parents</span>
                      <button
                        onClick={() => setActiveTab('pedigree')}
                        className="text-xs font-medium text-emerald-800 hover:underline flex items-center gap-1"
                      >
                        <span>View Family Tree</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-2.5 bg-stone-50 rounded-lg flex items-center justify-between">
                        <div>
                          <span className="text-stone-400 block text-[10px]">Sire (Father)</span>
                          {currentAnimal.sireTag ? (
                            <button
                              onClick={() => onSelectAnimalByTag(currentAnimal.sireTag!)}
                              className="font-mono font-bold text-emerald-900 hover:underline"
                            >
                              {currentAnimal.sireTag} {currentAnimal.sireName ? `(${currentAnimal.sireName})` : ''}
                            </button>
                          ) : (
                            <span className="text-stone-500 font-mono">Foundation Sire</span>
                          )}
                        </div>
                      </div>

                      <div className="p-2.5 bg-stone-50 rounded-lg flex items-center justify-between">
                        <div>
                          <span className="text-stone-400 block text-[10px]">Dam (Mother)</span>
                          {currentAnimal.damTag ? (
                            <button
                              onClick={() => onSelectAnimalByTag(currentAnimal.damTag!)}
                              className="font-mono font-bold text-emerald-900 hover:underline"
                            >
                              {currentAnimal.damTag} {currentAnimal.damName ? `(${currentAnimal.damName})` : ''}
                            </button>
                          ) : (
                            <span className="text-stone-500 font-mono">Foundation Dam</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Animal Dossier Notes Card */}
                  <div className="p-4 bg-amber-50/40 border border-amber-200/80 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                        <FileText className="w-4 h-4 text-amber-800" />
                        <span>Dossier Field Notes & Observations</span>
                      </div>
                      <button
                        onClick={() => setIsInlineEditing(true)}
                        className="text-xs font-semibold text-amber-900 hover:underline flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit Notes</span>
                      </button>
                    </div>
                    <p className="text-xs text-stone-700 whitespace-pre-wrap leading-relaxed bg-white/70 p-3 rounded-lg border border-amber-200/50">
                      {currentAnimal.notes || 'No specific notes recorded for this animal dossier yet. Click "Edit Notes" to record temperament, breeding remarks, or veterinary observations.'}
                    </p>
                  </div>
                </div>
              )}
              <section className="p-4 bg-white border border-stone-200 rounded-xl space-y-3">
                <h4 className="text-xs font-bold text-stone-900">Status History</h4>
                {!currentStatusRecord(currentAnimal) && (
                  <p className="text-xs text-stone-500">Current status: {currentAnimal.status}. No status date has been recorded.</p>
                )}
                {currentAnimal.statusHistory?.map((entry, index) => (
                  <div key={index} className="p-3 bg-stone-50 rounded-lg text-xs space-y-2">
                    {historyEditIndex === index ? (
                      <form onSubmit={(event) => { event.preventDefault(); saveHistoryEntry(index); }} className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <label>Status
                            <select value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value as AnimalStatus)}
                              className="mt-1 w-full px-2 py-2 bg-white border border-stone-300 rounded">
                              {(['Active', 'Nursing', 'Quarantined', 'Sold', 'Cull', 'Deceased'] as AnimalStatus[]).map((value) =>
                                <option key={value} value={value}>{value}</option>)}
                            </select>
                          </label>
                          <label>Status Date
                            <input type="date" value={historyDate} onChange={(event) => setHistoryDate(event.target.value)}
                              className="mt-1 w-full px-2 py-2 bg-white border border-stone-300 rounded" />
                          </label>
                          {historyStatus === 'Sold' && <>
                            <label>Sale Amount ($)
                              <input type="number" min="0" step="0.01" value={historySaleAmount} onChange={(event) => setHistorySaleAmount(event.target.value)}
                                className="mt-1 w-full px-2 py-2 bg-white border border-stone-300 rounded" />
                            </label>
                            <label>Sold To
                              <input type="text" value={historySoldTo} onChange={(event) => setHistorySoldTo(event.target.value)}
                                className="mt-1 w-full px-2 py-2 bg-white border border-stone-300 rounded" />
                            </label>
                          </>}
                        </div>
                        {statusError && <p role="alert" className="text-rose-700">{statusError}</p>}
                        <div className="flex gap-2">
                          <button type="submit" className="px-3 py-1.5 bg-emerald-800 text-white rounded">Save</button>
                          <button type="button" onClick={() => { setHistoryEditIndex(null); setStatusError(null); }}
                            className="px-3 py-1.5 bg-stone-200 rounded">Cancel</button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <strong>{entry.status}</strong> · {entry.date || 'Date not recorded'}
                          {entry.status === 'Sold' && entry.saleAmount !== undefined && (
                            <span> · {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(entry.saleAmount)}</span>
                          )}
                          {entry.status === 'Sold' && entry.soldTo && <span> · Sold to {entry.soldTo}</span>}
                        </div>
                        <button type="button" onClick={() => {
                          setHistoryEditIndex(index);
                          setHistoryStatus(entry.status);
                          setHistoryDate(entry.date);
                          setHistorySaleAmount(entry.saleAmount !== undefined ? String(entry.saleAmount) : '');
                          setHistorySoldTo(entry.soldTo ?? '');
                          setStatusError(null);
                        }} className="text-purple-800 font-semibold">Edit</button>
                      </div>
                    )}
                  </div>
                ))}
              </section>
            </div>
          )}

          {/* TAB 1: PROGENY OFFSPRING */}
          {activeTab === 'progeny' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Progeny Offspring Registry
                  </h3>
                  <p className="text-xs text-stone-500">
                    All calves, lambs, or piglets sired or birthed by {currentAnimal.name || currentAnimal.tagNumber}.
                  </p>
                </div>
                <button
                  onClick={() => onRegisterProgeny(currentAnimal)}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Register New Offspring</span>
                </button>
              </div>

              {progenyList.length > 0 ? (
                <div className="border border-stone-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-600">
                        <th className="py-2.5 px-3 font-semibold">Offspring Tag</th>
                        <th className="py-2.5 px-3 font-semibold">Name</th>
                        <th className="py-2.5 px-3 font-semibold">Registration #</th>
                        <th className="py-2.5 px-3 font-semibold">Horn Status</th>
                        <th className="py-2.5 px-3 font-semibold">Sex</th>
                        <th className="py-2.5 px-3 font-semibold">Date of Birth</th>
                        <th className="py-2.5 px-3 font-semibold">Other Parent (Dam/Sire)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Birth Wt</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Current Wt</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {progenyList.map(prog => {
                        const otherParentTag = currentAnimal.sex === 'Female' ? prog.sireTag : prog.damTag;
                        const otherParentName = currentAnimal.sex === 'Female' ? prog.sireName : prog.damName;

                        return (
                          <tr key={prog.id} className="hover:bg-stone-50 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-semibold text-emerald-900">
                              {prog.tagNumber}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-stone-900">
                              {prog.name || 'Unnamed'}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {prog.registrationNumber ? (
                                <span className="font-mono font-bold text-xs text-purple-950 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                  {prog.registrationNumber}
                                </span>
                              ) : (
                                <span className="text-stone-300 font-mono text-xs">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {prog.hornsDescription ? (
                                <span className="text-[11px] font-semibold text-stone-700 bg-stone-100 px-2 py-0.5 rounded border border-stone-200">
                                  {prog.hornsDescription}
                                </span>
                              ) : (
                                <span className="text-stone-300 text-xs">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-stone-600">
                              {prog.sex}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-stone-600">
                              {prog.dateOfBirth}
                            </td>
                            <td className="py-2.5 px-3 text-stone-600">
                              {otherParentTag ? (
                                <button
                                  onClick={() => onSelectAnimalByTag(otherParentTag)}
                                  className="font-mono text-emerald-800 hover:underline"
                                >
                                  {otherParentTag} {otherParentName ? `(${otherParentName})` : ''}
                                </button>
                              ) : (
                                <span className="text-stone-400">Unrecorded</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-stone-700">
                              {prog.birthWeightLbs ? `${prog.birthWeightLbs} lbs` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-stone-900">
                              {prog.currentWeightLbs ? `${prog.currentWeightLbs} lbs` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                onClick={() => onSelectAnimalByTag(prog.tagNumber)}
                                className="text-xs text-emerald-800 hover:underline font-medium"
                              >
                                View Dossier
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 border border-dashed border-stone-200 rounded-lg text-center">
                  <p className="text-xs text-stone-500">No progeny offspring registered for this animal yet.</p>
                  <button
                    onClick={() => onRegisterProgeny(currentAnimal)}
                    className="mt-3 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 rounded-md hover:bg-emerald-100 transition-colors"
                  >
                    Log First Offspring
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PEDIGREE TREE VISUALIZER */}
          {activeTab === 'pedigree' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    3-Generation Pedigree Lineage Tree
                  </h3>
                  <p className="text-xs text-stone-500">
                    Explore ancestral bloodlines including Sire, Dam, and Grandparent lineage.
                  </p>
                </div>
              </div>

              {/* Pedigree Visual Chart */}
              <div className="border border-stone-200 rounded-lg p-4 bg-stone-50/50 space-y-6 overflow-x-auto">
                <div className="min-w-[650px] grid grid-cols-3 gap-6 items-center">
                  
                  {/* Generation 3: Grandparents */}
                  <div className="space-y-3">
                    <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-2">
                      Grandparents
                    </div>
                    
                    {/* Paternal Grandsire */}
                    <div className="p-2.5 bg-white border border-stone-200 rounded-md text-xs">
                      <div className="text-[10px] text-stone-400">Paternal Grandsire</div>
                      <div className="font-mono font-semibold text-stone-900 truncate">
                        {animal.paternalGrandSire || pedigree.sire?.sire?.tag || 'Unrecorded'}
                      </div>
                    </div>

                    {/* Paternal Granddam */}
                    <div className="p-2.5 bg-white border border-stone-200 rounded-md text-xs">
                      <div className="text-[10px] text-stone-400">Paternal Granddam</div>
                      <div className="font-mono font-semibold text-stone-900 truncate">
                        {animal.paternalGrandDam || pedigree.sire?.dam?.tag || 'Unrecorded'}
                      </div>
                    </div>

                    <div className="border-t border-stone-200 my-2" />

                    {/* Maternal Grandsire */}
                    <div className="p-2.5 bg-white border border-stone-200 rounded-md text-xs">
                      <div className="text-[10px] text-stone-400">Maternal Grandsire</div>
                      <div className="font-mono font-semibold text-stone-900 truncate">
                        {animal.maternalGrandSire || pedigree.dam?.sire?.tag || 'Unrecorded'}
                      </div>
                    </div>

                    {/* Maternal Granddam */}
                    <div className="p-2.5 bg-white border border-stone-200 rounded-md text-xs">
                      <div className="text-[10px] text-stone-400">Maternal Granddam</div>
                      <div className="font-mono font-semibold text-stone-900 truncate">
                        {animal.maternalGrandDam || pedigree.dam?.dam?.tag || 'Unrecorded'}
                      </div>
                    </div>
                  </div>

                  {/* Generation 2: Parents (Sire & Dam) */}
                  <div className="space-y-8">
                    <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-2">
                      Parents
                    </div>

                    {/* Sire */}
                    {(() => {
                      const matchedSire = animals.find(a => a.tagNumber.toUpperCase() === (currentAnimal.sireTag || '').toUpperCase());
                      return (
                        <div className="p-3 bg-white border border-stone-200 rounded-lg text-xs shadow-2xs">
                          <div className="text-[10px] font-semibold text-emerald-800">Sire (Father)</div>
                          <div className="font-mono font-bold text-stone-900 mt-0.5">
                            {currentAnimal.sireTag ? (
                              <button
                                onClick={() => onSelectAnimalByTag(currentAnimal.sireTag!)}
                                className="text-emerald-900 hover:underline"
                              >
                                {currentAnimal.sireTag} {currentAnimal.sireName ? `— ${currentAnimal.sireName}` : ''}
                              </button>
                            ) : (
                              'Foundation Sire'
                            )}
                          </div>
                          <div className="text-stone-500 text-[11px] mt-0.5">{currentAnimal.breed}</div>
                          {(matchedSire?.registrationNumber || matchedSire?.hornsDescription) && (
                            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
                              {matchedSire.registrationNumber && (
                                <span className="bg-purple-50 text-purple-900 border border-purple-200 px-1.5 py-0.5 rounded font-mono font-bold">
                                  Reg: {matchedSire.registrationNumber}
                                </span>
                              )}
                              {matchedSire.hornsDescription && (
                                <span className="bg-stone-100 text-stone-700 border border-stone-200 px-1.5 py-0.5 rounded font-medium">
                                  {matchedSire.hornsDescription}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Dam */}
                    {(() => {
                      const matchedDam = animals.find(a => a.tagNumber.toUpperCase() === (currentAnimal.damTag || '').toUpperCase());
                      return (
                        <div className="p-3 bg-white border border-stone-200 rounded-lg text-xs shadow-2xs">
                          <div className="text-[10px] font-semibold text-emerald-800">Dam (Mother)</div>
                          <div className="font-mono font-bold text-stone-900 mt-0.5">
                            {currentAnimal.damTag ? (
                              <button
                                onClick={() => onSelectAnimalByTag(currentAnimal.damTag!)}
                                className="text-emerald-900 hover:underline"
                              >
                                {currentAnimal.damTag} {currentAnimal.damName ? `— ${currentAnimal.damName}` : ''}
                              </button>
                            ) : (
                              'Foundation Dam'
                            )}
                          </div>
                          <div className="text-stone-500 text-[11px] mt-0.5">{currentAnimal.breed}</div>
                          {(matchedDam?.registrationNumber || matchedDam?.hornsDescription) && (
                            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
                              {matchedDam.registrationNumber && (
                                <span className="bg-purple-50 text-purple-900 border border-purple-200 px-1.5 py-0.5 rounded font-mono font-bold">
                                  Reg: {matchedDam.registrationNumber}
                                </span>
                              )}
                              {matchedDam.hornsDescription && (
                                <span className="bg-stone-100 text-stone-700 border border-stone-200 px-1.5 py-0.5 rounded font-medium">
                                  {matchedDam.hornsDescription}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Generation 1: Target Animal (Center Focus) */}
                  <div>
                    <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-2">
                      Target Animal
                    </div>
                    <div className="p-4 bg-emerald-900 text-white rounded-lg shadow-md">
                      <div className="text-[10px] text-emerald-300 font-semibold uppercase tracking-wider">
                        Subject Node
                      </div>
                      <div className="text-lg font-bold font-mono mt-1">
                        {currentAnimal.tagNumber}
                      </div>
                      <div className="text-sm font-medium text-emerald-100">
                        {currentAnimal.name}
                      </div>
                      <div className="text-xs text-emerald-200 mt-1">
                        {currentAnimal.breed} · {currentAnimal.sex}
                      </div>
                      {(currentAnimal.registrationNumber || currentAnimal.hornsDescription) && (
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                          {currentAnimal.registrationNumber && (
                            <span className="bg-emerald-950/80 text-amber-300 border border-emerald-700/80 px-2 py-0.5 rounded font-mono font-bold">
                              Reg: {currentAnimal.registrationNumber}
                            </span>
                          )}
                          {currentAnimal.hornsDescription && (
                            <span className="bg-emerald-800/80 text-emerald-100 border border-emerald-700 px-2 py-0.5 rounded font-medium">
                              {currentAnimal.hornsDescription}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="mt-3 pt-2 border-t border-emerald-800/80 text-[11px] text-emerald-300 font-mono">
                        Born: {currentAnimal.dateOfBirth}
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MEDICAL HISTORY */}
          {activeTab === 'medical' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Medical & Veterinary Treatment Ledger
                  </h3>
                  <p className="text-xs text-stone-500">
                    Vaccinations, medications, dewormings, withdrawal periods, and booster schedules.
                  </p>
                </div>
                <button
                  onClick={() => onAddMedical(animal)}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Treatment</span>
                </button>
              </div>

              {medicalRecords.length > 0 ? (
                <div className="border border-stone-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-600">
                        <th className="py-2.5 px-3 font-semibold">Date</th>
                        <th className="py-2.5 px-3 font-semibold">Record Type</th>
                        <th className="py-2.5 px-3 font-semibold">Product / Treatment</th>
                        <th className="py-2.5 px-3 font-semibold">Dosage & Route</th>
                        <th className="py-2.5 px-3 font-semibold">Administered By</th>
                        <th className="py-2.5 px-3 font-semibold">Withdrawal</th>
                        <th className="py-2.5 px-3 font-semibold">Next Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {medicalRecords.map(med => {
                        const isUnderWithdrawal = med.withdrawalEndDate && med.withdrawalEndDate >= new Date().toISOString().split('T')[0];
                        return (
                          <tr key={med.id} className="hover:bg-stone-50 transition-colors">
                            <td className="py-2.5 px-3 font-mono text-stone-800 whitespace-nowrap">
                              {med.date}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-stone-800 whitespace-nowrap">
                              {med.type}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-stone-900">{med.title}</div>
                              {med.notes && (
                                <div className="text-[11px] text-stone-500 mt-0.5 line-clamp-1">{med.notes}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-stone-600 font-mono text-[11px]">
                              {med.dosage || 'Standard'}
                            </td>
                            <td className="py-2.5 px-3 text-stone-600">
                              {med.administeredBy}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {med.withdrawalDays > 0 ? (
                                <div className={isUnderWithdrawal ? 'text-rose-600 font-semibold' : 'text-stone-500'}>
                                  <span>{med.withdrawalDays}d</span>
                                  {med.withdrawalEndDate && (
                                    <span className="font-mono text-[10px] ml-1">
                                      ({med.withdrawalEndDate})
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-stone-400">0 days</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-stone-600 whitespace-nowrap">
                              {med.nextDueDate || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 border border-dashed border-stone-200 rounded-lg text-center">
                  <p className="text-xs text-stone-500">No medical records on file for this animal.</p>
                  <button
                    onClick={() => onAddMedical(animal)}
                    className="mt-3 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 rounded-md hover:bg-emerald-100 transition-colors"
                  >
                    Log First Treatment
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: WEIGHTS & GROWTH PROGRESSION */}
          {activeTab === 'weights' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Weight History & Daily Gain
                  </h3>
                  <p className="text-xs text-stone-500">
                    Monitor scale weigh-ins and growth performance.
                  </p>
                </div>
                <button
                  onClick={() => setShowWeightForm(prev => !prev)}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showWeightForm ? 'Cancel' : 'Log New Weight'}</span>
                </button>
              </div>

              {/* Weight Entry Form */}
              {showWeightForm && (
                <form onSubmit={handleAddWeight} className="p-3 bg-stone-50 border border-stone-200 rounded-lg flex items-end gap-3 text-xs">
                  <div>
                    <label className="block text-stone-500 mb-1">Date</label>
                    <input
                      type="date"
                      value={newWeightDate}
                      onChange={(e) => setNewWeightDate(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-stone-200 rounded text-xs text-stone-800 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-stone-500 mb-1">Scale Weight (lbs)</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="e.g. 1250"
                      value={newWeightInput}
                      onChange={(e) => setNewWeightInput(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-stone-200 rounded text-xs text-stone-800 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded transition-colors"
                  >
                    Save Weigh-In
                  </button>
                </form>
              )}

              {/* Weights Table */}
              {animal.weights && animal.weights.length > 0 ? (
                <div className="border border-stone-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-600">
                        <th className="py-2.5 px-3 font-semibold">Weigh-in Date</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Scale Weight (lbs)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Change from Prior</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 font-mono">
                      {animal.weights.map((w, index) => {
                        const prior = index > 0 ? animal.weights![index - 1] : null;
                        const diff = prior ? w.weightLbs - prior.weightLbs : null;

                        return (
                          <tr key={w.id} className="hover:bg-stone-50">
                            <td className="py-2.5 px-3 text-stone-700">{w.date}</td>
                            <td className="py-2.5 px-3 text-right font-bold text-stone-900">{w.weightLbs.toLocaleString()} lbs</td>
                            <td className="py-2.5 px-3 text-right text-stone-600">
                              {diff !== null ? (
                                <span className={diff >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                                  {diff >= 0 ? `+${diff.toFixed(1)} lbs` : `${diff.toFixed(1)} lbs`}
                                </span>
                              ) : (
                                <span className="text-stone-400">Baseline</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-stone-500 py-4 text-center">No weight log history recorded yet.</p>
              )}
            </div>
          )}

          {/* TAB 5: ANIMAL HARVEST & WOOL / FIBER (Weight, Quality, Color) */}
          {activeTab === 'wool' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Animal Harvest Records: Wool & Raw Fiber
                  </h3>
                  <p className="text-xs text-stone-500">
                    Track shearing yield weight, fiber quality rating, natural fleece color, and storage.
                  </p>
                </div>
                {onAddAnimalHarvest && (
                  <button
                    onClick={() => onAddAnimalHarvest(animal)}
                    className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 rounded-md transition-colors flex items-center gap-1.5 border border-amber-200"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Log Shearing (Wool)</span>
                  </button>
                )}
              </div>

              {woolHarvests.length > 0 ? (
                <>
                  {/* Summary metric banner */}
                  <div className="grid grid-cols-3 gap-3 p-3 bg-amber-50/50 border border-amber-200 rounded-lg text-xs">
                    <div>
                      <span className="text-stone-500">Total Shearing Yield:</span>
                      <div className="font-mono font-bold text-stone-900 text-sm mt-0.5">
                        {woolHarvests.reduce((acc, h) => acc + h.weightLbs, 0).toFixed(1)} lbs
                      </div>
                    </div>
                    <div>
                      <span className="text-stone-500">Fleece Clips Recorded:</span>
                      <div className="font-mono font-bold text-stone-900 text-sm mt-0.5">
                        {woolHarvests.length} clip{woolHarvests.length > 1 ? 's' : ''}
                      </div>
                    </div>
                    <div>
                      <span className="text-stone-500">Total Estimated Fiber Value:</span>
                      <div className="font-mono font-bold text-emerald-900 text-sm mt-0.5">
                        ${woolHarvests.reduce((acc, h) => acc + (h.totalValue || 0), 0).toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Harvests Table */}
                  <div className="border border-stone-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-stone-600">
                          <th className="py-2.5 px-3 font-semibold">Shearing Date</th>
                          <th className="py-2.5 px-3 font-semibold">Product Type</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Fleece Weight</th>
                          <th className="py-2.5 px-3 font-semibold">Fleece Color</th>
                          <th className="py-2.5 px-3 font-semibold">Quality & Grading</th>
                          <th className="py-2.5 px-3 font-semibold">Storage Location</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Value ($)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {woolHarvests.map(h => (
                          <tr key={h.id} className="hover:bg-stone-50 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-medium text-stone-900 whitespace-nowrap">
                              {h.date}
                              <span className="text-[10px] text-stone-400 block font-normal">Season {h.seasonYear}</span>
                            </td>
                            <td className="py-2.5 px-3 font-medium text-stone-700 whitespace-nowrap">
                              {h.harvestType}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-stone-900 whitespace-nowrap">
                              {h.weightLbs.toFixed(1)} lbs
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5 font-medium text-stone-800">
                                <span className="w-2.5 h-2.5 rounded-full border border-stone-300 bg-stone-100 shrink-0" />
                                {h.color}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-stone-900">{h.quality}</div>
                              {(h.micron || h.stapleLengthInches) && (
                                <div className="text-[11px] text-stone-500 font-mono mt-0.5">
                                  {h.micron ? `${h.micron}µ` : ''} 
                                  {h.micron && h.stapleLengthInches ? ' · ' : ''} 
                                  {h.stapleLengthInches ? `${h.stapleLengthInches}" staple` : ''}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-stone-600 truncate max-w-[130px]">
                              {h.storageLocation}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-stone-900 whitespace-nowrap">
                              {h.totalValue ? `$${h.totalValue.toFixed(2)}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="p-8 border border-dashed border-stone-200 rounded-lg text-center">
                  <Scissors className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="text-xs text-stone-500">No wool or animal fiber harvests logged for this animal.</p>
                  {onAddAnimalHarvest && (
                    <button
                      onClick={() => onAddAnimalHarvest(animal)}
                      className="mt-3 px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 rounded-md hover:bg-amber-100 transition-colors border border-amber-200"
                    >
                      Log First Shearing Clip
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-stone-200 bg-stone-50/70 flex items-center justify-between text-xs">
          <div className="text-stone-500">
            Registered ID: <span className="font-mono text-stone-700">{currentAnimal.id}</span>
          </div>
          <div className="flex items-center gap-2">
            {onEditAnimal && (
              <button
                onClick={() => onEditAnimal(currentAnimal)}
                className="px-3.5 py-1.5 text-xs font-semibold text-purple-950 bg-yellow-400 hover:bg-yellow-300 border border-yellow-500 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                title="Open full form editor for this animal"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Animal Dossier</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-medium text-stone-700 hover:text-stone-900 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors"
            >
              Close Dossier
            </button>
          </div>
        </div>

      </div>

      <AnimalQRCodeModal
        animal={currentAnimal}
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
      />
    </div>
  );
};
