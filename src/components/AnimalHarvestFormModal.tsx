import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { Animal, AnimalHarvest, AnimalHarvestType } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { X, Scissors, Sparkles, Scale, Palette, Award, Mic } from 'lucide-react';
import { VoiceDictationButton } from './VoiceDictationButton';

interface AnimalHarvestFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetAnimal?: Animal | null;
  editHarvest?: AnimalHarvest | null;
  initialVoiceData?: Partial<AnimalHarvest> | null;
}

const COMMON_WOOL_COLORS = [
  'Natural White',
  'Cream',
  'Silver Grey',
  'Moorit Brown',
  'Jet Black',
  'Badgerface / Variegated'
];

const COMMON_QUALITY_PRESETS = [
  'Superfine (< 19µ), High Crimp',
  'Fine (19 - 21.5µ), 3.5"-4" Staple',
  'Medium (22 - 25µ), High Luster',
  'Coarse / Rug Wool (> 26µ)',
  'Lamb First Clip, Soft Handle'
];

export const AnimalHarvestFormModal: React.FC<AnimalHarvestFormModalProps> = ({
  isOpen,
  onClose,
  targetAnimal,
  editHarvest,
  initialVoiceData
}) => {
  const { animals, addAnimalHarvest, updateAnimalHarvest } = useFarm();

  const [selectedTag, setSelectedTag] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [harvestType, setHarvestType] = useState<AnimalHarvestType>('Wool / Fleece');
  const [weightLbs, setWeightLbs] = useState<string>('7.5');
  const [quality, setQuality] = useState('Fine 20.5µ, Staple 4.0 in, Soft Handle');
  const [color, setColor] = useState('Natural White');
  const [stapleLengthInches, setStapleLengthInches] = useState<string>('3.8');
  const [micron, setMicron] = useState<string>('20.5');
  const [cleanYieldPercent, setCleanYieldPercent] = useState<string>('72');
  const [storageLocation, setStorageLocation] = useState('Wool Sack #01 - North Loft');
  const [shearerOrOperator, setShearerOrOperator] = useState('Amanda Cole');
  const [pricePerLb, setPricePerLb] = useState<string>('4.50');
  const [notes, setNotes] = useState('');
  const [seasonYear, setSeasonYear] = useState<number>(new Date().getFullYear());

  // Quick Voice Assistant within Modal
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const startVoiceFill = () => {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      setVoiceNotice('Speech recognition not supported on this browser.');
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsVoiceRecording(true);
      setVoiceNotice('Listening... Speak shearing details.');
    };

    recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      if (text) {
        // parse shearing speech
        const weightMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:lbs|pounds|lb)/i) || text.match(/(?:weight|weighed)\s*(\d+(?:\.\d+)?)/i);
        if (weightMatch) setWeightLbs(weightMatch[1]);

        if (text.toLowerCase().includes('white')) setColor('Natural White');
        else if (text.toLowerCase().includes('cream')) setColor('Cream');
        else if (text.toLowerCase().includes('grey') || text.toLowerCase().includes('gray')) setColor('Silver Grey');
        else if (text.toLowerCase().includes('brown') || text.toLowerCase().includes('moorit')) setColor('Moorit Brown');
        else if (text.toLowerCase().includes('black')) setColor('Jet Black');

        if (text.toLowerCase().includes('superfine')) setQuality('Superfine (< 19µ), High Crimp');
        else if (text.toLowerCase().includes('fine')) setQuality('Fine (19 - 21.5µ), 3.5"-4" Staple');
        else if (text.toLowerCase().includes('medium')) setQuality('Medium (22 - 25µ), High Luster');
        else if (text.toLowerCase().includes('coarse')) setQuality('Coarse / Rug Wool (> 26µ)');

        const tagMatch = text.match(/(?:tag|number|sheep|goat)?\s*([a-z]{2,5}[-\s]?\d{2,5})/i);
        if (tagMatch) {
          const rawTag = tagMatch[1].toUpperCase().replace(/\s+/, '-');
          const found = animals.find(a => a.tagNumber === rawTag);
          if (found) setSelectedTag(found.tagNumber);
        }

        setVoiceNotice(`Applied voice: "${text}"`);
      }
    };

    recognition.onerror = () => {
      setIsVoiceRecording(false);
      setVoiceNotice(null);
    };

    recognition.onend = () => {
      setIsVoiceRecording(false);
    };

    try {
      recognition.start();
    } catch {}
  };

  useEffect(() => {
    if (editHarvest) {
      setSelectedTag(editHarvest.animalTag);
      setDate(editHarvest.date);
      setHarvestType(editHarvest.harvestType);
      setWeightLbs(String(editHarvest.weightLbs));
      setQuality(editHarvest.quality);
      setColor(editHarvest.color);
      setStapleLengthInches(editHarvest.stapleLengthInches !== undefined ? String(editHarvest.stapleLengthInches) : '');
      setMicron(editHarvest.micron !== undefined ? String(editHarvest.micron) : '');
      setCleanYieldPercent(editHarvest.cleanYieldPercent !== undefined ? String(editHarvest.cleanYieldPercent) : '');
      setStorageLocation(editHarvest.storageLocation);
      setShearerOrOperator(editHarvest.shearerOrOperator || '');
      setPricePerLb(editHarvest.pricePerLb !== undefined ? String(editHarvest.pricePerLb) : '');
      setNotes(editHarvest.notes || '');
      setSeasonYear(editHarvest.seasonYear);
    } else if (targetAnimal) {
      setSelectedTag(targetAnimal.tagNumber);
      setDate(new Date().toISOString().split('T')[0]);
      setHarvestType(targetAnimal.species === 'Goat' ? 'Mohair' : 'Wool / Fleece');
      setWeightLbs(targetAnimal.species === 'Sheep' ? '8.0' : '5.0');
      setQuality('Fine 20.5µ, Staple 4.0 in, Uniform Crimp');
      setColor('Natural White');
      setStapleLengthInches('3.8');
      setMicron('20.5');
      setCleanYieldPercent('72');
      setStorageLocation('Wool Sack #01 - North Loft');
      setShearerOrOperator('Amanda Cole');
      setPricePerLb('4.50');
      setNotes('');
      setSeasonYear(new Date().getFullYear());
    } else if (initialVoiceData) {
      if (initialVoiceData.animalTag) setSelectedTag(initialVoiceData.animalTag);
      if (initialVoiceData.date) setDate(initialVoiceData.date);
      if (initialVoiceData.harvestType) setHarvestType(initialVoiceData.harvestType);
      if (initialVoiceData.weightLbs) setWeightLbs(String(initialVoiceData.weightLbs));
      if (initialVoiceData.quality) setQuality(initialVoiceData.quality);
      if (initialVoiceData.color) setColor(initialVoiceData.color);
      if (initialVoiceData.storageLocation) setStorageLocation(initialVoiceData.storageLocation);
      if (initialVoiceData.pricePerLb) setPricePerLb(String(initialVoiceData.pricePerLb));
      if (initialVoiceData.notes) setNotes(initialVoiceData.notes);
      setSeasonYear(initialVoiceData.seasonYear || new Date().getFullYear());
    } else {
      // Find first sheep or goat if available
      const firstFleeceAnimal = animals.find(a => a.species === 'Sheep' || a.species === 'Goat') || animals[0];
      setSelectedTag(firstFleeceAnimal?.tagNumber || '');
      setDate(new Date().toISOString().split('T')[0]);
      setHarvestType('Wool / Fleece');
      setWeightLbs('8.0');
      setQuality('Fine 20.5µ, Staple 4.0 in, Uniform Crimp');
      setColor('Natural White');
      setStapleLengthInches('3.8');
      setMicron('20.5');
      setCleanYieldPercent('72');
      setStorageLocation('Wool Sack #01 - North Loft');
      setShearerOrOperator('Amanda Cole');
      setPricePerLb('4.50');
      setNotes('');
      setSeasonYear(new Date().getFullYear());
    }
  }, [editHarvest, targetAnimal, initialVoiceData, animals, isOpen]);

  if (!isOpen) return null;

  const parsedWeight = parseFloat(weightLbs) || 0;
  const parsedPrice = parseFloat(pricePerLb) || 0;
  const computedTotalValue = (parsedWeight * parsedPrice).toFixed(2);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTag.trim() || parsedWeight <= 0 || !quality.trim() || !color.trim()) return;

    const matchedAnimal = animals.find(a => a.tagNumber.toUpperCase() === selectedTag.trim().toUpperCase());

    const payload = {
      animalId: matchedAnimal?.id || `ext-${selectedTag}`,
      animalTag: selectedTag.trim().toUpperCase(),
      animalName: matchedAnimal?.name,
      date,
      harvestType,
      weightLbs: parsedWeight,
      quality: quality.trim(),
      color: color.trim(),
      stapleLengthInches: stapleLengthInches ? parseFloat(stapleLengthInches) : undefined,
      micron: micron ? parseFloat(micron) : undefined,
      cleanYieldPercent: cleanYieldPercent ? parseFloat(cleanYieldPercent) : undefined,
      shearerOrOperator: shearerOrOperator.trim() || undefined,
      storageLocation: storageLocation.trim() || 'Wool Loft',
      pricePerLb: parsedPrice > 0 ? parsedPrice : undefined,
      totalValue: parsedPrice > 0 ? parseFloat(computedTotalValue) : undefined,
      notes: notes.trim() || undefined,
      seasonYear: parseInt(String(seasonYear)) || new Date().getFullYear()
    };

    if (editHarvest) {
      updateAnimalHarvest(editHarvest.id, payload);
    } else {
      addAnimalHarvest(payload);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-stone-900/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="relative my-auto bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-800 text-amber-200 flex items-center justify-center">
              <Scissors className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {editHarvest ? 'Edit Animal Harvest (Wool / Fiber)' : 'Log Animal Harvest (Wool Shearing)'}
              </h2>
              <p className="text-xs text-stone-500">
                Record fleece yield weight, micron quality, fiber color, and market pricing.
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
                isVoiceRecording ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-800 text-white'
              }`}>
                <Mic className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                  <span>Speak Shearing Details</span>
                  {voiceNotice && (
                    <span className="text-[10px] text-amber-800 font-normal italic">({voiceNotice})</span>
                  )}
                </div>
                <div className="text-[11px] text-stone-500">
                  Tap to speak: "Sheared SHP-050, 8.4 lbs cream wool, fine quality"
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={startVoiceFill}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                isVoiceRecording
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-amber-800 hover:bg-amber-900 text-white shadow-2xs'
              }`}
            >
              {isVoiceRecording ? 'Listening...' : 'Tap to Speak'}
            </button>
          </div>
          
          {/* Animal Selector & Shearing Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-stone-700 font-medium mb-1">
                Select Sheared Animal (Ear Tag #) <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 font-semibold focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
                required
              >
                {animals.map(a => (
                  <option key={a.id} value={a.tagNumber}>
                    {a.tagNumber} — {a.name} ({a.breed}, {speciesLabel(a.species)}, {a.sex})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-stone-700 font-medium mb-1">Shearing Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-stone-700 font-medium mb-1">Harvest Product Type</label>
              <select
                value={harvestType}
                onChange={(e) => setHarvestType(e.target.value as AnimalHarvestType)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
              >
                <option value="Wool / Fleece">Wool / Fleece</option>
                <option value="Mohair">Mohair (Angora Goat)</option>
                <option value="Cashmere">Cashmere</option>
                <option value="Raw Fiber">Raw Fiber</option>
                <option value="Milk Yield">Dairy / Milk Yield</option>
              </select>
            </div>

            {/* WEIGHT: Crucial user requirement */}
            <div>
              <label className="block text-stone-700 font-medium mb-1 flex items-center justify-between">
                <span>Fleece Weight (lbs) <span className="text-red-500">*</span></span>
                <Scale className="w-3.5 h-3.5 text-stone-400" />
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                placeholder="e.g. 8.4"
                value={weightLbs}
                onChange={(e) => setWeightLbs(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono font-bold text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-stone-700 font-medium mb-1">Season Year</label>
              <input
                type="number"
                value={seasonYear}
                onChange={(e) => setSeasonYear(parseInt(e.target.value) || 2026)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
              />
            </div>
          </div>

          {/* COLOR: Crucial user requirement */}
          <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-stone-800 font-semibold flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-amber-700" />
                <span>Fleece Color <span className="text-red-500">*</span></span>
              </label>
              <span className="text-[11px] text-stone-400">Natural pigmentation</span>
            </div>

            <input
              type="text"
              required
              placeholder="e.g. Natural White, Cream, Silver Grey, Moorit Brown"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-stone-200 rounded-md text-stone-900 font-medium focus:outline-none focus:ring-1 focus:ring-amber-800"
            />

            {/* Quick color preset chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {COMMON_WOOL_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`px-2 py-0.5 rounded text-[11px] transition-colors border ${
                    color === c
                      ? 'bg-amber-100 text-amber-900 border-amber-300 font-medium'
                      : 'bg-white text-stone-600 border-stone-200 hover:border-stone-300'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* QUALITY: Crucial user requirement */}
          <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-stone-800 font-semibold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-emerald-800" />
                <span>Fiber Quality & Grading <span className="text-red-500">*</span></span>
              </label>
              <span className="text-[11px] text-stone-400">Micron, crimp, and handle</span>
            </div>

            <input
              type="text"
              required
              placeholder="e.g. Fine 20.5µ, Staple 4.0 in, High Crimp, Soft Handle"
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-stone-200 rounded-md text-stone-900 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-800"
            />

            {/* Preset quality pills */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {COMMON_QUALITY_PRESETS.map(q => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuality(q)}
                  className={`px-2 py-0.5 rounded text-[11px] transition-colors border ${
                    quality === q
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-300 font-medium'
                      : 'bg-white text-stone-600 border-stone-200 hover:border-stone-300'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Detailed fiber metrics */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-[11px] text-stone-500 mb-0.5">Micron (µ)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 20.5"
                  value={micron}
                  onChange={(e) => setMicron(e.target.value)}
                  className="w-full px-2.5 py-1 bg-white border border-stone-200 rounded font-mono text-stone-900"
                />
              </div>

              <div>
                <label className="block text-[11px] text-stone-500 mb-0.5">Staple Length (in)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 3.8"
                  value={stapleLengthInches}
                  onChange={(e) => setStapleLengthInches(e.target.value)}
                  className="w-full px-2.5 py-1 bg-white border border-stone-200 rounded font-mono text-stone-900"
                />
              </div>

              <div>
                <label className="block text-[11px] text-stone-500 mb-0.5">Clean Yield (%)</label>
                <input
                  type="number"
                  step="1"
                  placeholder="e.g. 72"
                  value={cleanYieldPercent}
                  onChange={(e) => setCleanYieldPercent(e.target.value)}
                  className="w-full px-2.5 py-1 bg-white border border-stone-200 rounded font-mono text-stone-900"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-stone-700 font-medium mb-1">Storage Location</label>
              <input
                type="text"
                placeholder="e.g. Wool Sack #04 - East Loft, Bin 2"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-stone-700 font-medium mb-1">Shearer / Operator</label>
              <input
                type="text"
                placeholder="e.g. Amanda Cole"
                value={shearerOrOperator}
                onChange={(e) => setShearerOrOperator(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
              />
            </div>
          </div>

          {/* Pricing Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-stone-700 font-medium mb-1">Price per lb ($)</label>
              <input
                type="number"
                step="0.05"
                placeholder="e.g. 4.50"
                value={pricePerLb}
                onChange={(e) => setPricePerLb(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
              />
            </div>

            <div className="p-2.5 bg-stone-50 border border-stone-200 rounded-md flex items-center justify-between">
              <span className="text-stone-500 font-medium">Calculated Fleece Value:</span>
              <span className="font-mono font-bold text-stone-900 text-sm">
                ${parseFloat(computedTotalValue).toLocaleString()}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-stone-700 font-medium mb-1">Fleece & Shearing Notes</label>
            <textarea
              rows={2}
              placeholder="Vegetable matter level, skirting details, fiber tip cleanliness, wool merchant order..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white"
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
              {editHarvest ? 'Update Harvest' : 'Save Fleece Harvest'}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
