import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { GrazingRotation, Species } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { X, Calendar, Compass, Clock, Check, Mic, Sparkles, AlertCircle } from 'lucide-react';
import { VoiceDictationButton } from './VoiceDictationButton';
import { isSpeechRecognitionSupported, playAudioFeedback } from '../utils/speechRecognition';
import { parseVoiceCommand } from '../utils/voiceParser';

interface GrazingRotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  editRotation?: GrazingRotation | null;
  initialVoiceData?: Partial<GrazingRotation> | null;
  preselectedPastureId?: string | null;
  preselectedGroupId?: string | null;
  preselectedDate?: string | null;
}

const DURATION_PRESETS = [3, 5, 7, 10, 14, 21, 30];

export const GrazingRotationModal: React.FC<GrazingRotationModalProps> = ({
  isOpen,
  onClose,
  editRotation,
  initialVoiceData,
  preselectedPastureId,
  preselectedGroupId,
  preselectedDate
}) => {
  const { 
    pastures, 
    livestockGroups, 
    addGrazingRotation, 
    updateGrazingRotation,
    quickMoveGroup 
  } = useFarm();

  const [pastureId, setPastureId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');
  const [durationDays, setDurationDays] = useState(7);
  const [status, setStatus] = useState<'Active' | 'Scheduled' | 'Completed'>('Active');
  const [entryHeight, setEntryHeight] = useState('10');
  const [exitHeight, setExitHeight] = useState('4');
  const [notes, setNotes] = useState('');

  // Quick Voice Assistant within Modal
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  // Initialize or reset form state
  useEffect(() => {
    if (!isOpen) return;

    if (editRotation) {
      setPastureId(editRotation.pastureId);
      setGroupId(editRotation.groupId);
      setStartDate(editRotation.startDate);
      setEndDate(editRotation.endDate);
      setStatus(editRotation.status);
      setEntryHeight(editRotation.entryForageHeightInches ? String(editRotation.entryForageHeightInches) : '10');
      setExitHeight(editRotation.exitForageHeightInches ? String(editRotation.exitForageHeightInches) : '4');
      setNotes(editRotation.notes || '');

      // Compute duration
      const s = new Date(editRotation.startDate).getTime();
      const e = new Date(editRotation.endDate).getTime();
      const diff = Math.round((e - s) / (1000 * 60 * 60 * 24));
      setDurationDays(diff > 0 ? diff : 7);
    } else {
      const initStart = preselectedDate || new Date().toISOString().split('T')[0];
      setStartDate(initStart);

      const d = new Date(initStart);
      d.setDate(d.getDate() + 7);
      setEndDate(d.toISOString().split('T')[0]);
      setDurationDays(7);

      setPastureId(preselectedPastureId || (pastures[0]?.id || ''));
      setGroupId(preselectedGroupId || (livestockGroups[0]?.id || ''));
      setStatus(initStart > new Date().toISOString().split('T')[0] ? 'Scheduled' : 'Active');
      setEntryHeight('10');
      setExitHeight('4');
      setNotes('');

      // Voice data prefill
      if (initialVoiceData) {
        if (initialVoiceData.pastureId) setPastureId(initialVoiceData.pastureId);
        if (initialVoiceData.groupId) setGroupId(initialVoiceData.groupId);
        if (initialVoiceData.startDate) setStartDate(initialVoiceData.startDate);
        if (initialVoiceData.endDate) setEndDate(initialVoiceData.endDate);
        if (initialVoiceData.status) setStatus(initialVoiceData.status);
        if (initialVoiceData.entryForageHeightInches) setEntryHeight(String(initialVoiceData.entryForageHeightInches));
        if (initialVoiceData.exitForageHeightInches) setExitHeight(String(initialVoiceData.exitForageHeightInches));
        if (initialVoiceData.notes) setNotes(initialVoiceData.notes);
      }
    }
  }, [isOpen, editRotation, initialVoiceData, preselectedPastureId, preselectedGroupId, preselectedDate, pastures, livestockGroups]);

  // Adjust end date when duration or start date changes
  const handleDurationSelect = (days: number) => {
    setDurationDays(days);
    const d = new Date(startDate || new Date().toISOString().split('T')[0]);
    d.setDate(d.getDate() + days);
    setEndDate(d.toISOString().split('T')[0]);
  };

  const handleStartDateChange = (newStart: string) => {
    setStartDate(newStart);
    const d = new Date(newStart);
    d.setDate(d.getDate() + durationDays);
    setEndDate(d.toISOString().split('T')[0]);

    const today = new Date().toISOString().split('T')[0];
    if (newStart > today && status === 'Active') {
      setStatus('Scheduled');
    }
  };

  const startVoiceFill = () => {
    if (!isSpeechRecognitionSupported()) {
      setVoiceNotice('Speech recognition is not supported in this browser.');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsVoiceRecording(true);
      setVoiceNotice('Listening... Speak destination pasture, herd, and duration in days.');
      playAudioFeedback('start');
    };

    recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      setIsVoiceRecording(false);
      playAudioFeedback('stop');

      const parsed = parseVoiceCommand(text, [], [], pastures, livestockGroups);
      if (parsed && parsed.type === 'add_grazing') {
        if (parsed.data.pastureId) setPastureId(parsed.data.pastureId);
        if (parsed.data.groupId) setGroupId(parsed.data.groupId);
        if (parsed.data.startDate) setStartDate(parsed.data.startDate);
        if (parsed.data.endDate) setEndDate(parsed.data.endDate);
        if (parsed.data.status) setStatus(parsed.data.status);
        if (parsed.data.notes) setNotes(parsed.data.notes);
        setVoiceNotice(`✓ Voice captured: ${parsed.summary}`);
        playAudioFeedback('success');
      } else {
        setNotes(prev => prev ? `${prev}. ${text}` : text);
        setVoiceNotice(`Added to notes: "${text}"`);
      }
    };

    recognition.onerror = () => {
      setIsVoiceRecording(false);
      setVoiceNotice('Could not hear audio. Please try again or type manually.');
      playAudioFeedback('stop');
    };

    recognition.onend = () => {
      setIsVoiceRecording(false);
    };

    try {
      recognition.start();
    } catch {}
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const selectedPasture = pastures.find(p => p.id === pastureId);
    const selectedGroup = livestockGroups.find(g => g.id === groupId);

    const rotationPayload = {
      pastureId,
      pastureName: selectedPasture ? selectedPasture.name : 'Unassigned Pasture',
      groupId,
      groupName: selectedGroup ? selectedGroup.name : 'General Herd',
      species: selectedGroup ? selectedGroup.species : ('Cattle' as Species),
      headCount: selectedGroup ? selectedGroup.headCount : 1,
      startDate,
      endDate: endDate || startDate,
      status,
      entryForageHeightInches: parseFloat(entryHeight) || undefined,
      exitForageHeightInches: parseFloat(exitHeight) || undefined,
      notes: notes.trim()
    };

    if (editRotation) {
      updateGrazingRotation(editRotation.id, rotationPayload);
    } else {
      addGrazingRotation(rotationPayload);
    }

    playAudioFeedback('success');
    onClose();
  };

  const selectedPastureObj = pastures.find(p => p.id === pastureId);
  const selectedGroupObj = livestockGroups.find(g => g.id === groupId);

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-stone-900/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="relative my-auto bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/90 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-900 text-yellow-400 flex items-center justify-center shadow-xs border border-purple-950">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <span>{editRotation ? 'Edit Pasture Rotation' : 'Schedule Pasture Rotation Move'}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 font-bold">
                  Grazing Calendar
                </span>
              </h2>
              <p className="text-xs text-stone-500">
                Assign livestock herd to pasture paddock and track forage rest cycles.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          
          {/* Hands-free Voice Fill Banner */}
          <div className="bg-purple-50/80 border border-purple-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-purple-900 text-yellow-400 flex items-center justify-center shrink-0">
                <Mic className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                  <span>Speak Pasture Move</span>
                  <span className="text-[10px] bg-purple-200 text-purple-950 px-1 rounded font-semibold">Hands-Free</span>
                </div>
                <div className="text-[11px] text-stone-500">
                  {voiceNotice || 'Say: "Rotate Angus herd to Clover Creek for 10 days"'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={startVoiceFill}
              disabled={isVoiceRecording}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all shrink-0 min-h-[36px] ${
                isVoiceRecording
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-purple-900 text-yellow-300 hover:bg-purple-800 shadow-2xs border border-purple-950'
              }`}
            >
              <Mic className="w-3.5 h-3.5 text-yellow-400" />
              <span>{isVoiceRecording ? 'Listening...' : 'Dictate Move'}</span>
            </button>
          </div>

          {/* Section 1: Livestock Group & Pasture Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Livestock Group */}
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Livestock Group / Herd <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs sm:text-sm font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-purple-800 focus:bg-white"
              >
                {livestockGroups.map(grp => (
                  <option key={grp.id} value={grp.id}>
                    {grp.name} ({speciesLabel(grp.species)} - {grp.headCount} head)
                  </option>
                ))}
              </select>
              {selectedGroupObj && (
                <div className="mt-1 text-[11px] text-stone-500 flex items-center gap-1.5">
                  <span className="inline-block w-2 h-2 rounded-full bg-purple-700" />
                  <span>Head count: {selectedGroupObj.headCount} {speciesLabel(selectedGroupObj.species)}</span>
                </div>
              )}
            </div>

            {/* Destination Pasture */}
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Destination Pasture / Paddock <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={pastureId}
                onChange={(e) => setPastureId(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs sm:text-sm font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-purple-800 focus:bg-white"
              >
                {pastures.map(pas => (
                  <option key={pas.id} value={pas.id}>
                    {pas.name} ({pas.acres} acres - {pas.forageType.split(',')[0]})
                  </option>
                ))}
              </select>
              {selectedPastureObj && (
                <div className="mt-1 text-[11px] text-stone-500 truncate">
                  Target rest: {selectedPastureObj.targetRestDays} days · {selectedPastureObj.waterSource}
                </div>
              )}
            </div>

          </div>

          {/* Section 2: Dates and Duration */}
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-3">
            <div className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-purple-800" />
              <span>Rotation Dates & Planned Grazing Duration</span>
            </div>

            {/* Duration Presets Bar */}
            <div>
              <div className="text-[11px] font-medium text-stone-500 mb-1.5">
                Quick Duration Presets:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DURATION_PRESETS.map(days => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => handleDurationSelect(days)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors min-h-[32px] ${
                      durationDays === days
                        ? 'bg-purple-900 text-yellow-300 shadow-2xs'
                        : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {days} Days
                  </button>
                ))}
              </div>
            </div>

            {/* Start and End Date Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-stone-600 mb-1">
                  Start Date (Herd Enters)
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-purple-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-600 mb-1">
                  Planned Exit Date ({durationDays} days)
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-purple-800"
                />
              </div>
            </div>

            {/* Status Radio / Selector */}
            <div className="pt-2 border-t border-stone-200/80 flex items-center gap-3">
              <span className="text-[11px] font-bold text-stone-600">Rotation Status:</span>
              <div className="flex items-center gap-4 text-xs font-medium">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="status"
                    checked={status === 'Active'}
                    onChange={() => setStatus('Active')}
                    className="text-purple-800 focus:ring-purple-800"
                  />
                  <span className="text-purple-950 font-semibold">Active Now</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="status"
                    checked={status === 'Scheduled'}
                    onChange={() => setStatus('Scheduled')}
                    className="text-sky-800 focus:ring-sky-800"
                  />
                  <span className="text-stone-700">Scheduled Ahead</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="status"
                    checked={status === 'Completed'}
                    onChange={() => setStatus('Completed')}
                    className="text-stone-700 focus:ring-stone-700"
                  />
                  <span className="text-stone-500">Past Completed</span>
                </label>
              </div>
            </div>
          </div>

          {/* Section 3: Forage Heights (Targeting Regenerative Pasture Residual) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Entry Forage Height (Inches)
                </label>
              </div>
              <input
                type="number"
                step="0.5"
                min="1"
                max="40"
                value={entryHeight}
                onChange={(e) => setEntryHeight(e.target.value)}
                placeholder="e.g. 10"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs sm:text-sm font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
              />
              <span className="text-[10px] text-stone-400">Target: 8–12 inches entering paddock</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Target Exit Residual (Inches)
                </label>
              </div>
              <input
                type="number"
                step="0.5"
                min="1"
                max="20"
                value={exitHeight}
                onChange={(e) => setExitHeight(e.target.value)}
                placeholder="e.g. 4"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs sm:text-sm font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
              />
              <span className="text-[10px] text-stone-400">Exit rule: Leave 4+ inches to preserve solar panel roots</span>
            </div>
          </div>

          {/* Section 4: Field Notes with Dictation Button */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                Grazing Notes & Paddock Conditions
              </label>
              <VoiceDictationButton
                onTranscript={(text) => setNotes(prev => prev ? `${prev} ${text}` : text)}
                title="Dictate notes"
              />
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Good clover recovery, clean water trough, electric fence 8.4 kV, shade trees..."
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs sm:text-sm font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
            />
          </div>

          {/* Sticky Mobile Action Buttons */}
          <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-3 sticky bottom-0 bg-white/95 backdrop-blur-xs py-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-stone-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 min-h-[44px]"
            >
              <Check className="w-4 h-4" />
              <span>{editRotation ? 'Save Changes' : 'Confirm Rotation Move'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
