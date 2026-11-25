import React, { useState, useMemo, useRef } from 'react';
import { useFarm } from '../context/FarmContext';
import { useSubscription } from '../context/SubscriptionContext';
import { Animal, Species, Sex, AnimalStatus } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { 
  X, 
  Upload, 
  FileSpreadsheet, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  Layers, 
  ClipboardPaste, 
  ArrowRight, 
  ShieldCheck, 
  RefreshCw,
  Printer,
  ChevronRight,
  Info,
  Sliders,
  Tag
} from 'lucide-react';
import { 
  parseCSVTable, 
  detectColumnMapping, 
  transformRowsToAnimals, 
  generateFlockHerdBatch, 
  generateHerdMigrationTemplateCSV,
  ColumnMapping, 
  ParsedMigrationRow, 
  HerdSequenceConfig 
} from '../utils/herdMigration';

interface HerdMigrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenBatchPrintQRTags?: () => void;
  onViewLivestock?: () => void;
}

type MigrationTab = 'csv' | 'sequence' | 'paste';

export const HerdMigrationModal: React.FC<HerdMigrationModalProps> = ({
  isOpen,
  onClose,
  onOpenBatchPrintQRTags,
  onViewLivestock
}) => {
  const { animals, pastures, batchAddAnimals } = useFarm();
  const { maxAnimals, openSubscriptionModal, isPro } = useSubscription();

  const [activeTab, setActiveTab] = useState<MigrationTab>('csv');
  const [updateExistingOnTagMatch, setUpdateExistingOnTagMatch] = useState(false);
  
  // File upload state
  const [fileName, setFileName] = useState<string>('');
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping | null>(null);
  const [showColumnConfig, setShowColumnConfig] = useState(false);

  // Paste state
  const [pastedText, setPastedText] = useState<string>('');

  // Sequence state
  const [seqConfig, setSeqConfig] = useState<HerdSequenceConfig>({
    prefix: 'HERD-',
    startNumber: 101,
    count: 25,
    digits: 3,
    suffix: '',
    species: 'Cattle',
    breed: 'Black Angus',
    sex: 'Female',
    birthSeasonYear: 'Spring 2024',
    pasture: pastures.length > 0 ? pastures[0].name : 'Main Pasture',
    averageWeightLbs: 1150,
    status: 'Active',
    hornsDescription: 'Polled (Hornless)',
    notesPrefix: 'Spring Herd Migration'
  });

  // Migration status
  const [isProcessing, setIsProcessing] = useState(false);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const [migrationResult, setMigrationResult] = useState<{
    added: number;
    updated: number;
    skipped: number;
    totalProcessed: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const processingRef = useRef(false);

  // Lookup set of existing ear tags
  const existingTagsSet = useMemo(() => {
    const s = new Set<string>();
    animals.forEach(a => s.add(a.tagNumber.trim().toUpperCase()));
    return s;
  }, [animals]);

  // Transform rows based on current tab
  const parsedPreviewRows: ParsedMigrationRow[] = useMemo(() => {
    if (activeTab === 'csv') {
      if (!rawRows.length || !columnMapping) return [];
      return transformRowsToAnimals(
        rawRows,
        columnMapping,
        existingTagsSet,
        pastures.length > 0 ? pastures[0].name : 'Main Pasture'
      );
    }

    if (activeTab === 'paste') {
      if (!pastedText.trim()) return [];
      const table = parseCSVTable(pastedText.trim());
      if (table.length === 0) return [];
      
      // Determine if first row is header
      const firstRow = table[0];
      const hasHeaderWord = firstRow.some(cell => 
        /tag|id|name|breed|species|sex|weight|dob|date|pasture|dam|sire/i.test(cell)
      );

      const headers = hasHeaderWord ? firstRow : firstRow.map((_, i) => `Column ${i + 1}`);
      const dataRows = hasHeaderWord ? table.slice(1) : table;
      const detected = detectColumnMapping(headers);

      return transformRowsToAnimals(
        dataRows,
        detected,
        existingTagsSet,
        pastures.length > 0 ? pastures[0].name : 'Main Pasture'
      );
    }

    if (activeTab === 'sequence') {
      return generateFlockHerdBatch(seqConfig, existingTagsSet);
    }

    return [];
  }, [activeTab, rawRows, columnMapping, existingTagsSet, pastures, pastedText, seqConfig]);

  if (!isOpen) return null;

  // Subscription calculation
  const totalIncoming = parsedPreviewRows.length;
  const currentTotal = animals.length;
  const newIncoming = new Set(parsedPreviewRows
    .map((row) => row.animal.tagNumber.trim().toUpperCase())
    .filter((tag) => tag && !existingTagsSet.has(tag))).size;
  const projectedTotal = currentTotal + newIncoming;
  const isExceedingLimit = newIncoming > 0 && maxAnimals !== Infinity && projectedTotal > maxAnimals;

  // Handlers
  const handleDownloadTemplate = () => {
    const csv = generateHerdMigrationTemplateCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qk_farm_herd_flock_migration_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const table = parseCSVTable(text);
      if (table.length > 0) {
        const headers = table[0];
        const rows = table.slice(1);
        const mapping = detectColumnMapping(headers);

        setRawHeaders(headers);
        setRawRows(rows);
        setColumnMapping(mapping);
      }
    };
    reader.readAsText(file);
  };

  const handleExecuteMigration = async () => {
    if (parsedPreviewRows.length === 0 || processingRef.current) return;

    if (isExceedingLimit) {
      openSubscriptionModal();
      return;
    }

    setIsProcessing(true);
    processingRef.current = true;
    setMigrationError(null);
    try {
        const animalsToMigrate = parsedPreviewRows.map(r => r.animal);
        const result = await batchAddAnimals(animalsToMigrate, {
          updateExistingOnTagMatch
        });

        setMigrationResult({
          added: result.added,
          updated: result.updated,
          skipped: result.skipped,
          totalProcessed: result.totalProcessed
        });
    } catch (err) {
      console.error('Migration error:', err);
      setMigrationError(err instanceof Error ? err.message : 'The herd could not be migrated.');
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFileName('');
    setRawHeaders([]);
    setRawRows([]);
    setColumnMapping(null);
    setPastedText('');
    setMigrationResult(null);
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-stone-900/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="relative my-auto bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-stone-200 bg-gradient-to-r from-emerald-900 to-teal-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shadow-inner">
              <Layers className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Mass Herd & Flock Migration</span>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/30 text-emerald-200 rounded-full border border-emerald-400/30">
                  Bulk Ingestion
                </span>
              </h2>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                Quickly import your existing livestock registry from spreadsheets, commercial tags, or past records.
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadTemplate}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-950 bg-emerald-300 hover:bg-emerald-200 rounded-lg transition-colors shadow-2xs"
              title="Download pre-formatted CSV template with sample cattle, sheep, goats, and pigs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV Template</span>
            </button>
            <button
              onClick={onClose}
              disabled={isProcessing}
              className="p-1.5 text-emerald-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Success View */}
        {migrationResult ? (
          <div className="p-8 text-center flex-1 flex flex-col items-center justify-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shadow-lg animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <h3 className="text-xl font-bold text-stone-900">
                Herd Migration Successfully Completed!
              </h3>
              <p className="text-xs text-stone-500 mt-1 max-w-md mx-auto">
                Your livestock records have been added to the registry and queued for automatic offline and cloud sync.
              </p>
            </div>

            {/* Stats Pills */}
            <div className="grid grid-cols-3 gap-3 w-full max-w-md text-left">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Newly Added</span>
                <span className="text-2xl font-extrabold text-emerald-950">{migrationResult.added}</span>
                <span className="text-[10px] text-emerald-700 block">Animals</span>
              </div>
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
                <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">Updated</span>
                <span className="text-2xl font-extrabold text-blue-950">{migrationResult.updated}</span>
                <span className="text-[10px] text-blue-700 block">Existing</span>
              </div>
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl">
                <span className="text-[10px] font-bold text-stone-600 uppercase tracking-wider block">Skipped</span>
                <span className="text-2xl font-extrabold text-stone-800">{migrationResult.skipped}</span>
                <span className="text-[10px] text-stone-500 block">Duplicates</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {onOpenBatchPrintQRTags && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenBatchPrintQRTags();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-purple-950 bg-amber-300 hover:bg-amber-400 rounded-xl transition-colors shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print QR Tags for Herd</span>
                </button>
              )}

              <button
                onClick={() => {
                  onClose();
                  if (onViewLivestock) onViewLivestock();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-emerald-900 hover:bg-emerald-800 rounded-xl transition-colors shadow-xs"
              >
                <span>View Livestock Registry</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Migrate Another Herd</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tab Selection */}
            <div className="px-5 pt-4 pb-2 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between flex-wrap gap-2">
              <div className="inline-flex p-1 bg-stone-200/70 rounded-xl text-xs font-medium text-stone-600">
                <button
                  onClick={() => setActiveTab('csv')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                    activeTab === 'csv'
                      ? 'bg-white text-emerald-900 font-bold shadow-xs'
                      : 'hover:text-stone-900'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Upload Spreadsheet (CSV)</span>
                </button>
                <button
                  onClick={() => setActiveTab('sequence')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                    activeTab === 'sequence'
                      ? 'bg-white text-emerald-900 font-bold shadow-xs'
                      : 'hover:text-stone-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Flock & Herd Tag Generator</span>
                </button>
                <button
                  onClick={() => setActiveTab('paste')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                    activeTab === 'paste'
                      ? 'bg-white text-emerald-900 font-bold shadow-xs'
                      : 'hover:text-stone-900'
                  }`}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste from Excel / Sheets</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadTemplate}
                  className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-100 rounded-lg"
                >
                  <Download className="w-3 h-3" />
                  <span>Template</span>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-stone-700">
              
              {/* TAB 1: CSV FILE UPLOAD */}
              {activeTab === 'csv' && (
                <div className="space-y-4">
                  {!rawRows.length ? (
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-stone-300 hover:border-emerald-500 rounded-2xl p-8 text-center cursor-pointer bg-stone-50/50 hover:bg-emerald-50/30 transition-all group"
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,.tsv,.txt"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                      <div className="w-12 h-12 rounded-2xl bg-emerald-100 group-hover:bg-emerald-200 text-emerald-800 flex items-center justify-center mx-auto mb-3 transition-colors shadow-2xs">
                        <Upload className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-stone-900">
                        Click to select your herd spreadsheet (.csv or .tsv)
                      </h4>
                      <p className="text-stone-500 text-[11px] mt-1 max-w-sm mx-auto">
                        Works with files exported from Excel, Google Sheets, CattleMax, Herdwatch, AgriWebb, or USDA breed registries.
                      </p>
                      <div className="mt-3 inline-flex items-center gap-1.5 text-emerald-800 font-bold text-xs bg-emerald-100/70 px-3 py-1 rounded-full border border-emerald-200">
                        <Download className="w-3.5 h-3.5" />
                        <span>Or click here to download the standard QK Farm CSV Template</span>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                          <FileSpreadsheet className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-bold text-stone-900 block">{fileName}</span>
                          <span className="text-[11px] text-stone-500">
                            {rawRows.length} total rows detected • {rawHeaders.length} columns recognized
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setShowColumnConfig(!showColumnConfig)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 font-medium"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>{showColumnConfig ? 'Hide Mapping' : 'Adjust Mapping'}</span>
                        </button>
                        <button
                          onClick={handleReset}
                          className="px-2.5 py-1.5 text-stone-500 hover:text-red-600 font-medium"
                        >
                          Change File
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Optional Column Mapping Configurator */}
                  {showColumnConfig && columnMapping && (
                    <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Column Matching Settings</span>
                        </span>
                        <span className="text-[11px] text-emerald-800">
                          Verify which spreadsheet column matches each livestock property
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { key: 'tagNumber', label: 'Ear Tag Number *' },
                          { key: 'name', label: 'Animal Name' },
                          { key: 'species', label: 'Species' },
                          { key: 'breed', label: 'Breed' },
                          { key: 'sex', label: 'Sex / Gender' },
                          { key: 'dateOfBirth', label: 'DOB / Age' },
                          { key: 'currentWeightLbs', label: 'Weight (lbs)' },
                          { key: 'pasture', label: 'Pasture / Pen' },
                          { key: 'status', label: 'Status' },
                          { key: 'damTag', label: 'Dam / Mother Tag' },
                          { key: 'sireTag', label: 'Sire / Father Tag' },
                          { key: 'registrationNumber', label: 'Registration #' },
                        ].map(({ key, label }) => {
                          const colKey = key as keyof ColumnMapping;
                          const currentVal = columnMapping[colKey];
                          return (
                            <div key={key} className="space-y-1">
                              <label className="text-[10px] font-semibold text-stone-600 block truncate">
                                {label}
                              </label>
                              <select
                                value={currentVal}
                                onChange={(e) => {
                                  const idx = parseInt(e.target.value, 10);
                                  setColumnMapping(prev => prev ? { ...prev, [colKey]: idx } : null);
                                }}
                                className="w-full bg-white border border-stone-200 rounded-lg p-1.5 text-xs text-stone-800 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                              >
                                <option value={-1}>-- Auto / None --</option>
                                {rawHeaders.map((header, hIdx) => (
                                  <option key={hIdx} value={hIdx}>
                                    {header || `Column ${hIdx + 1}`}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: COMMERCIAL HERD / FLOCK SEQUENCE GENERATOR */}
              {activeTab === 'sequence' && (
                <div className="space-y-4">
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-bold text-amber-950 block">Commercial Tag Sequence Generator</span>
                      <span className="text-[11px] text-amber-800">
                        Quickly bring in 20, 50, or 200 tagged animals with sequential ear tags, uniform breed, age, and assigned pasture.
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-stone-50 border border-stone-200 rounded-xl p-4">
                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Tag Prefix</label>
                      <input
                        type="text"
                        value={seqConfig.prefix}
                        onChange={(e) => setSeqConfig({ ...seqConfig, prefix: e.target.value })}
                        placeholder="e.g. ANG- or FLOCK-"
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Start Number</label>
                      <input
                        type="number"
                        value={seqConfig.startNumber}
                        onChange={(e) => setSeqConfig({ ...seqConfig, startNumber: parseInt(e.target.value, 10) || 1 })}
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Total Animals (Count)</label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={seqConfig.count}
                        onChange={(e) => setSeqConfig({ ...seqConfig, count: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none font-bold text-emerald-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Digit Padding</label>
                      <select
                        value={seqConfig.digits}
                        onChange={(e) => setSeqConfig({ ...seqConfig, digits: parseInt(e.target.value, 10) })}
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      >
                        <option value={1}>No padding (1, 2, 3...)</option>
                        <option value={2}>2 Digits (01, 02...)</option>
                        <option value={3}>3 Digits (001, 002...)</option>
                        <option value={4}>4 Digits (0001, 0002...)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Species</label>
                      <select
                        value={seqConfig.species}
                        onChange={(e) => setSeqConfig({ ...seqConfig, species: e.target.value as Species })}
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none font-medium"
                      >
                        <option value="Cattle">Cattle</option>
                        <option value="Sheep">Sheep</option>
                        <option value="Goat">Goat</option>
                        <option value="Swine">Pigs</option>
                        <option value="Equine">Horses</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Breed</label>
                      <input
                        type="text"
                        value={seqConfig.breed}
                        onChange={(e) => setSeqConfig({ ...seqConfig, breed: e.target.value })}
                        placeholder="e.g. Black Angus, Dorper"
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Sex</label>
                      <select
                        value={seqConfig.sex}
                        onChange={(e) => setSeqConfig({ ...seqConfig, sex: e.target.value as Sex })}
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      >
                        <option value="Female">Female (Cow / Ewe / Doe / Gilt)</option>
                        <option value="Male">Male (Bull / Ram / Buck / Boar)</option>
                        <option value="Steer">Steer (Castrated Bovine)</option>
                        <option value="Wether">Wether (Castrated Ovine/Caprine)</option>
                        <option value="Barrow">Barrow (Castrated Pig)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Birth Season / Year</label>
                      <input
                        type="text"
                        value={seqConfig.birthSeasonYear}
                        onChange={(e) => setSeqConfig({ ...seqConfig, birthSeasonYear: e.target.value })}
                        placeholder="e.g. Spring 2024, 2023"
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Pasture / Location</label>
                      <input
                        type="text"
                        value={seqConfig.pasture}
                        onChange={(e) => setSeqConfig({ ...seqConfig, pasture: e.target.value })}
                        placeholder="e.g. North Pasture"
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Avg Weight (lbs)</label>
                      <input
                        type="number"
                        value={seqConfig.averageWeightLbs || ''}
                        onChange={(e) => setSeqConfig({ ...seqConfig, averageWeightLbs: parseFloat(e.target.value) || undefined })}
                        placeholder="e.g. 1150"
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Horn Status</label>
                      <input
                        type="text"
                        value={seqConfig.hornsDescription || ''}
                        onChange={(e) => setSeqConfig({ ...seqConfig, hornsDescription: e.target.value })}
                        placeholder="e.g. Polled, Horned"
                        className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-700 block mb-1">Batch Tag Example</label>
                      <div className="px-2.5 py-1.5 bg-emerald-100/70 border border-emerald-200 rounded-lg text-emerald-950 font-bold font-mono text-xs">
                        {seqConfig.prefix}{String(seqConfig.startNumber).padStart(seqConfig.digits, '0')}{seqConfig.suffix}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: COPY & PASTE FROM EXCEL / SHEETS */}
              {activeTab === 'paste' && (
                <div className="space-y-3">
                  <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl">
                    <span className="font-bold text-stone-900 block">Copy & Paste from Spreadsheet</span>
                    <span className="text-[11px] text-stone-500">
                      Select cells in Excel or Google Sheets, press Ctrl+C (Cmd+C), and paste directly below. We will automatically parse columns.
                    </span>
                  </div>

                  <textarea
                    rows={6}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Tag&#9;Name&#9;Species&#9;Breed&#9;Sex&#9;DOB&#9;Weight&#9;Pasture&#10;ANG-101&#9;Daisy&#9;Cattle&#9;Angus&#9;Female&#9;2023-04-12&#9;1200&#9;Pasture A&#10;ANG-102&#9;Belle&#9;Cattle&#9;Angus&#9;Female&#9;2023-05-01&#9;1150&#9;Pasture A"
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs font-mono text-stone-900 focus:bg-white focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  />
                </div>
              )}

              {/* PREVIEW & VALIDATION TABLE */}
              {parsedPreviewRows.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Ready to Ingest: {parsedPreviewRows.length} Animals</span>
                      </span>
                      <span className="text-[11px] text-stone-500">
                        Review the first few entries below before finalizing migration.
                      </span>
                    </div>

                    {/* Duplicate handling toggle */}
                    <div className="flex items-center gap-2 bg-stone-100 p-1.5 rounded-xl border border-stone-200">
                      <span className="text-[11px] font-semibold text-stone-700">Existing Tag Action:</span>
                      <button
                        onClick={() => setUpdateExistingOnTagMatch(false)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-all ${
                          !updateExistingOnTagMatch
                            ? 'bg-white text-stone-900 font-bold shadow-2xs'
                            : 'text-stone-500 hover:text-stone-800'
                        }`}
                      >
                        Skip Duplicates
                      </button>
                      <button
                        onClick={() => setUpdateExistingOnTagMatch(true)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-all ${
                          updateExistingOnTagMatch
                            ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                            : 'text-stone-500 hover:text-stone-800'
                        }`}
                      >
                        Update Existing
                      </button>
                    </div>
                  </div>

                  {migrationError && (
                    <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-900">{migrationError}</div>
                  )}
                  {/* Limit warning if applicable */}
                  {isExceedingLimit && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-3 text-amber-900">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          Adding {newIncoming} animals will exceed your current plan limit ({maxAnimals} animals max). Upgrade to <strong>Pro Unlimited</strong> to migrate unrestricted herds.
                        </span>
                      </div>
                      <button
                        onClick={openSubscriptionModal}
                        className="px-3 py-1.5 bg-amber-400 hover:bg-amber-500 font-bold text-amber-950 rounded-lg shrink-0 text-xs shadow-2xs"
                      >
                        Upgrade to Pro
                      </button>
                    </div>
                  )}

                  {/* Table */}
                  <div className="border border-stone-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-stone-100/80 sticky top-0 border-b border-stone-200 text-stone-700 font-semibold">
                        <tr>
                          <th className="p-2 w-12">#</th>
                          <th className="p-2">Ear Tag</th>
                          <th className="p-2">Name</th>
                          <th className="p-2">Species</th>
                          <th className="p-2">Breed</th>
                          <th className="p-2">Sex</th>
                          <th className="p-2">DOB</th>
                          <th className="p-2">Weight</th>
                          <th className="p-2">Pasture</th>
                          <th className="p-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {parsedPreviewRows.slice(0, 50).map((row) => (
                          <tr key={row.rowNumber} className="hover:bg-stone-50/80 transition-colors">
                            <td className="p-2 font-mono text-stone-400">{row.rowNumber}</td>
                            <td className="p-2 font-mono font-bold text-emerald-950 flex items-center gap-1">
                              <span>{row.animal.tagNumber}</span>
                              {row.isExistingTag && (
                                <span className={`px-1.5 py-0.2 text-[9px] font-bold rounded ${
                                  updateExistingOnTagMatch 
                                    ? 'bg-blue-100 text-blue-800' 
                                    : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {updateExistingOnTagMatch ? 'UPDATE' : 'EXISTS'}
                                </span>
                              )}
                            </td>
                            <td className="p-2 text-stone-800 font-medium truncate max-w-[120px]">
                              {row.animal.name}
                            </td>
                            <td className="p-2 text-stone-700">{speciesLabel(row.animal.species)}</td>
                            <td className="p-2 text-stone-700 truncate max-w-[100px]">{row.animal.breed}</td>
                            <td className="p-2 text-stone-700">{row.animal.sex}</td>
                            <td className="p-2 font-mono text-stone-600">{row.animal.dateOfBirth}</td>
                            <td className="p-2 font-mono text-stone-700">
                              {row.animal.currentWeightLbs ? `${row.animal.currentWeightLbs} lbs` : '-'}
                            </td>
                            <td className="p-2 text-stone-700 truncate max-w-[100px]">{row.animal.pasture}</td>
                            <td className="p-2">
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                {row.animal.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {parsedPreviewRows.length > 50 && (
                    <p className="text-[10px] text-stone-400 italic text-center">
                      Showing first 50 of {parsedPreviewRows.length} animals. All {parsedPreviewRows.length} will be migrated upon confirmation.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-stone-200 bg-stone-50/80 flex items-center justify-between flex-wrap gap-3">
              <div className="text-[11px] text-stone-500 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>
                  Pedigree maternal dams and paternal sires are automatically linked upon import.
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteMigration}
                  disabled={parsedPreviewRows.length === 0 || isProcessing}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-xs ${
                    parsedPreviewRows.length === 0 || isProcessing
                      ? 'bg-stone-300 text-stone-500 cursor-not-allowed'
                      : 'bg-emerald-900 text-emerald-100 hover:bg-emerald-800 hover:text-white'
                  }`}
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-emerald-300" />
                      <span>Ingesting Herd Records...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        Migrate {parsedPreviewRows.length > 0 ? `${parsedPreviewRows.length} Animals` : 'Herd'} Now
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
};
