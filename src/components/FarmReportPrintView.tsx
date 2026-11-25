import React from 'react';
import { useFarm } from '../context/FarmContext';
import { Animal, HarvestYield, AnimalHarvest, MedicalRecord, GrazingRotation } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { Printer, ArrowLeft, ShieldCheck, FileText, CheckCircle2 } from 'lucide-react';

export type FarmReportType = 'executive' | 'livestock' | 'medical' | 'harvest' | 'grazing';

interface FarmReportPrintViewProps {
  reportType: FarmReportType;
  onBack?: () => void;
  operatorName?: string;
}

export const FarmReportPrintView: React.FC<FarmReportPrintViewProps> = ({
  reportType,
  onBack,
  operatorName = 'Farm Operator'
}) => {
  const { farmName, animals, fields, pastures, livestockGroups, medicalRecords, grazingRotations, harvestYields, animalHarvests } = useFarm();

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const handlePrint = () => {
    window.print();
  };

  const activeRotations = grazingRotations.filter(r => r.status === 'Active');
  const quarantinedAnimals = animals.filter(a => a.status === 'Quarantined');

  return (
    <div className="bg-white text-stone-900 min-h-screen p-4 sm:p-8 font-sans print:p-0">
      
      {/* Interactive Toolbar (Hidden during actual print) */}
      <div className="max-w-4xl mx-auto mb-6 flex items-center justify-between gap-4 p-4 bg-stone-900 text-white rounded-2xl shadow-lg print:hidden">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-stone-850 hover:bg-stone-800 text-stone-300 hover:text-white transition-colors"
              title="Return to report options"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Printer className="w-4 h-4 text-emerald-400" />
              <span>Inspection Print & PDF Preview</span>
            </h3>
            <p className="text-[11px] text-stone-400">
              Formatted for 8.5" x 11" paper and Bluetooth/Wi-Fi thermal or laser printers.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold rounded-xl text-xs flex items-center gap-2 shadow-sm transition-transform active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet Container */}
      <div className="max-w-4xl mx-auto border border-stone-200 print:border-none p-6 sm:p-10 rounded-2xl shadow-sm print:shadow-none bg-white">
        
        {/* Farm Document Header */}
        <div className="border-b-2 border-stone-900 pb-5 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono tracking-widest uppercase font-bold text-emerald-800">
              Official Agricultural Records
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-950 mt-1">
              {farmName}
            </h1>
            <p className="text-xs text-stone-600 mt-0.5">
              Certified Livestock, Rotational Grazing & Veterinary Compliance Ledger
            </p>
          </div>

          <div className="text-left sm:text-right text-xs text-stone-600 font-mono">
            <div><strong>Date:</strong> {todayStr}</div>
            <div><strong>Operator:</strong> {operatorName}</div>
            <div><strong>Report:</strong> {reportType.toUpperCase()} AUDIT</div>
          </div>
        </div>

        {/* 1. EXECUTIVE SUMMARY REPORT */}
        {reportType === 'executive' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-stone-900 border-b border-stone-200 pb-2">
              Executive Herd & Operations Summary
            </h2>

            {/* Top KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl">
                <span className="text-[10px] font-bold text-stone-500 uppercase block">Total Livestock</span>
                <span className="text-2xl font-black text-stone-900 font-mono">{animals.length}</span>
              </div>
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl">
                <span className="text-[10px] font-bold text-stone-500 uppercase block">Pastures In Use</span>
                <span className="text-2xl font-black text-emerald-700 font-mono">{activeRotations.length}</span>
              </div>
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl">
                <span className="text-[10px] font-bold text-stone-500 uppercase block">Quarantined</span>
                <span className={`text-2xl font-black font-mono ${quarantinedAnimals.length > 0 ? 'text-amber-600' : 'text-stone-900'}`}>
                  {quarantinedAnimals.length}
                </span>
              </div>
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl">
                <span className="text-[10px] font-bold text-stone-500 uppercase block">Fleece Clips</span>
                <span className="text-2xl font-black text-stone-900 font-mono">{animalHarvests.length}</span>
              </div>
            </div>

            {/* Species Demographics Table */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 mb-2">
                Livestock Census by Classification
              </h3>
              <table className="w-full text-xs text-left border border-stone-300 rounded-lg overflow-hidden">
                <thead className="bg-stone-100 font-bold text-stone-800 border-b border-stone-300">
                  <tr>
                    <th className="p-2.5">Tag ID</th>
                    <th className="p-2.5">Name</th>
                    <th className="p-2.5">Species / Breed</th>
                    <th className="p-2.5">Sex</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5 text-right">Weight (lbs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {animals.slice(0, 25).map(animal => (
                    <tr key={animal.id} className="hover:bg-stone-50">
                      <td className="p-2.5 font-mono font-bold text-stone-900">{animal.tagNumber}</td>
                      <td className="p-2.5 text-stone-700">{animal.name || '—'}</td>
                      <td className="p-2.5 text-stone-700">{animal.breed} {speciesLabel(animal.species)}</td>
                      <td className="p-2.5 text-stone-600">{animal.sex}</td>
                      <td className="p-2.5">
                        <span className={`font-semibold ${animal.status === 'Quarantined' ? 'text-rose-700' : 'text-emerald-800'}`}>
                          {animal.status}
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono text-stone-800">{animal.currentWeightLbs || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. LIVESTOCK ROSTER & PEDIGREE AUDIT */}
        {reportType === 'livestock' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-stone-900 border-b border-stone-200 pb-2">
              Livestock Roster & Lineage Registry
            </h2>
            <table className="w-full text-xs text-left border border-stone-300 rounded-lg overflow-hidden">
              <thead className="bg-stone-100 font-bold text-stone-800 border-b border-stone-300">
                <tr>
                  <th className="p-2">Ear Tag</th>
                  <th className="p-2">Registration #</th>
                  <th className="p-2">Breed / Species</th>
                  <th className="p-2">Sex</th>
                  <th className="p-2">Sire Tag</th>
                  <th className="p-2">Dam Tag</th>
                  <th className="p-2">Birth Date</th>
                  <th className="p-2 text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {animals.map(animal => (
                  <tr key={animal.id} className="hover:bg-stone-50">
                    <td className="p-2 font-mono font-bold text-stone-950">{animal.tagNumber}</td>
                    <td className="p-2 font-mono text-stone-600">{animal.registrationNumber || '—'}</td>
                    <td className="p-2 text-stone-800">{animal.breed} {speciesLabel(animal.species)}</td>
                    <td className="p-2 text-stone-600">{animal.sex}</td>
                    <td className="p-2 font-mono text-stone-700">{animal.sireTag || '—'}</td>
                    <td className="p-2 font-mono text-stone-700">{animal.damTag || '—'}</td>
                    <td className="p-2 text-stone-600">{animal.dateOfBirth || '—'}</td>
                    <td className="p-2 text-right font-mono">{animal.currentWeightLbs ? `${animal.currentWeightLbs} lbs` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 3. VETERINARY & MEDICAL LOG */}
        {reportType === 'medical' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-stone-900 border-b border-stone-200 pb-2 flex items-center justify-between">
              <span>Veterinary Medical & Treatment Compliance Log</span>
              <span className="text-xs font-normal text-stone-500 font-mono">Meat & Milk Hold Inspection Log</span>
            </h2>
            <table className="w-full text-xs text-left border border-stone-300 rounded-lg overflow-hidden">
              <thead className="bg-stone-100 font-bold text-stone-800 border-b border-stone-300">
                <tr>
                  <th className="p-2">Date Admin</th>
                  <th className="p-2">Animal Tag</th>
                  <th className="p-2">Treatment / Med</th>
                  <th className="p-2">Dosage</th>
                  <th className="p-2">Administered By</th>
                  <th className="p-2">Withdrawal Days</th>
                  <th className="p-2">Clearance Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {medicalRecords.map(rec => (
                  <tr key={rec.id} className="hover:bg-stone-50">
                    <td className="p-2 font-mono text-stone-700">{rec.date}</td>
                    <td className="p-2 font-mono font-bold text-stone-900">{rec.animalTag}</td>
                    <td className="p-2 text-stone-800">
                      <strong>{rec.title}</strong>
                      <span className="block text-[10px] text-stone-500">{rec.type}</span>
                    </td>
                    <td className="p-2 text-stone-700">{rec.dosage || '—'}</td>
                    <td className="p-2 text-stone-600">{rec.administeredBy || 'Ranch Vet'}</td>
                    <td className="p-2 font-mono text-stone-800">{rec.withdrawalDays ? `${rec.withdrawalDays} days` : '0 days'}</td>
                    <td className="p-2 font-mono font-semibold text-emerald-800">{rec.withdrawalEndDate || 'Cleared'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. ROTATIONAL GRAZING LEDGER */}
        {reportType === 'grazing' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-stone-900 border-b border-stone-200 pb-2">
              Rotational Grazing & Pasture Occupancy Ledger
            </h2>
            <table className="w-full text-xs text-left border border-stone-300 rounded-lg overflow-hidden">
              <thead className="bg-stone-100 font-bold text-stone-800 border-b border-stone-300">
                <tr>
                  <th className="p-2">Pasture / Paddock</th>
                  <th className="p-2">Livestock Group</th>
                  <th className="p-2">Head Count</th>
                  <th className="p-2">Start Date</th>
                  <th className="p-2">End Date</th>
                  <th className="p-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {grazingRotations.map(rot => (
                  <tr key={rot.id} className="hover:bg-stone-50">
                    <td className="p-2 font-bold text-stone-900">{rot.pastureName}</td>
                    <td className="p-2 text-stone-700">{rot.groupName}</td>
                    <td className="p-2 font-mono text-stone-800">{rot.headCount} head</td>
                    <td className="p-2 font-mono text-stone-600">{rot.startDate}</td>
                    <td className="p-2 font-mono text-stone-600">{rot.endDate || 'Active'}</td>
                    <td className="p-2 text-right">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${rot.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-700'}`}>
                        {rot.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. HARVEST YIELDS & WOOL FLEECE LEDGER */}
        {reportType === 'harvest' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-stone-900 border-b border-stone-200 pb-2">
              Harvest Yields & Wool Shearing Ledger
            </h2>

            {/* Animal Harvest (Wool) */}
            <div className="mb-6">
              <h3 className="text-xs font-bold uppercase text-stone-700 mb-2">Fleece & Fiber Clips</h3>
              <table className="w-full text-xs text-left border border-stone-300 rounded-lg overflow-hidden">
                <thead className="bg-stone-100 font-bold text-stone-800 border-b border-stone-300">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Animal Tag</th>
                    <th className="p-2">Harvest Type</th>
                    <th className="p-2">Fleece Color</th>
                    <th className="p-2">Quality Grade</th>
                    <th className="p-2 text-right">Weight (lbs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {animalHarvests.map(h => (
                    <tr key={h.id} className="hover:bg-stone-50">
                      <td className="p-2 font-mono text-stone-600">{h.date}</td>
                      <td className="p-2 font-mono font-bold text-stone-900">{h.animalTag}</td>
                      <td className="p-2 text-stone-800">{h.harvestType}</td>
                      <td className="p-2 text-stone-700">{h.color || 'White'}</td>
                      <td className="p-2 text-stone-600">{h.quality || 'Fine'}</td>
                      <td className="p-2 text-right font-mono font-bold text-emerald-800">{h.weightLbs} lbs</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Crop Harvest */}
            <div>
              <h3 className="text-xs font-bold uppercase text-stone-700 mb-2">Field Crop Harvests</h3>
              <table className="w-full text-xs text-left border border-stone-300 rounded-lg overflow-hidden">
                <thead className="bg-stone-100 font-bold text-stone-800 border-b border-stone-300">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Field</th>
                    <th className="p-2">Crop</th>
                    <th className="p-2 text-right">Total Yield</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {harvestYields.map(cy => (
                    <tr key={cy.id} className="hover:bg-stone-50">
                      <td className="p-2 font-mono text-stone-600">{cy.date}</td>
                      <td className="p-2 font-bold text-stone-900">{cy.fieldName}</td>
                      <td className="p-2 text-stone-800">{cy.cropName}</td>
                      <td className="p-2 text-right font-mono font-bold text-stone-900">{cy.totalYield} {cy.yieldUnit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Official Certification & Signature Block */}
        <div className="mt-12 pt-6 border-t-2 border-stone-300 grid grid-cols-2 gap-8 text-xs text-stone-700 font-mono">
          <div>
            <div className="mb-8">
              <span className="font-bold block text-stone-900">Operator Certification:</span>
              <span className="text-[10px] text-stone-500">I hereby certify these farm records are true and accurate to the best of my knowledge.</span>
            </div>
            <div className="border-b border-stone-800 w-3/4 mb-1"></div>
            <div className="text-[10px]">Authorized Signature & Date</div>
          </div>

          <div>
            <div className="mb-8">
              <span className="font-bold block text-stone-900">Auditor / Inspector Attestation:</span>
              <span className="text-[10px] text-stone-500">Official veterinary or organic compliance verification seal.</span>
            </div>
            <div className="border-b border-stone-800 w-3/4 mb-1"></div>
            <div className="text-[10px]">Inspector Name & Date</div>
          </div>
        </div>

      </div>

    </div>
  );
};
