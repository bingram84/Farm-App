import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useFarmSharing } from '../context/FarmSharingContext';
import { HarvestYield, AnimalHarvest } from '../types/farm';
import { 
  Wheat, 
  Plus, 
  Search, 
  Download, 
  Edit3, 
  Trash2, 
  TrendingUp, 
  Warehouse, 
  Calendar,
  Layers,
  Scissors,
  Palette,
  Scale,
  Award
} from 'lucide-react';

interface HarvestViewProps {
  onOpenNewHarvest: () => void;
  onEditHarvest: (item: HarvestYield) => void;
  onOpenNewAnimalHarvest: () => void;
  onEditAnimalHarvest: (item: AnimalHarvest) => void;
  onSelectAnimalByTag: (tag: string) => void;
}

export const HarvestView: React.FC<HarvestViewProps> = ({
  onOpenNewHarvest,
  onEditHarvest,
  onOpenNewAnimalHarvest,
  onEditAnimalHarvest,
  onSelectAnimalByTag
}) => {
  const { selectedFarm } = useFarmSharing();
  const { 
    harvestYields, 
    deleteHarvestYield, 
    exportHarvestCSV, 
    animalHarvests, 
    deleteAnimalHarvest, 
    exportAnimalHarvestCSV,
    summary 
  } = useFarm();

  // Mode: Crop Fields vs Animal Harvest (Wool & Fiber)
  const [harvestMode, setHarvestMode] = useState<'crop' | 'animal'>('crop');

  // Crop Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCrop, setSelectedCrop] = useState<string>('All');
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [selectedField, setSelectedField] = useState<string>('All');

  // Animal Harvest Filter States
  const [animalSearchQuery, setAnimalSearchQuery] = useState('');
  const [selectedWoolColor, setSelectedWoolColor] = useState<string>('All');
  const [selectedWoolYear, setSelectedWoolYear] = useState<string>('All');

  // Extract unique crops, years, fields
  const uniqueCrops = useMemo(() => {
    const crops = new Set(harvestYields.map(h => h.cropName));
    return Array.from(crops).sort();
  }, [harvestYields]);

  const uniqueYears = useMemo(() => {
    const years = new Set(harvestYields.map(h => h.seasonYear));
    return Array.from(years).sort((a, b) => b - a);
  }, [harvestYields]);

  // Extract unique wool colors & years
  const uniqueWoolColors = useMemo(() => {
    const colors = new Set(animalHarvests.map(ah => ah.color));
    return Array.from(colors).sort();
  }, [animalHarvests]);

  const uniqueWoolYears = useMemo(() => {
    const years = new Set(animalHarvests.map(ah => ah.seasonYear));
    return Array.from(years).sort((a, b) => b - a);
  }, [animalHarvests]);

  // Filter crop yields
  const filteredHarvests = useMemo(() => {
    return harvestYields.filter(item => {
      const q = searchQuery.toLowerCase();
      const matchSearch = 
        item.cropName.toLowerCase().includes(q) ||
        (item.cropVariety && item.cropVariety.toLowerCase().includes(q)) ||
        item.fieldName.toLowerCase().includes(q) ||
        item.storageLocation.toLowerCase().includes(q);

      if (!matchSearch) return false;

      if (selectedCrop !== 'All' && item.cropName !== selectedCrop) {
        return false;
      }

      if (selectedYear !== 'All' && item.seasonYear !== parseInt(selectedYear)) {
        return false;
      }

      if (selectedField !== 'All' && item.fieldName !== selectedField) {
        return false;
      }

      return true;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [harvestYields, searchQuery, selectedCrop, selectedYear, selectedField]);

  // Filter animal wool harvests
  const filteredAnimalHarvests = useMemo(() => {
    return animalHarvests.filter(item => {
      const q = animalSearchQuery.toLowerCase();
      const matchSearch = 
        item.animalTag.toLowerCase().includes(q) ||
        (item.animalName && item.animalName.toLowerCase().includes(q)) ||
        item.color.toLowerCase().includes(q) ||
        item.quality.toLowerCase().includes(q) ||
        item.storageLocation.toLowerCase().includes(q);

      if (!matchSearch) return false;

      if (selectedWoolColor !== 'All' && item.color !== selectedWoolColor) {
        return false;
      }

      if (selectedWoolYear !== 'All' && item.seasonYear !== parseInt(selectedWoolYear)) {
        return false;
      }

      return true;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [animalHarvests, animalSearchQuery, selectedWoolColor, selectedWoolYear]);

  // Crop Metrics
  const filteredMetrics = useMemo(() => {
    let totalAcres = 0;
    let totalValue = 0;
    const cropTotals: Record<string, { totalYield: number; unit: string; totalAcres: number; totalValue: number }> = {};

    filteredHarvests.forEach(h => {
      totalAcres += h.harvestedAcres;
      totalValue += (h.totalValue || 0);

      if (!cropTotals[h.cropName]) {
        cropTotals[h.cropName] = {
          totalYield: 0,
          unit: h.yieldUnit,
          totalAcres: 0,
          totalValue: 0
        };
      }
      cropTotals[h.cropName].totalYield += h.totalYield;
      cropTotals[h.cropName].totalAcres += h.harvestedAcres;
      cropTotals[h.cropName].totalValue += (h.totalValue || 0);
    });

    return { totalAcres, totalValue, cropTotals };
  }, [filteredHarvests]);

  // Animal Wool Metrics
  const woolMetrics = useMemo(() => {
    let totalWeight = 0;
    let totalValue = 0;
    filteredAnimalHarvests.forEach(ah => {
      totalWeight += ah.weightLbs;
      totalValue += (ah.totalValue || 0);
    });
    const avgWeight = filteredAnimalHarvests.length > 0 ? (totalWeight / filteredAnimalHarvests.length).toFixed(1) : '0';
    return { totalWeight, totalValue, avgWeight };
  }, [filteredAnimalHarvests]);

  const handleDownloadCropCSV = () => {
    const csv = exportHarvestCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crop_harvest_yields_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadWoolCSV = () => {
    const csv = exportAnimalHarvestCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `animal_wool_harvests_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="border-b border-stone-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Harvest Yields & Production Registry
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Track field crop yields (grain, hay, corn) as well as animal harvests (wool, fleece clip weight, quality, and color).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {harvestMode === 'crop' ? (
            <>
              <button
                onClick={handleDownloadCropCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Crops CSV</span>
              </button>
              <button
                onClick={onOpenNewHarvest}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-lg hover:bg-emerald-700 transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Record Crop Harvest</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleDownloadWoolCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Wool CSV</span>
              </button>
              <button
                onClick={onOpenNewAnimalHarvest}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-800 rounded-lg hover:bg-amber-900 transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Shearing (Wool)</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Segmented Mode Switch: Field & Crop Harvests vs Animal Harvests & Wool */}
      <div className="flex items-center gap-1 p-1 bg-stone-200/80 rounded-lg max-w-md">
        <button
          onClick={() => setHarvestMode('crop')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-md transition-colors ${
            harvestMode === 'crop'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Wheat className="w-4 h-4 text-emerald-800" />
          <span>Field & Crop Harvests ({harvestYields.length})</span>
        </button>
        <button
          onClick={() => setHarvestMode('animal')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-md transition-colors ${
            harvestMode === 'animal'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Scissors className="w-4 h-4 text-amber-700" />
          <span>Animal Harvest: Wool & Fiber ({animalHarvests.length})</span>
        </button>
      </div>

      {/* SECTION A: ANIMAL HARVESTS (WOOL: WEIGHT, QUALITY, COLOR) */}
      {harvestMode === 'animal' && (
        <div className="space-y-6">
          
          {/* Wool KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-stone-200 rounded-lg p-4">
              <div className="text-xs text-stone-500 font-medium flex items-center justify-between">
                <span>Total Wool Sheared</span>
                <Scale className="w-4 h-4 text-amber-700" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
                  {woolMetrics.totalWeight.toFixed(1)}
                </span>
                <span className="text-xs text-stone-500">lbs grease fleece</span>
              </div>
              <div className="mt-2 text-xs text-stone-500">
                {filteredAnimalHarvests.length} fleeces sheared
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-lg p-4">
              <div className="text-xs text-stone-500 font-medium flex items-center justify-between">
                <span>Average Fleece Weight</span>
                <Scissors className="w-4 h-4 text-stone-700" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
                  {woolMetrics.avgWeight}
                </span>
                <span className="text-xs text-stone-500">lbs / animal clip</span>
              </div>
              <div className="mt-2 text-xs text-stone-500">
                Consistent staple growth across flock
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-lg p-4">
              <div className="text-xs text-stone-500 font-medium flex items-center justify-between">
                <span>Natural Wool Colors</span>
                <Palette className="w-4 h-4 text-stone-700" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
                  {uniqueWoolColors.length}
                </span>
                <span className="text-xs text-stone-500">color varieties</span>
              </div>
              <div className="mt-2 text-xs text-stone-500 truncate">
                {uniqueWoolColors.join(', ')}
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-lg p-4">
              <div className="text-xs text-stone-500 font-medium flex items-center justify-between">
                <span>Total Raw Fiber Value</span>
                <Award className="w-4 h-4 text-emerald-800" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
                  ${woolMetrics.totalValue.toFixed(2)}
                </span>
                <span className="text-xs text-stone-500">market value</span>
              </div>
              <div className="mt-2 text-xs text-stone-500">
                Skirted and bagged fleece inventory
              </div>
            </div>
          </div>

          {/* Wool Filter Toolbar */}
          <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
              
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={animalSearchQuery}
                  onChange={(e) => setAnimalSearchQuery(e.target.value)}
                  placeholder="Search tag #, sheep name, color, or quality..."
                  className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-800 focus:bg-white transition-all"
                />
              </div>

              {/* Wool Color Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500 font-medium whitespace-nowrap">Color:</span>
                <select
                  value={selectedWoolColor}
                  onChange={(e) => setSelectedWoolColor(e.target.value)}
                  className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1.5 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-amber-800"
                >
                  <option value="All">All Colors ({uniqueWoolColors.length})</option>
                  {uniqueWoolColors.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {/* Season Year Selector */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500 font-medium whitespace-nowrap">Season:</span>
                <select
                  value={selectedWoolYear}
                  onChange={(e) => setSelectedWoolYear(e.target.value)}
                  className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1.5 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-amber-800"
                >
                  <option value="All">All Seasons</option>
                  {uniqueWoolYears.map(y => (
                    <option key={y} value={String(y)}>{y}</option>
                  ))}
                </select>
              </div>

              {(animalSearchQuery || selectedWoolColor !== 'All' || selectedWoolYear !== 'All') && (
                <button
                  onClick={() => {
                    setAnimalSearchQuery('');
                    setSelectedWoolColor('All');
                    setSelectedWoolYear('All');
                  }}
                  className="text-xs text-amber-800 hover:underline ml-auto"
                >
                  Clear Filters
                </button>
              )}

            </div>
          </div>

          {/* Wool Shearing Harvest Table & Mobile Cards */}
          {filteredAnimalHarvests.length > 0 ? (
            <div className="bg-white border border-stone-200 rounded-lg overflow-hidden shadow-2xs">
              {/* Mobile Card List (< md) */}
              <div className="md:hidden divide-y divide-stone-100">
                {filteredAnimalHarvests.map(ah => (
                  <div key={ah.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          onClick={() => onSelectAnimalByTag(ah.animalTag)}
                          className="font-mono font-bold text-base text-emerald-950 hover:underline"
                        >
                          {ah.animalTag}
                        </button>
                        {ah.animalName && (
                          <div className="text-xs text-stone-500 font-medium">"{ah.animalName}"</div>
                        )}
                        <div className="text-[11px] text-stone-400 mt-0.5">{ah.harvestType} · {ah.date}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-base text-stone-900">
                          {ah.weightLbs.toFixed(1)} <span className="text-xs font-normal text-stone-500">lbs</span>
                        </div>
                        <span className="inline-block text-[10px] font-semibold text-amber-900 bg-amber-100 px-2 py-0.5 rounded mt-0.5">
                          {ah.color}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-stone-600 bg-stone-50 p-2.5 rounded-lg space-y-1">
                      <div className="font-semibold text-stone-900">{ah.quality}</div>
                      <div className="flex items-center justify-between text-[11px] text-stone-500 font-mono">
                        <span>{ah.storageLocation}</span>
                        <span className="font-bold text-emerald-900">{ah.totalValue ? `$${ah.totalValue.toFixed(2)}` : ''}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-stone-100">
                      <button
                        onClick={() => onEditAnimalHarvest(ah)}
                        className="flex-1 py-2 px-3 text-xs font-semibold text-stone-700 bg-stone-100 rounded-lg text-center min-h-[40px] flex items-center justify-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Fleece</span>
                      </button>
                      {!selectedFarm && <button
                        onClick={() => {
                          if (confirm(`Delete wool harvest for ${ah.animalTag} (${ah.weightLbs} lbs)?`)) {
                            deleteAnimalHarvest(ah.id);
                          }
                        }}
                        className="p-2 text-stone-400 hover:text-red-600 bg-stone-50 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-50 text-stone-600 border-b border-stone-200">
                      <th className="py-3 px-4 font-semibold">Ear Tag # · Animal</th>
                      <th className="py-3 px-4 font-semibold">Shearing Date</th>
                      <th className="py-3 px-4 font-semibold">Product Type</th>
                      <th className="py-3 px-4 font-semibold text-right">Fleece Weight (lbs)</th>
                      <th className="py-3 px-4 font-semibold">Fleece Color</th>
                      <th className="py-3 px-4 font-semibold">Fiber Quality & Grading</th>
                      <th className="py-3 px-4 font-semibold">Storage Location</th>
                      <th className="py-3 px-4 font-semibold">Shearer</th>
                      <th className="py-3 px-4 font-semibold text-right">Price / lb</th>
                      <th className="py-3 px-4 font-semibold text-right">Total Value</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredAnimalHarvests.map(ah => (
                      <tr key={ah.id} className="hover:bg-stone-50 transition-colors">
                        
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            onClick={() => onSelectAnimalByTag(ah.animalTag)}
                            className="font-mono font-bold text-emerald-900 hover:underline"
                          >
                            {ah.animalTag}
                          </button>
                          {ah.animalName && (
                            <div className="text-[11px] text-stone-500 font-medium">
                              "{ah.animalName}"
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono font-medium text-stone-900">{ah.date}</div>
                          <div className="text-[10px] text-stone-400 font-mono">Season {ah.seasonYear}</div>
                        </td>

                        <td className="py-3 px-4 text-stone-700 whitespace-nowrap font-medium">
                          {ah.harvestType}
                        </td>

                        {/* WEIGHT (LBS): Key user requirement */}
                        <td className="py-3 px-4 text-right font-mono font-bold text-stone-900 whitespace-nowrap text-sm">
                          {ah.weightLbs.toFixed(1)} <span className="font-normal text-xs text-stone-500">lbs</span>
                        </td>

                        {/* COLOR: Key user requirement */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-medium text-stone-800">
                            <span className="w-2.5 h-2.5 rounded-full border border-stone-300 bg-stone-100 shrink-0" />
                            {ah.color}
                          </span>
                        </td>

                        {/* QUALITY: Key user requirement */}
                        <td className="py-3 px-4">
                          <div className="font-semibold text-stone-900">{ah.quality}</div>
                          <div className="text-[11px] text-stone-500 font-mono mt-0.5">
                            {ah.micron ? `${ah.micron}µ` : ''} 
                            {ah.micron && ah.stapleLengthInches ? ' · ' : ''} 
                            {ah.stapleLengthInches ? `${ah.stapleLengthInches}" staple` : ''}
                            {ah.cleanYieldPercent ? ` · ${ah.cleanYieldPercent}% yield` : ''}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-stone-600 truncate max-w-[140px]">
                          {ah.storageLocation}
                        </td>

                        <td className="py-3 px-4 text-stone-600 whitespace-nowrap">
                          {ah.shearerOrOperator || '—'}
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-stone-700 whitespace-nowrap">
                          {ah.pricePerLb ? `$${ah.pricePerLb.toFixed(2)}` : '—'}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-950 whitespace-nowrap">
                          {ah.totalValue ? `$${ah.totalValue.toFixed(2)}` : '—'}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => onEditAnimalHarvest(ah)}
                              title="Edit Wool Harvest Record"
                              className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {!selectedFarm && <button
                              onClick={() => {
                                if (confirm(`Delete wool harvest for ${ah.animalTag} (${ah.weightLbs} lbs)?`)) {
                                  deleteAnimalHarvest(ah.id);
                                }
                              }}
                              title="Delete Wool Record"
                              className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-stone-100 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>}
                          </div>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-stone-200 rounded-lg p-12 text-center">
              <Scissors className="w-10 h-10 text-stone-300 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-stone-900">No animal wool harvests recorded</h3>
              <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
                Log wool shearing clips from your sheep or fiber goats with weight, quality grading, and fleece color.
              </p>
              <div className="mt-4">
                <button
                  onClick={onOpenNewAnimalHarvest}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-800 rounded-lg hover:bg-amber-900 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log First Shearing Clip</span>
                </button>
              </div>
            </div>
          )}

        </div>
      )}

      {/* SECTION B: FIELD & CROP HARVESTS */}
      {harvestMode === 'crop' && (
        <div className="space-y-6">
          
          {/* Aggregate KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-stone-200 rounded-lg p-4">
              <div className="text-xs text-stone-500 font-medium">Total Harvest Cuts Logged</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
                  {filteredHarvests.length}
                </span>
                <span className="text-xs text-stone-500">entries recorded</span>
              </div>
              <div className="mt-2 text-xs text-stone-500">
                Across {uniqueFieldsCount(filteredHarvests)} fields and plots
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-lg p-4">
              <div className="text-xs text-stone-500 font-medium">Harvested Acreage</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
                  {filteredMetrics.totalAcres.toLocaleString()}
                </span>
                <span className="text-xs text-stone-500">acres harvested</span>
              </div>
              <div className="mt-2 text-xs text-stone-500">
                Rotated crop acreage accounting
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-lg p-4">
              <div className="text-xs text-stone-500 font-medium">Total Estimated Crop Revenue</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-stone-900">
                  ${filteredMetrics.totalValue.toLocaleString()}
                </span>
                <span className="text-xs text-stone-500">market value</span>
              </div>
              <div className="mt-2 text-xs text-stone-500">
                Based on recorded grain & forage pricing
              </div>
            </div>
          </div>

          {/* Crop Performance Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(filteredMetrics.cropTotals).map(([crop, data]) => {
              const avgYieldPerAcre = data.totalAcres > 0 ? (data.totalYield / data.totalAcres).toFixed(2) : '0';
              return (
                <div key={crop} className="bg-white border border-stone-200 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-stone-900 truncate">{crop}</span>
                    <span className="text-[11px] text-stone-400 font-mono">{data.unit}</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <div className="text-lg font-bold font-mono tabular-nums text-stone-900">
                        {data.totalYield.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        Avg: <span className="font-mono font-medium text-emerald-800">{avgYieldPerAcre} {data.unit}/ac</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xs font-semibold text-stone-800">
                        ${data.totalValue.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-stone-400">
                        {data.totalAcres} acres
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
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
                  placeholder="Search crop, variety, field, or bin..."
                  className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-emerald-800 focus:bg-white transition-all"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500 font-medium whitespace-nowrap">Crop:</span>
                <select
                  value={selectedCrop}
                  onChange={(e) => setSelectedCrop(e.target.value)}
                  className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1.5 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                >
                  <option value="All">All Crops ({uniqueCrops.length})</option>
                  {uniqueCrops.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500 font-medium whitespace-nowrap">Season:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="bg-stone-50 border border-stone-200 rounded px-2.5 py-1.5 text-xs text-stone-700 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                >
                  <option value="All">All Seasons</option>
                  {uniqueYears.map(y => (
                    <option key={y} value={String(y)}>{y}</option>
                  ))}
                </select>
              </div>

              {(searchQuery || selectedCrop !== 'All' || selectedYear !== 'All') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCrop('All');
                    setSelectedYear('All');
                  }}
                  className="text-xs text-emerald-800 hover:underline ml-auto"
                >
                  Clear Filters
                </button>
              )}

            </div>
          </div>

          {/* Main Harvest Table & Mobile Cards */}
          {filteredHarvests.length > 0 ? (
            <div className="bg-white border border-stone-200 rounded-lg overflow-hidden shadow-2xs">
              {/* Mobile Card List (< md) */}
              <div className="md:hidden divide-y divide-stone-100">
                {filteredHarvests.map(h => (
                  <div key={h.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-base text-stone-900">{h.cropName}</div>
                        {h.cropVariety && (
                          <div className="text-xs text-stone-500 font-medium">{h.cropVariety}</div>
                        )}
                        <div className="text-[11px] text-stone-400 mt-0.5">{h.fieldName} · {h.date}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-base text-stone-900">
                          {h.totalYield.toLocaleString()} <span className="text-xs font-normal text-stone-500">{h.yieldUnit}</span>
                        </div>
                        <div className="text-[11px] font-mono font-semibold text-emerald-900">
                          {h.yieldPerAcre.toFixed(2)} {h.yieldUnit}/ac
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-stone-600 bg-stone-50 p-2.5 rounded-lg space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span>Area: <strong className="font-mono text-stone-800">{h.harvestedAcres} acres</strong></span>
                        {h.moisturePercent !== undefined && (
                          <span className="font-mono font-medium text-stone-700">{h.moisturePercent}% moisture</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-stone-500 pt-0.5">
                        <span className="truncate max-w-[180px]">{h.storageLocation}</span>
                        <span className="font-mono font-bold text-stone-900">{h.totalValue ? `$${h.totalValue.toLocaleString()}` : ''}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-stone-100">
                      <button
                        onClick={() => onEditHarvest(h)}
                        className="flex-1 py-2 px-3 text-xs font-semibold text-stone-700 bg-stone-100 rounded-lg text-center min-h-[40px] flex items-center justify-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Harvest</span>
                      </button>
                      {!selectedFarm && <button
                        onClick={() => {
                          if (confirm(`Delete harvest record for ${h.cropName} on ${h.date}?`)) {
                            deleteHarvestYield(h.id);
                          }
                        }}
                        className="p-2 text-stone-400 hover:text-red-600 bg-stone-50 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-50 text-stone-600 border-b border-stone-200">
                      <th className="py-3 px-4 font-semibold">Date · Season</th>
                      <th className="py-3 px-4 font-semibold">Crop & Variety</th>
                      <th className="py-3 px-4 font-semibold">Field / Plot</th>
                      <th className="py-3 px-4 font-semibold text-right">Harvested Area</th>
                      <th className="py-3 px-4 font-semibold text-right">Total Yield</th>
                      <th className="py-3 px-4 font-semibold text-right">Yield / Acre</th>
                      <th className="py-3 px-4 font-semibold">Quality & Moisture</th>
                      <th className="py-3 px-4 font-semibold">Storage Destination</th>
                      <th className="py-3 px-4 font-semibold text-right">Total Value</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredHarvests.map(h => (
                      <tr key={h.id} className="hover:bg-stone-50 transition-colors">
                        
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono font-medium text-stone-900">{h.date}</div>
                          <div className="text-[10px] text-stone-400 font-mono">Season {h.seasonYear}</div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-semibold text-stone-900">{h.cropName}</div>
                          {h.cropVariety && (
                            <div className="text-[11px] text-stone-500">{h.cropVariety}</div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-stone-700">
                          {h.fieldName}
                        </td>

                        <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-700 whitespace-nowrap">
                          {h.harvestedAcres} ac
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-bold text-stone-900 whitespace-nowrap">
                          {h.totalYield.toLocaleString()} <span className="font-normal text-xs text-stone-500">{h.yieldUnit}</span>
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-900 whitespace-nowrap">
                          {h.yieldPerAcre.toFixed(2)} <span className="text-[10px] text-stone-500 font-normal">{h.yieldUnit}/ac</span>
                        </td>

                        <td className="py-3 px-4">
                          {h.moisturePercent !== undefined && (
                            <div className="font-mono text-stone-700 font-medium">
                              {h.moisturePercent}% moist
                            </div>
                          )}
                          {h.qualityGrade && (
                            <div className="text-[11px] text-stone-500 truncate max-w-[140px]">
                              {h.qualityGrade}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-stone-600 truncate max-w-[150px]">
                          {h.storageLocation}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-semibold text-stone-900 whitespace-nowrap">
                          {h.totalValue ? `$${h.totalValue.toLocaleString()}` : '—'}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => onEditHarvest(h)}
                              title="Edit Harvest Record"
                              className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {!selectedFarm && <button
                              onClick={() => {
                                if (confirm(`Delete harvest record for ${h.cropName} on ${h.date}?`)) {
                                  deleteHarvestYield(h.id);
                                }
                              }}
                              title="Delete Harvest Record"
                              className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-stone-100 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>}
                          </div>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-stone-200 rounded-lg p-12 text-center">
              <Wheat className="w-10 h-10 text-stone-300 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-stone-900">No field harvest yields recorded</h3>
              <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
                Log your grain, forage, or hay cuts to track yields per acre and season comparisons.
              </p>
              <div className="mt-4">
                <button
                  onClick={onOpenNewHarvest}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record First Harvest</span>
                </button>
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
};

function uniqueFieldsCount(list: HarvestYield[]) {
  const s = new Set(list.map(h => h.fieldName));
  return s.size;
}
