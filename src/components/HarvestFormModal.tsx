import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { HarvestYield } from '../types/farm';
import { X, Wheat, Calculator, Mic } from 'lucide-react';
import { VoiceDictationButton } from './VoiceDictationButton';
import { isSpeechRecognitionSupported, playAudioFeedback } from '../utils/speechRecognition';
import { parseVoiceCommand } from '../utils/voiceParser';

interface HarvestFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editHarvest?: HarvestYield | null;
  initialVoiceData?: Partial<HarvestYield> | null;
}

export const HarvestFormModal: React.FC<HarvestFormModalProps> = ({
  isOpen,
  onClose,
  editHarvest,
  initialVoiceData
}) => {
  const { addHarvestYield, updateHarvestYield, fields } = useFarm();

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [cropName, setCropName] = useState('Alfalfa Hay');
  const [cropVariety, setCropVariety] = useState('');
  const [fieldName, setFieldName] = useState('West Meadow Bottom');
  const [harvestedAcres, setHarvestedAcres] = useState<string>('60');
  const [totalYield, setTotalYield] = useState<string>('120');
  const [yieldUnit, setYieldUnit] = useState<'Tons' | 'Bushels' | 'Bales' | 'Lbs' | 'Cwt'>('Tons');
  const [moisturePercent, setMoisturePercent] = useState<string>('14.0');
  const [qualityGrade, setQualityGrade] = useState('Supreme RFV 180');
  const [storageLocation, setStorageLocation] = useState('Main Hay Shed Bay 1');
  const [unitPrice, setUnitPrice] = useState<string>('240');
  const [operator, setOperator] = useState('Joe Miller');
  const [equipment, setEquipment] = useState('Tractor & Baler');
  const [notes, setNotes] = useState('');
  const [seasonYear, setSeasonYear] = useState<number>(new Date().getFullYear());

  // Quick Voice Assistant within Modal
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const startVoiceFill = () => {
    if (!isSpeechRecognitionSupported()) {
      setVoiceNotice('Speech recognition not supported on this browser.');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsVoiceRecording(true);
      setVoiceNotice('Listening... Speak crop yield, field, and bushels/tons.');
      playAudioFeedback('start');
    };

    recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      if (text) {
        const parsed = parseVoiceCommand(text, [], fields);
        if (parsed && parsed.data) {
          if (parsed.data.cropName) setCropName(parsed.data.cropName);
          if (parsed.data.fieldName) setFieldName(parsed.data.fieldName);
          if (parsed.data.totalYield) setTotalYield(String(parsed.data.totalYield));
          if (parsed.data.harvestedAcres) setHarvestedAcres(String(parsed.data.harvestedAcres));
          if (parsed.data.yieldUnit) setYieldUnit(parsed.data.yieldUnit);
          if (parsed.data.moisturePercent) setMoisturePercent(String(parsed.data.moisturePercent));
          if (parsed.data.unitPrice) setUnitPrice(String(parsed.data.unitPrice));
          if (parsed.data.notes) setNotes(parsed.data.notes);
          setVoiceNotice(`Applied voice: "${text}"`);
          playAudioFeedback('success');
        } else {
          setVoiceNotice(`Heard: "${text}"`);
        }
      }
    };

    recognition.onerror = () => {
      setIsVoiceRecording(false);
      setVoiceNotice(null);
      playAudioFeedback('stop');
    };

    recognition.onend = () => {
      setIsVoiceRecording(false);
      playAudioFeedback('stop');
    };

    try {
      recognition.start();
    } catch {}
  };

  useEffect(() => {
    if (editHarvest) {
      setDate(editHarvest.date);
      setCropName(editHarvest.cropName);
      setCropVariety(editHarvest.cropVariety || '');
      setFieldName(editHarvest.fieldName);
      setHarvestedAcres(String(editHarvest.harvestedAcres));
      setTotalYield(String(editHarvest.totalYield));
      setYieldUnit(editHarvest.yieldUnit);
      setMoisturePercent(editHarvest.moisturePercent !== undefined ? String(editHarvest.moisturePercent) : '');
      setQualityGrade(editHarvest.qualityGrade || '');
      setStorageLocation(editHarvest.storageLocation);
      setUnitPrice(editHarvest.unitPrice !== undefined ? String(editHarvest.unitPrice) : '');
      setOperator(editHarvest.operator || '');
      setEquipment(editHarvest.equipment || '');
      setNotes(editHarvest.notes || '');
      setSeasonYear(editHarvest.seasonYear);
    } else if (initialVoiceData) {
      if (initialVoiceData.date) setDate(initialVoiceData.date);
      if (initialVoiceData.cropName) setCropName(initialVoiceData.cropName);
      if (initialVoiceData.cropVariety) setCropVariety(initialVoiceData.cropVariety);
      if (initialVoiceData.fieldName) setFieldName(initialVoiceData.fieldName);
      if (initialVoiceData.harvestedAcres) setHarvestedAcres(String(initialVoiceData.harvestedAcres));
      if (initialVoiceData.totalYield) setTotalYield(String(initialVoiceData.totalYield));
      if (initialVoiceData.yieldUnit) setYieldUnit(initialVoiceData.yieldUnit);
      if (initialVoiceData.moisturePercent) setMoisturePercent(String(initialVoiceData.moisturePercent));
      if (initialVoiceData.qualityGrade) setQualityGrade(initialVoiceData.qualityGrade);
      if (initialVoiceData.storageLocation) setStorageLocation(initialVoiceData.storageLocation);
      if (initialVoiceData.unitPrice) setUnitPrice(String(initialVoiceData.unitPrice));
      if (initialVoiceData.notes) setNotes(initialVoiceData.notes);
      setSeasonYear(initialVoiceData.seasonYear || new Date().getFullYear());
    } else {
      setDate(new Date().toISOString().split('T')[0]);
      setCropName('Alfalfa Hay');
      setCropVariety('');
      setFieldName(fields[0]?.name || 'North River Valley');
      setHarvestedAcres('40');
      setTotalYield('90');
      setYieldUnit('Tons');
      setMoisturePercent('13.5');
      setQualityGrade('Prime #1');
      setStorageLocation('Main Hay Shed Bay 1');
      setUnitPrice('240');
      setOperator('Joe Miller');
      setEquipment('');
      setNotes('');
      setSeasonYear(new Date().getFullYear());
    }
  }, [editHarvest, initialVoiceData, fields, isOpen]);

  if (!isOpen) return null;

  // Real-time calculations
  const parsedAcres = parseFloat(harvestedAcres) || 0;
  const parsedYield = parseFloat(totalYield) || 0;
  const parsedPrice = parseFloat(unitPrice) || 0;

  const computedYieldPerAcre = parsedAcres > 0 ? (parsedYield / parsedAcres).toFixed(2) : '0.00';
  const computedTotalValue = (parsedYield * parsedPrice).toFixed(2);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cropName.trim() || !fieldName.trim() || parsedAcres <= 0 || parsedYield <= 0) return;

    const payload = {
      date,
      cropName: cropName.trim(),
      cropVariety: cropVariety.trim() || undefined,
      fieldName: fieldName.trim(),
      harvestedAcres: parsedAcres,
      totalYield: parsedYield,
      yieldUnit,
      yieldPerAcre: parseFloat(computedYieldPerAcre),
      moisturePercent: moisturePercent ? parseFloat(moisturePercent) : undefined,
      qualityGrade: qualityGrade.trim() || undefined,
      storageLocation: storageLocation.trim(),
      unitPrice: parsedPrice > 0 ? parsedPrice : undefined,
      totalValue: parsedPrice > 0 ? parseFloat(computedTotalValue) : undefined,
      operator: operator.trim() || undefined,
      equipment: equipment.trim() || undefined,
      notes: notes.trim() || undefined,
      seasonYear: parseInt(String(seasonYear)) || new Date().getFullYear()
    };

    if (editHarvest) {
      updateHarvestYield(editHarvest.id, payload);
    } else {
      addHarvestYield(payload);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5">
      <div className="relative bg-white rounded-t-2xl sm:rounded-xl shadow-2xl border border-stone-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-6 sm:slide-in-from-bottom-2 duration-200">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-700 text-white flex items-center justify-center">
              <Wheat className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {editHarvest ? 'Edit Harvest Yield' : 'Record Harvest Yield'}
              </h2>
              <p className="text-xs text-stone-500">
                Log crop volume, field acreage, grain moisture, and market price.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          
          {/* Hands-Free Voice Fill Card */}
          <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                isVoiceRecording ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-700 text-white'
              }`}>
                <Mic className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                  <span>Speak Crop Harvest</span>
                  {voiceNotice && (
                    <span className="text-[10px] text-amber-800 font-normal italic">({voiceNotice})</span>
                  )}
                </div>
                <div className="text-[11px] text-stone-500">
                  Tap to speak: "Harvested 240 bushels corn from West Meadow 50 acres moisture 15 percent"
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={startVoiceFill}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                isVoiceRecording
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-amber-700 hover:bg-amber-800 text-white shadow-2xs'
              }`}
            >
              {isVoiceRecording ? 'Listening...' : 'Tap to Speak'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-stone-700 font-medium mb-1">Harvest Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-stone-700 font-medium">Crop Type</label>
                <VoiceDictationButton 
                  onTranscript={(txt) => setCropName(txt)}
                  title="Dictate crop type"
                />
              </div>
              <input
                type="text"
                required
                placeholder="e.g. Alfalfa Hay, Feed Corn, Soybeans"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-stone-700 font-medium mb-1">Crop Variety / Hybrid</label>
              <input
                type="text"
                placeholder="e.g. Pioneer 1197AM, Vernal"
                value={cropVariety}
                onChange={(e) => setCropVariety(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-stone-700 font-medium mb-1">Field / Plot Name</label>
              <input
                type="text"
                required
                placeholder="e.g. North River Valley 40"
                value={fieldName}
                onChange={(e) => setFieldName(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-stone-700 font-medium mb-1">Season Year</label>
              <input
                type="number"
                value={seasonYear}
                onChange={(e) => setSeasonYear(parseInt(e.target.value) || 2026)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>
          </div>

          {/* Area & Yield Production Row */}
          <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-3">
            <div className="font-semibold text-stone-900">Yield & Acreage Measurements</div>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-stone-600 mb-1">Harvested Area (Acres)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={harvestedAcres}
                  onChange={(e) => setHarvestedAcres(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded font-mono font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700"
                />
              </div>

              <div>
                <label className="block text-[11px] text-stone-600 mb-1">Total Yield Volume</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={totalYield}
                  onChange={(e) => setTotalYield(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded font-mono font-bold text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700"
                />
              </div>

              <div>
                <label className="block text-[11px] text-stone-600 mb-1">Yield Unit</label>
                <select
                  value={yieldUnit}
                  onChange={(e) => setYieldUnit(e.target.value as any)}
                  className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700"
                >
                  <option value="Tons">Tons</option>
                  <option value="Bushels">Bushels</option>
                  <option value="Bales">Bales (Round/Square)</option>
                  <option value="Lbs">Lbs</option>
                  <option value="Cwt">Cwt (Hundredweight)</option>
                </select>
              </div>
            </div>

            {/* Calculated Benchmark Box */}
            <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded flex items-center justify-between text-xs">
              <span className="text-emerald-900 font-medium flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5" />
                <span>Calculated Yield Benchmark:</span>
              </span>
              <span className="font-mono font-bold text-emerald-950 text-sm">
                {computedYieldPerAcre} {yieldUnit} / acre
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-stone-700 font-medium mb-1">Moisture Content (%)</label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 14.5"
                value={moisturePercent}
                onChange={(e) => setMoisturePercent(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-stone-700 font-medium mb-1">Quality Grade / Test Wt</label>
              <input
                type="text"
                placeholder="e.g. Prime RFV 185, #1 Yellow"
                value={qualityGrade}
                onChange={(e) => setQualityGrade(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-stone-700 font-medium mb-1">Storage Destination</label>
              <input
                type="text"
                placeholder="e.g. Grain Bin #3, Hay Shed"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>
          </div>

          {/* Pricing & Valuation Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-stone-700 font-medium mb-1">Unit Price ($ per {yieldUnit})</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 240.00"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>

            <div className="p-2.5 bg-stone-50 border border-stone-200 rounded-md flex items-center justify-between">
              <span className="text-stone-500 font-medium">Estimated Crop Revenue:</span>
              <span className="font-mono font-bold text-stone-900 text-sm">
                ${parseFloat(computedTotalValue).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-stone-700 font-medium mb-1">Operator / Combine Driver</label>
              <input
                type="text"
                placeholder="e.g. Marcus Vance"
                value={operator}
                onChange={(e) => setOperator(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-stone-700 font-medium mb-1">Equipment Used</label>
              <input
                type="text"
                placeholder="e.g. Case IH 8250 Combine"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-stone-700 font-medium">Harvest Field Notes</label>
              <VoiceDictationButton 
                onTranscript={(txt) => setNotes(prev => prev ? `${prev} ${txt}` : txt)}
                title="Dictate field notes"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Weather conditions, soil compaction, stand density, test weight..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
            />
          </div>

          {/* Actions (Sticky on Mobile) */}
          <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-3 sticky bottom-0 bg-white/95 backdrop-blur-xs py-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors min-h-[44px] flex items-center justify-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold text-white bg-amber-800 hover:bg-amber-900 rounded-lg transition-colors shadow-xs min-h-[44px] flex items-center justify-center"
            >
              {editHarvest ? 'Save Changes' : 'Log Harvest'}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
