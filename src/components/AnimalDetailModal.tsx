import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { Animal, MedicalRecord } from '../types/farm';
import { 
  X, 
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
  Palette
} from 'lucide-react';

interface AnimalDetailModalProps {
  animal: Animal | null;
  onClose: () => void;
  onRegisterProgeny: (parent: Animal) => void;
  onAddMedical: (animal: Animal) => void;
  onSelectAnimalByTag: (tag: string) => void;
  onAddAnimalHarvest?: (animal: Animal) => void;
}

export const AnimalDetailModal: React.FC<AnimalDetailModalProps> = ({
  animal,
  onClose,
  onRegisterProgeny,
  onAddMedical,
  onSelectAnimalByTag,
  onAddAnimalHarvest
}) => {
  const { 
    getProgenyForAnimal, 
    getMedicalRecordsForAnimal, 
    getAnimalHarvestsForAnimal,
    getPedigreeTree, 
    addWeightRecord, 
    getActiveWithdrawals 
  } = useFarm();

  const [activeTab, setActiveTab] = useState<'progeny' | 'pedigree' | 'medical' | 'weights' | 'wool'>('progeny');
  const [newWeightInput, setNewWeightInput] = useState('');
  const [newWeightDate, setNewWeightDate] = useState(new Date().toISOString().split('T')[0]);
  const [showWeightForm, setShowWeightForm] = useState(false);

  if (!animal) return null;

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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5">
      <div className="relative bg-white rounded-t-2xl sm:rounded-xl shadow-2xl border border-stone-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-6 sm:slide-in-from-bottom-2 duration-200">
        
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/70 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-stone-500 mb-1">
              <span className="font-semibold text-emerald-900">{animal.species}</span>
              <span aria-hidden="true">·</span>
              <span>{animal.breed}</span>
              <span aria-hidden="true">·</span>
              <span>{animal.sex}</span>
            </div>
            <div className="flex items-baseline gap-3">
              <h2 className="text-xl font-bold text-stone-900 tracking-tight font-mono">
                {animal.tagNumber}
              </h2>
              {animal.name && (
                <span className="text-lg font-medium text-stone-700">
                  "{animal.name}"
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onRegisterProgeny(animal)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-1.5"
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

        {/* Quick Identity Stat Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-white border-b border-stone-200 text-xs">
          <div>
            <div className="text-stone-400">Date of Birth / Age</div>
            <div className="font-medium text-stone-800 mt-0.5">
              {animal.dateOfBirth} <span className="text-stone-400 font-mono">({calculateAge(animal.dateOfBirth)})</span>
            </div>
          </div>

          <div>
            <div className="text-stone-400">Current Pasture / Location</div>
            <div className="font-medium text-stone-800 mt-0.5 truncate">
              {animal.pasture || 'Not assigned'}
            </div>
          </div>

          <div>
            <div className="text-stone-400">Current Weight</div>
            <div className="font-mono font-semibold text-stone-900 mt-0.5">
              {animal.currentWeightLbs ? `${animal.currentWeightLbs.toLocaleString()} lbs` : 'Not recorded'}
            </div>
          </div>

          <div>
            <div className="text-stone-400">Lineage Status</div>
            <div className="font-medium text-stone-800 mt-0.5">
              {progenyList.length} Progeny Offspring
            </div>
          </div>
        </div>

        {/* Modal Tab Controls */}
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-stone-200 bg-stone-50/40 overflow-x-auto">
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
          
          {/* TAB 1: PROGENY OFFSPRING */}
          {activeTab === 'progeny' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Progeny Offspring Registry
                  </h3>
                  <p className="text-xs text-stone-500">
                    All calves, lambs, or piglets sired or birthed by {animal.name || animal.tagNumber}.
                  </p>
                </div>
                <button
                  onClick={() => onRegisterProgeny(animal)}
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
                        const otherParentTag = animal.sex === 'Female' ? prog.sireTag : prog.damTag;
                        const otherParentName = animal.sex === 'Female' ? prog.sireName : prog.damName;

                        return (
                          <tr key={prog.id} className="hover:bg-stone-50 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-semibold text-emerald-900">
                              {prog.tagNumber}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-stone-900">
                              {prog.name || 'Unnamed'}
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
                    onClick={() => onRegisterProgeny(animal)}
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
                    <div className="p-3 bg-white border border-stone-200 rounded-lg text-xs shadow-2xs">
                      <div className="text-[10px] font-semibold text-emerald-800">Sire (Father)</div>
                      <div className="font-mono font-bold text-stone-900 mt-0.5">
                        {animal.sireTag ? (
                          <button
                            onClick={() => onSelectAnimalByTag(animal.sireTag!)}
                            className="text-emerald-900 hover:underline"
                          >
                            {animal.sireTag} {animal.sireName ? `— ${animal.sireName}` : ''}
                          </button>
                        ) : (
                          'Foundation Sire'
                        )}
                      </div>
                      <div className="text-stone-500 text-[11px] mt-0.5">{animal.breed}</div>
                    </div>

                    {/* Dam */}
                    <div className="p-3 bg-white border border-stone-200 rounded-lg text-xs shadow-2xs">
                      <div className="text-[10px] font-semibold text-emerald-800">Dam (Mother)</div>
                      <div className="font-mono font-bold text-stone-900 mt-0.5">
                        {animal.damTag ? (
                          <button
                            onClick={() => onSelectAnimalByTag(animal.damTag!)}
                            className="text-emerald-900 hover:underline"
                          >
                            {animal.damTag} {animal.damName ? `— ${animal.damName}` : ''}
                          </button>
                        ) : (
                          'Foundation Dam'
                        )}
                      </div>
                      <div className="text-stone-500 text-[11px] mt-0.5">{animal.breed}</div>
                    </div>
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
                        {animal.tagNumber}
                      </div>
                      <div className="text-sm font-medium text-emerald-100">
                        {animal.name}
                      </div>
                      <div className="text-xs text-emerald-200 mt-1">
                        {animal.breed} · {animal.sex}
                      </div>
                      <div className="mt-3 pt-2 border-t border-emerald-800/80 text-[11px] text-emerald-300 font-mono">
                        Born: {animal.dateOfBirth}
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
            Registered ID: <span className="font-mono text-stone-700">{animal.id}</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-stone-700 hover:text-stone-900 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors"
          >
            Close Dossier
          </button>
        </div>

      </div>
    </div>
  );
};
