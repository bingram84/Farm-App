import React, { useState, useEffect, useRef } from 'react';
import { useFarm } from '../context/FarmContext';
import { Animal, Species, Sex, AnimalStatus, FieldNote } from '../types/farm';
import { X, Beef, Mic, Sparkles, Check, ArrowRightCircle } from 'lucide-react';
import { VoiceDictationButton } from './VoiceDictationButton';
import { isSpeechRecognitionSupported, playAudioFeedback } from '../utils/speechRecognition';
import { parseVoiceCommand } from '../utils/voiceParser';
import { currentStatusRecord, localDate, recordStatus } from '../utils/animalStatus';

interface AnimalFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editAnimal?: Animal | null;
  initialParent?: Animal | null;
  initialVoiceData?: Partial<Animal> | null;
  initialFieldNote?: FieldNote | null;
  onMigrateSuccess?: (noteId: string, animalId: string, animalTag: string) => void;
}

export const AnimalFormModal: React.FC<AnimalFormModalProps> = ({
  isOpen,
  onClose,
  editAnimal,
  initialParent,
  initialVoiceData,
  initialFieldNote,
  onMigrateSuccess
}) => {
  const { animals, addAnimal, updateAnimal } = useFarm();

  const [tagNumber, setTagNumber] = useState('');
  const [rfid, setRfid] = useState('');
  const [scrapieTag, setScrapieTag] = useState('');
  const [name, setName] = useState('');
  const [breed, setBreed] = useState('Black Angus');
  const [species, setSpecies] = useState<Species>('Cattle');
  const [sex, setSex] = useState<Sex>('Female');
  const [dateOfBirth, setDateOfBirth] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState<AnimalStatus>('Active');
  const [statusDate, setStatusDate] = useState('');
  const [saleAmount, setSaleAmount] = useState('');
  const [soldTo, setSoldTo] = useState('');
  const [pasture, setPasture] = useState('');
  const [currentWeightLbs, setCurrentWeightLbs] = useState<string>('');
  const [birthWeightLbs, setBirthWeightLbs] = useState<string>('');
  const [weaningWeightLbs, setWeaningWeightLbs] = useState<string>('');

  // Pedigree selections
  const [sireTag, setSireTag] = useState('');
  const [sireName, setSireName] = useState('');
  const [damTag, setDamTag] = useState('');
  const [damName, setDamName] = useState('');

  const [paternalGrandSire, setPaternalGrandSire] = useState('');
  const [paternalGrandDam, setPaternalGrandDam] = useState('');
  const [maternalGrandSire, setMaternalGrandSire] = useState('');
  const [maternalGrandDam, setMaternalGrandDam] = useState('');

  const [colorMarkings, setColorMarkings] = useState('');
  const [registeredAssociation, setRegisteredAssociation] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [hornsDescription, setHornsDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  // Quick Voice Assistant within Modal
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const modalRecognitionRef = useRef<any>(null);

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
      setVoiceNotice('Listening... Speak animal breed, tag, name, weight, etc.');
      playAudioFeedback('start');
    };

    recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      if (text) {
        const parsed = parseVoiceCommand(text, animals);
        if (parsed && parsed.data) {
          if (parsed.data.tagNumber) setTagNumber(parsed.data.tagNumber);
          if (parsed.data.name) setName(parsed.data.name);
          if (parsed.data.breed) setBreed(parsed.data.breed);
          if (parsed.data.species) setSpecies(parsed.data.species);
          if (parsed.data.sex) setSex(parsed.data.sex);
          if (parsed.data.currentWeightLbs) setCurrentWeightLbs(String(parsed.data.currentWeightLbs));
          if (parsed.data.pasture) setPasture(parsed.data.pasture);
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

    modalRecognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {}
  };

  const stopVoiceFill = () => {
    if (modalRecognitionRef.current) {
      try { modalRecognitionRef.current.stop(); } catch {}
    }
    setIsVoiceRecording(false);
  };

  // Pre-fill when editing or when opened with an initial parent
  useEffect(() => {
    setSaveError(null);
    const savedStatus = editAnimal ? currentStatusRecord(editAnimal) : undefined;
    setScrapieTag(editAnimal?.scrapieTag ?? '');
    setStatusDate(savedStatus?.date ?? '');
    setSaleAmount(savedStatus?.saleAmount !== undefined ? String(savedStatus.saleAmount) : '');
    setSoldTo(savedStatus?.soldTo ?? '');
    if (editAnimal) {
      setTagNumber(editAnimal.tagNumber);
      setRfid(editAnimal.rfid || '');
      setName(editAnimal.name);
      setBreed(editAnimal.breed);
      setSpecies(editAnimal.species);
      setSex(editAnimal.sex);
      setDateOfBirth(editAnimal.dateOfBirth);
      setStatus(editAnimal.status);
      setPasture(editAnimal.pasture || '');
      setCurrentWeightLbs(editAnimal.currentWeightLbs ? String(editAnimal.currentWeightLbs) : '');
      setBirthWeightLbs(editAnimal.birthWeightLbs ? String(editAnimal.birthWeightLbs) : '');
      setWeaningWeightLbs(editAnimal.weaningWeightLbs ? String(editAnimal.weaningWeightLbs) : '');
      setSireTag(editAnimal.sireTag || '');
      setSireName(editAnimal.sireName || '');
      setDamTag(editAnimal.damTag || '');
      setDamName(editAnimal.damName || '');
      setPaternalGrandSire(editAnimal.paternalGrandSire || '');
      setPaternalGrandDam(editAnimal.paternalGrandDam || '');
      setMaternalGrandSire(editAnimal.maternalGrandSire || '');
      setMaternalGrandDam(editAnimal.maternalGrandDam || '');
      setColorMarkings(editAnimal.colorMarkings || '');
      setRegisteredAssociation(editAnimal.registeredAssociation || '');
      setRegistrationNumber(editAnimal.registrationNumber || '');
      setHornsDescription(editAnimal.hornsDescription || '');
      setNotes(editAnimal.notes || '');
    } else if (initialParent) {
      // Offspring registration from initial parent
      setTagNumber('');
      setRfid('');
      setName('');
      setBreed(initialParent.breed);
      setSpecies(initialParent.species);
      setDateOfBirth(new Date().toISOString().split('T')[0]);
      setStatus('Active');
      setPasture(initialParent.pasture || '');
      setCurrentWeightLbs('');
      setBirthWeightLbs('');
      setWeaningWeightLbs('');
      setRegistrationNumber('');
      setHornsDescription('');
      
      if (initialParent.sex === 'Female') {
        setDamTag(initialParent.tagNumber);
        setDamName(initialParent.name);
        setSireTag('');
        setSireName('');
      } else {
        setSireTag(initialParent.tagNumber);
        setSireName(initialParent.name);
        setDamTag('');
        setDamName('');
      }
      setNotes('');
    } else {
      // Clean form defaults
      setTagNumber('');
      setRfid('');
      setName('');
      setBreed('Black Angus');
      setSpecies('Cattle');
      setSex('Female');
      setDateOfBirth(new Date().toISOString().split('T')[0]);
      setStatus('Active');
      setPasture('North Ridge Pasture');
      setCurrentWeightLbs('');
      setBirthWeightLbs('');
      setWeaningWeightLbs('');
      setSireTag('');
      setSireName('');
      setDamTag('');
      setDamName('');
      setPaternalGrandSire('');
      setPaternalGrandDam('');
      setMaternalGrandSire('');
      setMaternalGrandDam('');
      setColorMarkings('');
      setRegisteredAssociation('');
      setRegistrationNumber('');
      setHornsDescription('');
      setNotes('');

      if (initialVoiceData) {
        if (initialVoiceData.tagNumber) setTagNumber(initialVoiceData.tagNumber);
        if (initialVoiceData.name) setName(initialVoiceData.name);
        if (initialVoiceData.breed) setBreed(initialVoiceData.breed);
        if (initialVoiceData.species) setSpecies(initialVoiceData.species);
        if (initialVoiceData.sex) setSex(initialVoiceData.sex);
        if (initialVoiceData.currentWeightLbs) setCurrentWeightLbs(String(initialVoiceData.currentWeightLbs));
        if (initialVoiceData.pasture) setPasture(initialVoiceData.pasture);
        if (initialVoiceData.registrationNumber) setRegistrationNumber(initialVoiceData.registrationNumber);
        if (initialVoiceData.hornsDescription) setHornsDescription(initialVoiceData.hornsDescription);
        if (initialVoiceData.notes) setNotes(initialVoiceData.notes);
      } else if (initialFieldNote) {
        setTagNumber(initialFieldNote.suggestedTag || '');
        setDamTag(initialFieldNote.motherTag || '');
        setSireTag(initialFieldNote.fatherTag || '');
        setDateOfBirth(initialFieldNote.birthDate || new Date().toISOString().split('T')[0]);
        if (initialFieldNote.breed) setBreed(initialFieldNote.breed);
        if (initialFieldNote.sex) setSex(initialFieldNote.sex);
        if (initialFieldNote.species) setSpecies(initialFieldNote.species);
        if (initialFieldNote.registrationNumber) setRegistrationNumber(initialFieldNote.registrationNumber);
        if (initialFieldNote.hornsDescription) setHornsDescription(initialFieldNote.hornsDescription);
        setNotes(initialFieldNote.description || '');
      }
    }
  }, [editAnimal, initialParent, initialVoiceData, initialFieldNote, isOpen]);

  if (!isOpen) return null;

  // Potential sires & dams in herd
  const potentialSires = animals.filter(a => a.sex === 'Male' && a.species === species);
  const potentialDams = animals.filter(a => a.sex === 'Female' && a.species === species);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagNumber.trim() || savingRef.current) return;

    // Resolve Dam/Sire ID if matching an animal in our database
    const matchedDam = animals.find(a => a.tagNumber.toUpperCase() === damTag.trim().toUpperCase());
    const matchedSire = animals.find(a => a.tagNumber.toUpperCase() === sireTag.trim().toUpperCase());

    const animalPayload = {
      tagNumber: tagNumber.trim().toUpperCase(),
      rfid: rfid.trim() || undefined,
      scrapieTag: scrapieTag.trim(),
      name: name.trim(),
      breed: breed.trim(),
      species,
      sex,
      dateOfBirth,
      status,
      pasture: pasture.trim(),
      currentWeightLbs: currentWeightLbs ? parseFloat(currentWeightLbs) : undefined,
      birthWeightLbs: birthWeightLbs ? parseFloat(birthWeightLbs) : undefined,
      weaningWeightLbs: weaningWeightLbs ? parseFloat(weaningWeightLbs) : undefined,
      damId: matchedDam?.id,
      damTag: damTag.trim() || undefined,
      damName: damName.trim() || matchedDam?.name || undefined,
      sireId: matchedSire?.id,
      sireTag: sireTag.trim() || undefined,
      sireName: sireName.trim() || matchedSire?.name || undefined,
      paternalGrandSire: paternalGrandSire.trim() || undefined,
      paternalGrandDam: paternalGrandDam.trim() || undefined,
      maternalGrandSire: maternalGrandSire.trim() || undefined,
      maternalGrandDam: maternalGrandDam.trim() || undefined,
      colorMarkings: colorMarkings.trim() || undefined,
      registeredAssociation: registeredAssociation.trim() || undefined,
      registrationNumber: registrationNumber.trim() || undefined,
      hornsDescription: hornsDescription.trim() || undefined,
      notes: notes.trim() || undefined
    };
    const amount = saleAmount.trim() ? Number(saleAmount) : undefined;
    if (status === 'Sold' && amount !== undefined && (!Number.isFinite(amount) || amount < 0)) {
      setSaveError('Enter a valid sale amount of zero or more.');
      return;
    }
    const statusDetails = {
      date: statusDate,
      ...(status === 'Sold' && amount !== undefined ? { saleAmount: amount } : {}),
      ...(status === 'Sold' && soldTo.trim() ? { soldTo: soldTo.trim() } : {}),
    };

    setSaving(true);
    savingRef.current = true;
    setSaveError(null);
    try {
      if (editAnimal) {
        updateAnimal(editAnimal.id, animalPayload, statusDetails);
      } else {
        const history = recordStatus({ status }, status, statusDetails);
        const createdAnimal = await addAnimal({ ...animalPayload, ...(history ? { statusHistory: history } : {}) });
        if (initialFieldNote && onMigrateSuccess) {
          onMigrateSuccess(initialFieldNote.id, createdAnimal.id, createdAnimal.tagNumber);
        }
      }
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The animal could not be saved.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-stone-900/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="relative my-auto bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center">
              <Beef className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {editAnimal ? 'Edit Livestock Record' : 'Register New Animal'}
              </h2>
              <p className="text-xs text-stone-500">
                Enter ear tag ID, breed classification, pedigree parents, and weights.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={saving}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
          {saveError && <div role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{saveError}</div>}
          
          {/* Hands-Free Voice Fill Card */}
          <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                isVoiceRecording ? 'bg-rose-600 text-white animate-pulse' : 'bg-emerald-800 text-white'
              }`}>
                <Mic className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                  <span>Speak Animal Details</span>
                  {voiceNotice && (
                    <span className="text-[10px] text-emerald-800 font-normal italic">({voiceNotice})</span>
                  )}
                </div>
                <div className="text-[11px] text-stone-500">
                  Tap to speak: "Angus heifer tag ANG-601 name Buttercup weight 950 lbs in River Pasture"
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={isVoiceRecording ? stopVoiceFill : startVoiceFill}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                isVoiceRecording
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-emerald-800 hover:bg-emerald-700 text-white shadow-2xs'
              }`}
            >
              {isVoiceRecording ? 'Stop' : 'Tap to Speak'}
            </button>
          </div>
          
          {/* Section 1: Identification & Basics */}
          <div>
            <h3 className="text-xs font-semibold text-stone-900 uppercase tracking-wider mb-3 pb-1 border-b border-stone-100">
              1. Identification & Core Details
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-stone-700 font-medium">
                    Ear Tag Number <span className="text-red-500">*</span>
                  </label>
                  <VoiceDictationButton 
                    onTranscript={(txt) => setTagNumber(txt.replace(/\s+/g, '-').toUpperCase())}
                    title="Dictate ear tag"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="e.g. ANG-204"
                  value={tagNumber}
                  onChange={(e) => setTagNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono font-bold text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white uppercase"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-stone-700 font-medium">Animal Name / Call Name</label>
                  <VoiceDictationButton 
                    onTranscript={(txt) => setName(txt.charAt(0).toUpperCase() + txt.slice(1))}
                    title="Dictate animal name"
                  />
                </div>
                <input
                  type="text"
                  placeholder="e.g. Belle Haven"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Electronic RFID / EID</label>
                <input
                  type="text"
                  placeholder="e.g. 840003290119204"
                  value={rfid}
                  onChange={(e) => setRfid(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mt-3">
              <div>
                <label className="block text-stone-700 font-medium mb-1">Species</label>
                <select
                  value={species}
                  onChange={(e) => {
                    const nextSpecies = e.target.value as Species;
                    if (nextSpecies === 'Equine' && !editAnimal && !initialParent && breed === 'Black Angus') setBreed('');
                    setSpecies(nextSpecies);
                  }}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                >
                  <option value="Cattle">Cattle</option>
                  <option value="Sheep">Sheep</option>
                  <option value="Goat">Goat</option>
                  <option value="Swine">Pigs</option>
                  <option value="Equine">Horses</option>
                </select>
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Breed</label>
                <input
                  type="text"
                  placeholder={species === 'Equine' ? 'e.g. Quarter Horse' : 'e.g. Black Angus'}
                  value={breed}
                  onChange={(e) => setBreed(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Sex</label>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as Sex)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                >
                  <option value="Female">Female (Dam / Cow / Ewe / Sow)</option>
                  <option value="Male">Male (Sire / Bull / Ram / Boar)</option>
                  <option value="Steer">Steer (Castrated Bovine)</option>
                  <option value="Wether">Wether (Castrated Sheep/Goat)</option>
                  <option value="Barrow">Barrow (Castrated Pig)</option>
                </select>
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Date of Birth</label>
                <input
                  type="date"
                  required
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
              {species === 'Sheep' && (
                <label className="block text-stone-700 font-medium sm:col-span-2">
                  Scrapie Tag Number (optional)
                  <input type="text" value={scrapieTag} onChange={(e) => setScrapieTag(e.target.value)}
                    className="mt-1 w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900" />
                </label>
              )}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-stone-700 font-medium">Location / Pasture</label>
                  <VoiceDictationButton 
                    onTranscript={(txt) => setPasture(txt)}
                    title="Dictate pasture"
                  />
                </div>
                <input
                  type="text"
                  placeholder="e.g. North Ridge Pasture"
                  value={pasture}
                  onChange={(e) => setPasture(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => {
                    const nextStatus = e.target.value as AnimalStatus;
                    const saved = editAnimal && nextStatus === editAnimal.status ? currentStatusRecord(editAnimal) : undefined;
                    setStatus(nextStatus);
                    setStatusDate(saved?.date ?? (editAnimal && nextStatus === editAnimal.status ? '' : localDate()));
                    setSaleAmount(saved?.saleAmount !== undefined ? String(saved.saleAmount) : '');
                    setSoldTo(saved?.soldTo ?? '');
                  }}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                >
                  <option value="Active">Active (In Herd)</option>
                  <option value="Nursing">Nursing / Nursing Young</option>
                  <option value="Quarantined">Quarantined / Sick Bay</option>
                  <option value="Sold">Sold</option>
                  <option value="Cull">Cull</option>
                  <option value="Deceased">Deceased</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 sm:col-span-2 gap-4">
                <label className="block text-stone-700 font-medium">
                  Status Date (optional)
                  <input type="date" value={statusDate} onChange={(e) => setStatusDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900" />
                </label>
                {status === 'Sold' && <>
                  <label className="block text-stone-700 font-medium">
                    Sale Amount ($, optional)
                    <input type="number" min="0" step="0.01" value={saleAmount} onChange={(e) => setSaleAmount(e.target.value)}
                      className="mt-1 w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900" />
                  </label>
                  <label className="block text-stone-700 font-medium">
                    Sold To (optional)
                    <input type="text" value={soldTo} onChange={(e) => setSoldTo(e.target.value)}
                      className="mt-1 w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900" />
                  </label>
                </>}
              </div>
            </div>
          </div>

          {/* Section 2: Pedigree & Lineage (Dam & Sire) */}
          <div>
            <h3 className="text-xs font-semibold text-stone-900 uppercase tracking-wider mb-3 pb-1 border-b border-stone-100">
              2. Pedigree & Lineage (Parents)
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Sire (Father) */}
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg space-y-2">
                <div className="font-semibold text-stone-900">Sire (Father)</div>
                {potentialSires.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-0.5">Select from herd sires:</label>
                    <select
                      value={sireTag}
                      onChange={(e) => {
                        setSireTag(e.target.value);
                        const match = potentialSires.find(s => s.tagNumber === e.target.value);
                        if (match) setSireName(match.name);
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-stone-200 rounded text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                    >
                      <option value="">-- Choose or type below --</option>
                      {potentialSires.map(s => (
                        <option key={s.id} value={s.tagNumber}>
                          {s.tagNumber} — {s.name} ({s.breed})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-0.5">Sire Tag #</label>
                    <input
                      type="text"
                      placeholder="e.g. ANG-101"
                      value={sireTag}
                      onChange={(e) => setSireTag(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-stone-200 rounded font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-0.5">Sire Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Titan King"
                      value={sireName}
                      onChange={(e) => setSireName(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-stone-200 rounded text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                    />
                  </div>
                </div>
              </div>

              {/* Dam (Mother) */}
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg space-y-2">
                <div className="font-semibold text-stone-900">Dam (Mother)</div>
                {potentialDams.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-0.5">Select from herd dams:</label>
                    <select
                      value={damTag}
                      onChange={(e) => {
                        setDamTag(e.target.value);
                        const match = potentialDams.find(d => d.tagNumber === e.target.value);
                        if (match) setDamName(match.name);
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-stone-200 rounded text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                    >
                      <option value="">-- Choose or type below --</option>
                      {potentialDams.map(d => (
                        <option key={d.id} value={d.tagNumber}>
                          {d.tagNumber} — {d.name} ({d.breed})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-0.5">Dam Tag #</label>
                    <input
                      type="text"
                      placeholder="e.g. ANG-204"
                      value={damTag}
                      onChange={(e) => setDamTag(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-stone-200 rounded font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-0.5">Dam Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Belle Haven"
                      value={damName}
                      onChange={(e) => setDamName(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-stone-200 rounded text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Extended Grandparent Pedigree */}
            <details className="mt-3 text-stone-600">
              <summary className="cursor-pointer font-medium text-emerald-800 hover:underline">
                + Add Extended Grandparent Lineage (Optional)
              </summary>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 p-3 bg-stone-50 border border-stone-200 rounded-lg">
                <div>
                  <label className="block text-[10px] text-stone-500 mb-0.5">Paternal Grandsire</label>
                  <input
                    type="text"
                    value={paternalGrandSire}
                    onChange={(e) => setPaternalGrandSire(e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-stone-200 rounded text-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-stone-500 mb-0.5">Paternal Granddam</label>
                  <input
                    type="text"
                    value={paternalGrandDam}
                    onChange={(e) => setPaternalGrandDam(e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-stone-200 rounded text-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-stone-500 mb-0.5">Maternal Grandsire</label>
                  <input
                    type="text"
                    value={maternalGrandSire}
                    onChange={(e) => setMaternalGrandSire(e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-stone-200 rounded text-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-stone-500 mb-0.5">Maternal Granddam</label>
                  <input
                    type="text"
                    value={maternalGrandDam}
                    onChange={(e) => setMaternalGrandDam(e.target.value)}
                    className="w-full px-2 py-1 bg-white border border-stone-200 rounded text-stone-900"
                  />
                </div>
              </div>
            </details>
          </div>

          {/* Section 3: Weights & Physical Characteristics */}
          <div>
            <h3 className="text-xs font-semibold text-stone-900 uppercase tracking-wider mb-3 pb-1 border-b border-stone-100">
              3. Weight & Physical Characteristics
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-stone-700 font-medium mb-1">Current Weight (lbs)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 1350"
                  value={currentWeightLbs}
                  onChange={(e) => setCurrentWeightLbs(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Birth Weight (lbs)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 78"
                  value={birthWeightLbs}
                  onChange={(e) => setBirthWeightLbs(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Weaning Weight (lbs)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 580"
                  value={weaningWeightLbs}
                  onChange={(e) => setWeaningWeightLbs(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
              <div>
                <label className="block text-stone-700 font-medium mb-1">Color & Markings</label>
                <input
                  type="text"
                  placeholder="e.g. Solid black, white patch on forehead"
                  value={colorMarkings}
                  onChange={(e) => setColorMarkings(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-medium mb-1">Breed Registry / Association Name</label>
                <input
                  type="text"
                  placeholder="e.g. American Angus Association"
                  value={registeredAssociation}
                  onChange={(e) => setRegisteredAssociation(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>
            </div>

            {/* Registration Number & Horns Description */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-stone-700 font-medium">Registration Number (Optional)</label>
                  <span className="text-[10px] text-stone-400">Alpha-numeric or numeric</span>
                </div>
                <input
                  type="text"
                  placeholder="e.g. AAA-2019401 or 982310"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-stone-700 font-medium">Horns Description (Optional)</label>
                  <span className="text-[10px] text-stone-400">Horn status or notes</span>
                </div>
                <input
                  type="text"
                  placeholder="e.g. Polled, Horned, Dehorned, Scurs..."
                  value={hornsDescription}
                  onChange={(e) => setHornsDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {['Polled', 'Horned', 'Dehorned', 'Scurs', 'Tipped', 'Disbudded'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setHornsDescription(preset)}
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-md border transition-colors ${
                        hornsDescription === preset
                          ? 'bg-purple-900 text-yellow-300 border-purple-950 font-bold'
                          : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between mb-1">
                <label className="text-stone-700 font-medium">Health & Temperament Notes</label>
                <VoiceDictationButton 
                  onTranscript={(txt) => setNotes(prev => prev ? `${prev} ${txt}` : txt)}
                  title="Dictate health notes"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Pedigree characteristics, calving ease notes, pasture habits..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-md text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white"
              />
            </div>
          </div>

          {/* Form Actions (Sticky on Mobile) */}
          <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-3 sticky bottom-0 bg-white/95 backdrop-blur-xs py-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors min-h-[44px] flex items-center justify-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs min-h-[44px] flex items-center justify-center"
            >
              {saving ? 'Saving...' : editAnimal ? 'Save Changes' : 'Register Animal'}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
