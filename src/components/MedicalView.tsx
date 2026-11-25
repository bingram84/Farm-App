import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useFarmSharing } from '../context/FarmSharingContext';
import { MedicalRecord, MedicalRecordType } from '../types/farm';
import { 
  HeartPulse, 
  ShieldAlert, 
  Plus, 
  Search, 
  Download, 
  Trash2, 
  Edit3, 
  Calendar, 
  AlertTriangle,
  CheckCircle2,
  MapPin,
  RotateCcw
} from 'lucide-react';

interface MedicalViewProps {
  onOpenNewMedical: () => void;
  onEditMedical: (record: MedicalRecord) => void;
  onSelectAnimalByTag: (tag: string) => void;
}

export const MedicalView: React.FC<MedicalViewProps> = ({
  onOpenNewMedical,
  onEditMedical,
  onSelectAnimalByTag
}) => {
  const { selectedFarm } = useFarmSharing();
  const { 
    medicalRecords, 
    animals,
    deleteMedicalRecord, 
    endIsolation,
    getActiveWithdrawals, 
    getUpcomingMedicalTasks, 
    exportMedicalCSV 
  } = useFarm();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [withdrawalFilterOnly, setWithdrawalFilterOnly] = useState(false);

  const activeWithdrawals = getActiveWithdrawals();
  const upcomingTasks = getUpcomingMedicalTasks();

  const activeIsolations = useMemo(() => {
    const quarantinedAnimals = animals.filter(a => a.status === 'Quarantined');
    return quarantinedAnimals.map(animal => {
      const activeMed = medicalRecords.find(m => 
        (m.animalId === animal.id || m.animalTag === animal.tagNumber) && 
        m.moveToIsolation
      ) || medicalRecords.find(m => m.animalId === animal.id || m.animalTag === animal.tagNumber);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let daysRemaining = 0;
      if (activeMed?.isolationEndDate) {
        const end = new Date(activeMed.isolationEndDate);
        end.setHours(0, 0, 0, 0);
        daysRemaining = Math.max(0, Math.round((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
      } else if (activeMed?.estimatedIsolationDays) {
        daysRemaining = activeMed.estimatedIsolationDays;
      }

      return {
        animal,
        activeMed,
        isolationSpot: animal.pasture || activeMed?.isolationLocation || 'Barn Sick Bay Pen 1',
        daysRemaining,
        isolationEndDate: activeMed?.isolationEndDate,
        isolationReason: activeMed?.isolationReason || animal.notes || 'Medical isolation & treatment'
      };
    });
  }, [animals, medicalRecords]);

  const filteredRecords = useMemo(() => {
    return medicalRecords.filter(m => {
      const q = searchQuery.toLowerCase();
      const matchSearch = 
        m.animalTag.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.administeredBy.toLowerCase().includes(q) ||
        m.type.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q);

      if (!matchSearch) return false;

      if (selectedType !== 'All' && m.type !== selectedType) {
        return false;
      }

      if (withdrawalFilterOnly) {
        const today = new Date().toISOString().split('T')[0];
        if (!m.withdrawalEndDate || m.withdrawalEndDate < today) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [medicalRecords, searchQuery, selectedType, withdrawalFilterOnly]);

  const handleDownloadCSV = () => {
    const csv = exportMedicalCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veterinary_medical_ledger_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="border-b border-stone-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Veterinary & Medical Treatment Ledger
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Track vaccinations, antibiotic therapies, routine exams, and food safety meat & milk withdrawal periods.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleDownloadCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Medical CSV</span>
          </button>
          <button
            onClick={onOpenNewMedical}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800 transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Medical Record</span>
          </button>
        </div>
      </div>

      {/* Sick Bay & Quarantine Isolation Monitor Board */}
      <div className="bg-white border border-rose-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-rose-100">
          <div className="flex items-center gap-2.5">
            <HeartPulse className={`w-5 h-5 ${activeIsolations.length > 0 ? 'text-rose-700 animate-pulse' : 'text-stone-400'}`} />
            <div>
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <span>Sick Bay & Quarantine Isolation Monitor</span>
                <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded-full ${
                  activeIsolations.length > 0 ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {activeIsolations.length} Isolated
                </span>
              </h2>
              <p className="text-xs text-stone-500">
                Active animal quarantine tracking, assigned isolation spots, and estimated recovery time.
              </p>
            </div>
          </div>
          {activeIsolations.length > 0 && (
            <button
              onClick={onOpenNewMedical}
              className="text-xs font-semibold text-rose-700 hover:text-rose-900 flex items-center gap-1 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Isolate Animal</span>
            </button>
          )}
        </div>

        {activeIsolations.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeIsolations.map(iso => (
              <div key={iso.animal.id} className="p-3.5 bg-rose-50/80 border border-rose-300 rounded-xl text-xs space-y-2 relative shadow-2xs">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => onSelectAnimalByTag(iso.animal.tagNumber)}
                    className="font-mono font-bold text-rose-950 hover:underline text-sm flex items-center gap-1"
                  >
                    <span>Tag {iso.animal.tagNumber}</span>
                    <span className="text-xs font-normal text-stone-700">({iso.animal.name || 'Unnamed'})</span>
                  </button>
                  <span className="font-mono text-[11px] text-rose-900 bg-rose-200/80 font-bold px-2 py-0.5 rounded">
                    {iso.daysRemaining > 0 ? `${iso.daysRemaining} days left` : 'Ready for Release'}
                  </span>
                </div>

                <div className="text-stone-800 font-semibold flex items-center gap-1.5 text-[11px] bg-white p-2 rounded border border-rose-200">
                  <MapPin className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                  <span>Isolation Spot: <strong className="text-rose-950">{iso.isolationSpot}</strong></span>
                </div>

                <div className="text-stone-600 text-[11px]">
                  <span className="text-stone-400">Condition: </span>
                  <span className="font-medium text-stone-900">{iso.isolationReason}</span>
                </div>

                {iso.isolationEndDate && (
                  <div className="text-[10px] text-stone-500 font-mono flex items-center justify-between border-t border-rose-200/60 pt-1.5">
                    <span>Est. Release Date:</span>
                    <span className="font-semibold text-stone-800">{iso.isolationEndDate}</span>
                  </div>
                )}

                <button
                  onClick={() => {
                    if (confirm(`Release Tag ${iso.animal.tagNumber} (${iso.animal.name}) from isolation and return to pasture?`)) {
                      endIsolation(iso.animal.id, 'North Ridge Pasture');
                    }
                  }}
                  className="w-full mt-1.5 py-1.5 px-3 bg-white hover:bg-emerald-50 text-emerald-800 hover:text-emerald-950 border border-emerald-300 hover:border-emerald-400 rounded-lg font-bold text-[11px] transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                  <span>End Isolation & Return to Herd</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 py-3 px-4 text-center text-xs text-stone-500 bg-stone-50 rounded-lg flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Zero animals in sick bay / quarantine isolation. All livestock are in general pasture rotational grazing.</span>
          </div>
        )}
      </div>

      {/* Critical Food Safety Withdrawal Compliance Board */}
      <div className="bg-white border border-stone-200 rounded-lg p-5">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className={`w-5 h-5 ${activeWithdrawals.length > 0 ? 'text-amber-600' : 'text-emerald-700'}`} />
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Food Safety Withdrawal Compliance Board
              </h2>
              <p className="text-xs text-stone-500">
                Federal and organic withdrawal verification before any livestock harvesting or milk supply.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-medium">
            {activeWithdrawals.length > 0 ? (
              <span className="text-amber-800 font-semibold">{activeWithdrawals.length} active hold(s)</span>
            ) : (
              <span className="text-emerald-800 font-semibold">100% Cleared (0 active holds)</span>
            )}
          </span>
        </div>

        {activeWithdrawals.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeWithdrawals.map(w => (
              <div key={w.id} className="p-3 bg-amber-50/70 border border-amber-300 rounded-lg text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => onSelectAnimalByTag(w.animalTag)}
                    className="font-mono font-bold text-amber-950 hover:underline text-sm"
                  >
                    Ear Tag: {w.animalTag}
                  </button>
                  <span className="font-mono text-amber-900 font-semibold bg-amber-200/60 px-2 py-0.5 rounded">
                    Hold until {w.withdrawalEndDate}
                  </span>
                </div>
                <div className="font-medium text-stone-800">{w.title}</div>
                <div className="text-stone-600 text-[11px] flex items-center justify-between">
                  <span>Dose: {w.dosage}</span>
                  <span>{w.withdrawalDays} days required</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 py-3 text-center text-xs text-stone-500 bg-stone-50 rounded">
            All animals are currently outside medical withdrawal periods and cleared for processing.
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tag #, drug name, or diagnosis..."
              className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-rose-700 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-500 font-medium">Type:</span>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1.5 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-rose-700"
            >
              <option value="All">All Record Types</option>
              <option value="Vaccination">Vaccination</option>
              <option value="Medication">Medication</option>
              <option value="Deworming">Deworming</option>
              <option value="Routine Checkup">Routine Checkup</option>
              <option value="Hoof Care">Hoof Care</option>
              <option value="Breeding Exam">Breeding Soundness</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={withdrawalFilterOnly}
              onChange={(e) => setWithdrawalFilterOnly(e.target.checked)}
              className="rounded text-rose-700 focus:ring-rose-700"
            />
            <span>Active Withdrawal Holds Only</span>
          </label>

          {(searchQuery || selectedType !== 'All' || withdrawalFilterOnly) && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedType('All');
                setWithdrawalFilterOnly(false);
              }}
              className="text-xs text-rose-700 hover:underline ml-auto"
            >
              Reset Filters
            </button>
          )}

        </div>
      </div>

      {/* Main Table & Mobile Cards */}
      {filteredRecords.length > 0 ? (
        <div className="bg-white border border-stone-200 rounded-lg overflow-hidden shadow-2xs">
          {/* Mobile Card List (< md) */}
          <div className="md:hidden divide-y divide-stone-100">
            {filteredRecords.map(m => {
              const today = new Date().toISOString().split('T')[0];
              const isUnderHold = m.withdrawalEndDate && m.withdrawalEndDate >= today;

              return (
                <div key={m.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onSelectAnimalByTag(m.animalTag)}
                          className="font-mono font-bold text-base text-emerald-950 hover:underline"
                        >
                          {m.animalTag}
                        </button>
                        <span className="text-[10px] font-semibold text-stone-600 bg-stone-100 px-2 py-0.5 rounded">
                          {m.type}
                        </span>
                      </div>
                      <div className="font-semibold text-stone-900 text-sm mt-0.5">{m.title}</div>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-xs text-stone-500">{m.date}</span>
                      {m.cost && (
                        <div className="font-mono font-bold text-xs text-stone-800">${m.cost.toFixed(2)}</div>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-stone-600 bg-stone-50 p-2.5 rounded-lg space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span>Dosage: <strong className="font-mono text-stone-800">{m.dosage || 'Standard'}</strong></span>
                      <span className="text-stone-500">{m.administeredBy}</span>
                    </div>

                    {/* Withdrawal Status Alert */}
                    <div className="pt-1 border-t border-stone-200/60 flex items-center justify-between text-[11px]">
                      <span className="text-stone-500">Withdrawal Hold:</span>
                      {m.withdrawalDays > 0 ? (
                        <span className={`font-semibold ${isUnderHold ? 'text-amber-800 bg-amber-100 px-2 py-0.5 rounded' : 'text-stone-600'}`}>
                          {m.withdrawalDays}d hold {m.withdrawalEndDate ? `(until ${m.withdrawalEndDate})` : ''}
                        </span>
                      ) : (
                        <span className="text-stone-400">None (0d)</span>
                      )}
                    </div>

                    {m.notes && (
                      <div className="text-[11px] text-stone-500 italic pt-0.5 border-t border-stone-100">
                        "{m.notes}"
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-stone-100">
                    <button
                      onClick={() => onEditMedical(m)}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-stone-700 bg-stone-100 rounded-lg text-center min-h-[40px] flex items-center justify-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Treatment</span>
                    </button>
                    {!selectedFarm && <button
                      onClick={() => {
                        if (confirm(`Delete medical record for ${m.animalTag} (${m.title})?`)) {
                          deleteMedicalRecord(m.id);
                        }
                      }}
                      className="p-2 text-stone-400 hover:text-red-600 bg-stone-50 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 text-stone-600 border-b border-stone-200">
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Ear Tag #</th>
                  <th className="py-3 px-4 font-semibold">Record Type</th>
                  <th className="py-3 px-4 font-semibold">Treatment / Product</th>
                  <th className="py-3 px-4 font-semibold">Dosage & Route</th>
                  <th className="py-3 px-4 font-semibold">Administered By</th>
                  <th className="py-3 px-4 font-semibold">Withdrawal Status</th>
                  <th className="py-3 px-4 font-semibold">Booster Due</th>
                  <th className="py-3 px-4 font-semibold text-right">Cost</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredRecords.map(m => {
                  const today = new Date().toISOString().split('T')[0];
                  const isUnderHold = m.withdrawalEndDate && m.withdrawalEndDate >= today;

                  return (
                    <tr key={m.id} className="hover:bg-stone-50 transition-colors">
                      
                      <td className="py-3 px-4 font-mono font-medium text-stone-900 whitespace-nowrap">
                        {m.date}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          onClick={() => onSelectAnimalByTag(m.animalTag)}
                          className="font-mono font-bold text-emerald-900 hover:underline"
                        >
                          {m.animalTag}
                        </button>
                      </td>

                      <td className="py-3 px-4 font-medium text-stone-800 whitespace-nowrap">
                        {m.type}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-stone-900">{m.title}</div>
                        {m.notes && (
                          <div className="text-[11px] text-stone-500 mt-0.5 max-w-xs truncate">
                            {m.notes}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-stone-600 font-mono text-[11px]">
                        {m.dosage}
                      </td>

                      <td className="py-3 px-4 text-stone-600 whitespace-nowrap">
                        {m.administeredBy}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {m.withdrawalDays > 0 ? (
                          <div className={isUnderHold ? 'text-amber-800 font-semibold' : 'text-stone-500'}>
                            <span>{m.withdrawalDays}d hold</span>
                            {m.withdrawalEndDate && (
                              <div className="font-mono text-[10px] text-stone-400">
                                ends {m.withdrawalEndDate}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-stone-400">None (0d)</span>
                        )}
                      </td>

                      <td className="py-3 px-4 font-mono text-stone-600 whitespace-nowrap">
                        {m.nextDueDate || '—'}
                      </td>

                      <td className="py-3 px-4 text-right font-mono text-stone-800 whitespace-nowrap">
                        {m.cost ? `$${m.cost.toFixed(2)}` : '—'}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onEditMedical(m)}
                            title="Edit Medical Entry"
                            className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {!selectedFarm && <button
                            onClick={() => {
                              if (confirm(`Delete medical record for ${m.animalTag} (${m.title})?`)) {
                                deleteMedicalRecord(m.id);
                              }
                            }}
                            title="Delete Medical Entry"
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
        <div className="bg-white border border-stone-200 rounded-lg p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center mx-auto mb-3">
            <HeartPulse className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-stone-900">No medical records found</h3>
          <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
            Log vaccinations, medications, and routine health inspections for your herd.
          </p>
          <div className="mt-4">
            <button
              onClick={onOpenNewMedical}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log First Medical Treatment</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
