/**
 * Field Birth & Intake Notes Management View for QK Farm Management
 * Allows farmers to log field birth notes with mandatory Mother & Description, 
 * and optional Birthdate, Father, Breed, and Gender, then migrate them into full Animal records.
 */

import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { useFarmSharing } from '../context/FarmSharingContext';
import { FieldNote, Sex, Species } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import {
  FileText,
  Plus,
  ArrowRightCircle,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  Beef,
  Sparkles,
  Search,
  Filter,
  AlertCircle,
  X,
  Tag,
  Calendar,
  Heart,
  User,
  Info
} from 'lucide-react';

interface FieldNotesViewProps {
  onMigrateToAnimal: (note: FieldNote) => void;
  onSelectAnimalByTag?: (tag: string) => void;
}

export const FieldNotesView: React.FC<FieldNotesViewProps> = ({
  onMigrateToAnimal,
  onSelectAnimalByTag
}) => {
  const { fieldNotes, addFieldNote, updateFieldNote, deleteFieldNote, animals } = useFarm();
  const { selectedFarm } = useFarmSharing();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<FieldNote | null>(null);

  // Form Fields
  const [motherTag, setMotherTag] = useState('');
  const [description, setDescription] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [fatherTag, setFatherTag] = useState('');
  const [breed, setBreed] = useState('');
  const [sex, setSex] = useState<Sex | ''>('');
  const [species, setSpecies] = useState<Species>('Cattle');
  const [suggestedTag, setSuggestedTag] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [hornsDescription, setHornsDescription] = useState('');

  // Validation state
  const [formErrors, setFormErrors] = useState<{ motherTag?: string; description?: string }>({});

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Migrated'>('All');

  const openNewNoteForm = () => {
    setEditingNote(null);
    setMotherTag('');
    setDescription('');
    setBirthDate(new Date().toISOString().split('T')[0]);
    setFatherTag('');
    setBreed('');
    setSex('');
    setSpecies('Cattle');
    setSuggestedTag('');
    setRegistrationNumber('');
    setHornsDescription('');
    setFormErrors({});
    setIsFormOpen(true);
  };

  const openEditNoteForm = (note: FieldNote) => {
    setEditingNote(note);
    setMotherTag(note.motherTag || '');
    setDescription(note.description || '');
    setBirthDate(note.birthDate || '');
    setFatherTag(note.fatherTag || '');
    setBreed(note.breed || '');
    setSex(note.sex || '');
    setSpecies(note.species || 'Cattle');
    setSuggestedTag(note.suggestedTag || '');
    setRegistrationNumber(note.registrationNumber || '');
    setHornsDescription(note.hornsDescription || '');
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();

    const errors: { motherTag?: string; description?: string } = {};
    if (!motherTag.trim()) {
      errors.motherTag = 'Mother (Dam Tag) is mandatory.';
    }
    if (!description.trim()) {
      errors.description = 'Description / birth observation is mandatory.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    if (editingNote) {
      updateFieldNote(editingNote.id, {
        motherTag: motherTag.trim().toUpperCase(),
        description: description.trim(),
        birthDate: birthDate || undefined,
        fatherTag: fatherTag.trim() ? fatherTag.trim().toUpperCase() : undefined,
        breed: breed.trim() || undefined,
        sex: sex || undefined,
        species: species || undefined,
        suggestedTag: suggestedTag.trim() ? suggestedTag.trim().toUpperCase() : undefined,
        registrationNumber: registrationNumber.trim() || undefined,
        hornsDescription: hornsDescription.trim() || undefined,
      });
    } else {
      addFieldNote({
        motherTag: motherTag.trim().toUpperCase(),
        description: description.trim(),
        birthDate: birthDate || undefined,
        fatherTag: fatherTag.trim() ? fatherTag.trim().toUpperCase() : undefined,
        breed: breed.trim() || undefined,
        sex: sex || undefined,
        species: species || undefined,
        suggestedTag: suggestedTag.trim() ? suggestedTag.trim().toUpperCase() : undefined,
        registrationNumber: registrationNumber.trim() || undefined,
        hornsDescription: hornsDescription.trim() || undefined,
      });
    }

    setIsFormOpen(false);
  };

  // Filtered Notes
  const filteredNotes = fieldNotes.filter((note) => {
    const matchesStatus = statusFilter === 'All' || note.status === statusFilter;
    const query = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !query ||
      note.motherTag.toLowerCase().includes(query) ||
      note.description.toLowerCase().includes(query) ||
      (note.fatherTag && note.fatherTag.toLowerCase().includes(query)) ||
      (note.breed && note.breed.toLowerCase().includes(query)) ||
      (note.suggestedTag && note.suggestedTag.toLowerCase().includes(query)) ||
      (note.registrationNumber && note.registrationNumber.toLowerCase().includes(query)) ||
      (note.hornsDescription && note.hornsDescription.toLowerCase().includes(query));

    return matchesStatus && matchesQuery;
  });

  const pendingCount = fieldNotes.filter((n) => n.status === 'Pending').length;
  const migratedCount = fieldNotes.filter((n) => n.status === 'Migrated').length;

  return (
    <div className="space-y-6">
      
      {/* Top Banner Card */}
      <div className="p-6 bg-gradient-to-r from-purple-900 via-purple-950 to-stone-900 text-white rounded-2xl shadow-md border border-purple-800">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-yellow-400 text-purple-950 rounded-xl shadow-xs">
                <FileText className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-white">Field Birth & Intake Notes</h1>
            </div>
            <p className="text-xs text-purple-200 max-w-2xl">
              Quickly jot down field birth observations, calf/lamb/kid notes, and mother tags directly from pastures. Convert pending notes into registered livestock animals with one click!
            </p>
          </div>

          <button
            onClick={openNewNoteForm}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-purple-950 font-bold text-xs rounded-xl transition-all shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4 text-purple-950" />
            <span>New Field Note</span>
          </button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-purple-800/80 text-xs">
          <div className="bg-purple-900/50 p-3 rounded-xl border border-purple-700/50">
            <p className="text-purple-300 text-[11px]">Total Notes</p>
            <p className="text-lg font-bold text-white mt-0.5">{fieldNotes.length}</p>
          </div>
          <div className="bg-amber-950/40 p-3 rounded-xl border border-amber-500/40">
            <p className="text-amber-300 text-[11px]">Pending Migration</p>
            <p className="text-lg font-bold text-amber-300 mt-0.5">{pendingCount}</p>
          </div>
          <div className="bg-emerald-950/40 p-3 rounded-xl border border-emerald-500/40">
            <p className="text-emerald-300 text-[11px]">Migrated to Animals</p>
            <p className="text-lg font-bold text-emerald-300 mt-0.5">{migratedCount}</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-stone-200 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes by mother tag, breed, description..."
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:border-purple-800 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto text-xs">
          <span className="text-stone-500 font-semibold text-[11px] shrink-0 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Filter:
          </span>
          <button
            onClick={() => setStatusFilter('All')}
            className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors shrink-0 ${
              statusFilter === 'All'
                ? 'bg-purple-900 text-yellow-300'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            All ({fieldNotes.length})
          </button>
          <button
            onClick={() => setStatusFilter('Pending')}
            className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors shrink-0 ${
              statusFilter === 'Pending'
                ? 'bg-amber-500 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Pending ({pendingCount})
          </button>
          <button
            onClick={() => setStatusFilter('Migrated')}
            className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors shrink-0 ${
              statusFilter === 'Migrated'
                ? 'bg-emerald-600 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Migrated ({migratedCount})
          </button>
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-2xl border border-dashed border-stone-200 p-8">
          <FileText className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-stone-800">No field notes found</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-4">
            No field notes match your filter. Click "New Field Note" above to record a new birth or intake note from the pasture.
          </p>
          <button
            onClick={openNewNoteForm}
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-900 text-yellow-300 font-bold text-xs rounded-xl shadow-2xs hover:bg-purple-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Note</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNotes.map((note) => {
            const isMigrated = note.status === 'Migrated';

            return (
              <div
                key={note.id}
                className={`p-5 rounded-2xl border transition-all shadow-2xs flex flex-col justify-between ${
                  isMigrated
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : 'bg-white border-stone-200 hover:border-purple-300'
                }`}
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-400">Mother / Dam:</span>
                        <span className="text-sm font-black text-purple-950 bg-purple-100 px-2 py-0.5 rounded-md border border-purple-200">
                          {note.motherTag}
                        </span>
                      </div>
                      {note.species && (
                        <span className="inline-block mt-1 text-[11px] font-semibold text-stone-500">
                          Species: {speciesLabel(note.species)}
                        </span>
                      )}
                    </div>

                    {/* Status Badge */}
                    {isMigrated ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-lg border border-emerald-300 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Migrated to Animal</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 text-amber-800 text-[11px] font-bold rounded-lg border border-amber-300 shrink-0">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Pending Migration</span>
                      </span>
                    )}
                  </div>

                  {/* Description Box */}
                  <div className="p-3 bg-stone-50 rounded-xl border border-stone-100 text-xs text-stone-800 leading-relaxed font-medium">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                      Field Description & Observation *
                    </p>
                    {note.description}
                  </div>

                  {/* Optional Attributes Badges */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    {note.birthDate && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-stone-100 text-stone-700 rounded-md text-[11px] font-medium border border-stone-200">
                        <Calendar className="w-3 h-3 text-stone-500" /> DOB: {note.birthDate}
                      </span>
                    )}

                    {note.fatherTag && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-stone-100 text-stone-700 rounded-md text-[11px] font-medium border border-stone-200">
                        <User className="w-3 h-3 text-stone-500" /> Father: {note.fatherTag}
                      </span>
                    )}

                    {note.breed && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-50 text-purple-900 rounded-md text-[11px] font-bold border border-purple-200">
                        Breed: {note.breed}
                      </span>
                    )}

                    {note.sex && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-stone-100 text-stone-700 rounded-md text-[11px] font-medium border border-stone-200">
                        Sex: {note.sex}
                      </span>
                    )}

                    {note.suggestedTag && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-900 rounded-md text-[11px] font-bold border border-yellow-300">
                        <Tag className="w-3 h-3 text-yellow-700" /> Tag: {note.suggestedTag}
                      </span>
                    )}

                    {note.registrationNumber && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-50 text-purple-950 rounded-md text-[11px] font-semibold border border-purple-200">
                        Reg #: <span className="font-mono font-bold">{note.registrationNumber}</span>
                      </span>
                    )}

                    {note.hornsDescription && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-stone-100 text-stone-700 rounded-md text-[11px] font-medium border border-stone-200">
                        Horns: {note.hornsDescription}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditNoteForm(note)}
                      className="p-1.5 text-stone-500 hover:text-purple-900 hover:bg-stone-100 rounded-lg transition-colors"
                      title="Edit Note"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    {!selectedFarm && <button
                      onClick={() => {
                        if (confirm('Delete this field note?')) {
                          deleteFieldNote(note.id);
                        }
                      }}
                      className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Delete Note"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>}
                  </div>

                  {/* Primary Migration Action */}
                  {isMigrated ? (
                    note.migratedAnimalTag && (
                      <button
                        onClick={() => onSelectAnimalByTag?.(note.migratedAnimalTag!)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl transition-colors shadow-2xs"
                      >
                        <Beef className="w-3.5 h-3.5 text-yellow-300" />
                        <span>View Animal {note.migratedAnimalTag}</span>
                      </button>
                    )
                  ) : (
                    <button
                      onClick={() => onMigrateToAnimal(note)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-yellow-400 hover:bg-yellow-300 text-purple-950 font-bold text-xs rounded-xl shadow-xs transition-colors"
                    >
                      <ArrowRightCircle className="w-4 h-4 text-purple-950" />
                      <span>Migrate to Animal</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Note Create/Edit Modal Form */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-stone-200 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="px-6 py-4 bg-purple-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-yellow-400" />
                <h3 className="text-base font-bold">
                  {editingNote ? 'Edit Field Birth Note' : 'Add New Field Birth Note'}
                </h3>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="p-1 text-purple-200 hover:text-white hover:bg-purple-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveNote} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              
              {/* Mandatory Notice */}
              <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs text-purple-950 flex items-start gap-2">
                <Info className="w-4 h-4 text-purple-800 shrink-0 mt-0.5" />
                <span>
                  <strong>Mother Tag</strong> and <strong>Description</strong> are mandatory. You can add Birthdate, Father Tag, Breed, and Sex if known now, or complete them during animal migration.
                </span>
              </div>

              {/* Mother Tag (MANDATORY) */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1">
                  Mother / Dam Ear Tag <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={motherTag}
                  onChange={(e) => {
                    setMotherTag(e.target.value);
                    if (formErrors.motherTag) setFormErrors((prev) => ({ ...prev, motherTag: undefined }));
                  }}
                  placeholder="e.g. ANG-202 or DAM-42"
                  className={`w-full px-3 py-2 text-xs border rounded-xl font-bold uppercase ${
                    formErrors.motherTag
                      ? 'border-rose-500 bg-rose-50/50'
                      : 'border-stone-300 focus:border-purple-800 focus:bg-white'
                  }`}
                />
                {formErrors.motherTag && (
                  <p className="text-[11px] text-rose-600 font-semibold mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {formErrors.motherTag}
                  </p>
                )}
              </div>

              {/* Description / Note (MANDATORY) */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1">
                  Description / Birth Observation <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (formErrors.description) setFormErrors((prev) => ({ ...prev, description: undefined }));
                  }}
                  placeholder="Describe birth details, pasture location, calf markings, health, nursing vigor..."
                  className={`w-full px-3 py-2 text-xs border rounded-xl ${
                    formErrors.description
                      ? 'border-rose-500 bg-rose-50/50'
                      : 'border-stone-300 focus:border-purple-800 focus:bg-white'
                  }`}
                />
                {formErrors.description && (
                  <p className="text-[11px] text-rose-600 font-semibold mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {formErrors.description}
                  </p>
                )}
              </div>

              {/* Optional Fields Divider */}
              <div className="border-t border-stone-200 pt-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-3">
                  Additional Details (If Known)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Birthdate */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Birthdate</label>
                    <input
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-xl focus:border-purple-800"
                    />
                  </div>

                  {/* Father Tag */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Father / Sire Tag</label>
                    <input
                      type="text"
                      value={fatherTag}
                      onChange={(e) => setFatherTag(e.target.value)}
                      placeholder="e.g. ANG-101"
                      className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-xl uppercase font-bold focus:border-purple-800"
                    />
                  </div>

                  {/* Breed */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Breed</label>
                    <input
                      type="text"
                      value={breed}
                      onChange={(e) => setBreed(e.target.value)}
                      placeholder="e.g. Black Angus, Dorper"
                      className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-xl focus:border-purple-800"
                    />
                  </div>

                  {/* Gender / Sex */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Gender / Sex</label>
                    <select
                      value={sex}
                      onChange={(e) => setSex(e.target.value as Sex)}
                      className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-xl focus:border-purple-800 bg-white"
                    >
                      <option value="">Unknown / Select</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Wether">Wether</option>
                      <option value="Steer">Steer</option>
                      <option value="Barrow">Barrow</option>
                    </select>
                  </div>

                  {/* Species */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Species</label>
                    <select
                      value={species}
                      onChange={(e) => setSpecies(e.target.value as Species)}
                      className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-xl focus:border-purple-800 bg-white"
                    >
                      <option value="Cattle">Cattle</option>
                      <option value="Sheep">Sheep</option>
                      <option value="Goat">Goat</option>
                      <option value="Swine">Pigs</option>
                      <option value="Equine">Horses</option>
                    </select>
                  </div>

                  {/* Suggested Tag */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Suggested Tag #</label>
                    <input
                      type="text"
                      value={suggestedTag}
                      onChange={(e) => setSuggestedTag(e.target.value)}
                      placeholder="e.g. ANG-501"
                      className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-xl uppercase font-bold focus:border-purple-800"
                    />
                  </div>

                  {/* Registration Number (Optional, alpha-numeric or numeric) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-stone-700">Registration # (Optional)</label>
                      <span className="text-[10px] text-stone-400">Alpha-numeric / numeric</span>
                    </div>
                    <input
                      type="text"
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                      placeholder="e.g. AAA-198204 or 893021"
                      className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-xl font-mono focus:border-purple-800"
                    />
                  </div>

                  {/* Horns Description (Optional) */}
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-stone-700">Horns Description (Optional)</label>
                      <span className="text-[10px] text-stone-400">Horn status or observation</span>
                    </div>
                    <input
                      type="text"
                      value={hornsDescription}
                      onChange={(e) => setHornsDescription(e.target.value)}
                      placeholder="e.g. Polled, Horned, Dehorned, Scurs, Tipped..."
                      className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-xl focus:border-purple-800"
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
              </div>

              {/* Form Buttons */}
              <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-purple-950 bg-yellow-400 hover:bg-yellow-300 rounded-xl shadow-xs transition-colors"
                >
                  {editingNote ? 'Update Note' : 'Save Field Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
