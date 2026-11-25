import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { useFarmSharing } from '../context/FarmSharingContext';
import { BreedingRecord, Species, Animal } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { 
  CalendarClock, 
  Plus, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Baby, 
  Trash2, 
  Edit3,
  X
} from 'lucide-react';

interface BreedingViewProps {
  onRegisterProgenyFromDam: (dam: Animal) => void;
  onSelectAnimalByTag: (tag: string) => void;
}

const GESTATION_PERIODS: Record<Species, number> = {
  Cattle: 283,
  Sheep: 147,
  Goat: 150,
  Swine: 114,
  Equine: 340
};

export const BreedingView: React.FC<BreedingViewProps> = ({
  onRegisterProgenyFromDam,
  onSelectAnimalByTag
}) => {
  const { animals, breedingRecords, addBreedingRecord, updateBreedingRecord, deleteBreedingRecord } = useFarm();
  const { selectedFarm } = useFarmSharing();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [damTag, setDamTag] = useState('');
  const [sireTag, setSireTag] = useState('');
  const [species, setSpecies] = useState<Species>('Cattle');
  const [breedingDate, setBreedingDate] = useState(new Date().toISOString().split('T')[0]);
  const [method, setMethod] = useState<'Natural Service' | 'Artificial Insemination' | 'Embryo Transfer'>('Natural Service');
  const [confirmedPregnant, setConfirmedPregnant] = useState(true);
  const [notes, setNotes] = useState('');

  // Calculate expected due date
  const computeDueDate = (dateStr: string, spec: Species) => {
    const d = new Date(dateStr);
    const days = GESTATION_PERIODS[spec] || 283;
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const calculatedDueDate = computeDueDate(breedingDate, species);

  const calculateDaysRemaining = (dueDateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDateStr);
    due.setHours(0, 0, 0, 0);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!damTag.trim() || !sireTag.trim()) return;

    const matchedDam = animals.find(a => a.tagNumber.toUpperCase() === damTag.trim().toUpperCase());
    const matchedSire = animals.find(a => a.tagNumber.toUpperCase() === sireTag.trim().toUpperCase());

    addBreedingRecord({
      damId: matchedDam?.id || `ext-${damTag}`,
      damTag: damTag.trim().toUpperCase(),
      damName: matchedDam?.name || 'Dam',
      sireTag: sireTag.trim().toUpperCase(),
      sireName: matchedSire?.name || 'Sire',
      species,
      breedingDate,
      method,
      expectedDueDate: calculatedDueDate,
      confirmedPregnant,
      notes: notes.trim() || undefined,
      outcome: 'Pending'
    });

    setIsFormOpen(false);
    setNotes('');
  };

  const eligibleDams = animals.filter(a => a.sex === 'Female');
  const eligibleSires = animals.filter(a => a.sex === 'Male');

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="border-b border-stone-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Breeding Registry & Gestation Tracking
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Track artificial insemination and natural pasture services, calculate gestation due dates, and monitor imminent births.
          </p>
        </div>
        <button
          onClick={() => setIsFormOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-lg hover:bg-emerald-700 transition-colors shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Record Breeding Service</span>
        </button>
      </div>

      {/* Gestation Reference Benchmarks */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        {Object.entries(GESTATION_PERIODS).map(([spec, days]) => (
          <div key={spec} className="p-3 bg-white border border-stone-200 rounded-lg text-center">
            <div className="text-stone-500 font-medium">{spec}</div>
            <div className="text-lg font-mono font-bold text-stone-900 mt-0.5">
              ~{days} <span className="text-xs font-normal text-stone-400">days</span>
            </div>
            <div className="text-[10px] text-stone-400 mt-0.5">Avg Gestation</div>
          </div>
        ))}
      </div>

      {/* Breeding Records Table */}
      <div className="bg-white border border-stone-200 rounded-lg overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-stone-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-stone-900">
            Active Gestations & Due Dates ({breedingRecords.length})
          </h2>
          <span className="text-xs text-stone-500">Sorted by expected delivery</span>
        </div>

        {breedingRecords.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 text-stone-600 border-b border-stone-200">
                  <th className="py-3 px-4 font-semibold">Dam (Mother)</th>
                  <th className="py-3 px-4 font-semibold">Sire (Father)</th>
                  <th className="py-3 px-4 font-semibold">Species</th>
                  <th className="py-3 px-4 font-semibold">Breeding Date & Method</th>
                  <th className="py-3 px-4 font-semibold">Expected Due Date</th>
                  <th className="py-3 px-4 font-semibold">Countdown</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {breedingRecords.map(brd => {
                  const daysRemaining = calculateDaysRemaining(brd.expectedDueDate);
                  const matchedDam = animals.find(a => a.tagNumber === brd.damTag);
                  const matchedSire = animals.find(a => a.tagNumber === brd.sireTag);

                  return (
                    <tr key={brd.id} className="hover:bg-stone-50 transition-colors">
                      
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          onClick={() => onSelectAnimalByTag(brd.damTag)}
                          className="font-mono font-bold text-emerald-900 hover:underline"
                        >
                          {brd.damTag}
                        </button>
                        <div className="text-[11px] text-stone-500">{brd.damName}</div>
                        {(matchedDam?.registrationNumber || matchedDam?.hornsDescription) && (
                          <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px]">
                            {matchedDam.registrationNumber && (
                              <span className="font-mono font-bold text-purple-900 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                                Reg: {matchedDam.registrationNumber}
                              </span>
                            )}
                            {matchedDam.hornsDescription && (
                              <span className="text-stone-600 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200 font-medium">
                                {matchedDam.hornsDescription}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          onClick={() => onSelectAnimalByTag(brd.sireTag)}
                          className="font-mono font-medium text-stone-800 hover:underline"
                        >
                          {brd.sireTag}
                        </button>
                        <div className="text-[11px] text-stone-500">{brd.sireName}</div>
                        {(matchedSire?.registrationNumber || matchedSire?.hornsDescription) && (
                          <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px]">
                            {matchedSire.registrationNumber && (
                              <span className="font-mono font-bold text-purple-900 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                                Reg: {matchedSire.registrationNumber}
                              </span>
                            )}
                            {matchedSire.hornsDescription && (
                              <span className="text-stone-600 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200 font-medium">
                                {matchedSire.hornsDescription}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 font-medium text-stone-700">
                        {speciesLabel(brd.species)}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-mono text-stone-900">{brd.breedingDate}</div>
                        <div className="text-[11px] text-stone-500">{brd.method}</div>
                      </td>

                      <td className="py-3 px-4 font-mono font-semibold text-stone-900 whitespace-nowrap">
                        {brd.expectedDueDate}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {brd.outcome === 'Delivered' ? (
                          <span className="text-emerald-800 font-medium">Birthed</span>
                        ) : daysRemaining <= 0 ? (
                          <span className="font-mono font-bold text-rose-600">Due Today / Overdue</span>
                        ) : daysRemaining <= 14 ? (
                          <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                            {daysRemaining} days (Imminent)
                          </span>
                        ) : (
                          <span className="font-mono text-stone-600">
                            {daysRemaining} days remaining
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-stone-600">
                        {brd.confirmedPregnant ? 'Confirmed Positive' : 'Unconfirmed'}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {matchedDam && brd.outcome !== 'Delivered' && (
                            <button
                              onClick={() => {
                                updateBreedingRecord(brd.id, { outcome: 'Delivered' });
                                onRegisterProgenyFromDam(matchedDam);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded transition-colors flex items-center gap-1"
                            >
                              <Baby className="w-3.5 h-3.5" />
                              <span>Log Birth</span>
                            </button>
                          )}
                          {!selectedFarm && <button
                            onClick={() => {
                              if (confirm(`Delete breeding event for ${brd.damTag}?`)) {
                                deleteBreedingRecord(brd.id);
                              }
                            }}
                            className="p-1 text-stone-400 hover:text-red-600 rounded"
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
        ) : (
          <div className="p-8 text-center text-xs text-stone-500">
            No active breeding records logged.
          </div>
        )}
      </div>

      {/* Breeding Form Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="relative bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
              <h2 className="text-base font-bold text-stone-900">Record Breeding Event</h2>
              <button onClick={() => setIsFormOpen(false)} className="text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-medium mb-1">Dam (Mother Tag) *</label>
                  <select
                    value={damTag}
                    onChange={(e) => {
                      setDamTag(e.target.value);
                      const m = eligibleDams.find(d => d.tagNumber === e.target.value);
                      if (m) setSpecies(m.species);
                    }}
                    required
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-stone-900"
                  >
                    <option value="">-- Select Dam --</option>
                    {eligibleDams.map(d => (
                      <option key={d.id} value={d.tagNumber}>
                        {d.tagNumber} — {d.name} ({speciesLabel(d.species)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-stone-700 font-medium mb-1">Sire (Father Tag) *</label>
                  <select
                    value={sireTag}
                    onChange={(e) => setSireTag(e.target.value)}
                    required
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-stone-900"
                  >
                    <option value="">-- Select Sire --</option>
                    {eligibleSires.map(s => (
                      <option key={s.id} value={s.tagNumber}>
                        {s.tagNumber} — {s.name} ({speciesLabel(s.species)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-medium mb-1">Species</label>
                  <select
                    value={species}
                    onChange={(e) => setSpecies(e.target.value as Species)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-stone-900"
                  >
                    <option value="Cattle">Cattle (~283d)</option>
                    <option value="Sheep">Sheep (~147d)</option>
                    <option value="Goat">Goat (~150d)</option>
                    <option value="Swine">Pigs (~114d)</option>
                    <option value="Equine">Horses (~340d)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-stone-700 font-medium mb-1">Breeding Date</label>
                  <input
                    type="date"
                    required
                    value={breedingDate}
                    onChange={(e) => setBreedingDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-stone-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-medium mb-1">Breeding Method</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-stone-900"
                  >
                    <option value="Natural Service">Natural Service (Pasture)</option>
                    <option value="Artificial Insemination">Artificial Insemination (AI)</option>
                    <option value="Embryo Transfer">Embryo Transfer (ET)</option>
                  </select>
                </div>

                <div>
                  <div className="text-stone-700 font-medium mb-1">Calculated Due Date</div>
                  <div className="px-2.5 py-1.5 bg-stone-100 border border-stone-200 rounded font-mono font-bold text-stone-900">
                    {calculatedDueDate}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Breeding Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Straw batch number, technician, ultrasound findings..."
                  className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded text-stone-900"
                />
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-3 py-1.5 border border-stone-200 rounded text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-800 text-white font-semibold rounded hover:bg-emerald-700"
                >
                  Save Breeding Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
