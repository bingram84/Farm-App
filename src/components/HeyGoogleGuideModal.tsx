import React from 'react';
import { 
  X, 
  Sparkles, 
  Mic, 
  Volume2, 
  CheckCircle2, 
  Radio, 
  ArrowRight,
  ExternalLink
} from 'lucide-react';

interface HeyGoogleGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HeyGoogleGuideModal: React.FC<HeyGoogleGuideModalProps> = ({
  isOpen,
  onClose
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="relative bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-200 w-full max-w-lg p-5 space-y-4 animate-in slide-in-from-bottom duration-200">
        
        {/* Header with Google Assistant 4-Color Dots */}
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 bg-stone-100 px-2 py-1.5 rounded-xl border border-stone-200">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4] animate-pulse" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335] animate-pulse delay-75" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FBBC05] animate-pulse delay-150" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#34A853] animate-pulse delay-200" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-stone-900">
                Hey Google & Gemini Assistant Integration
              </h3>
              <p className="text-[11px] text-stone-500">
                Hands-free voice operations for barn, tractor & pasture field work
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-700 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Integration Methods */}
        <div className="space-y-3 text-xs">
          
          {/* Method 1: Android Google Assistant Voice Commands (Gloves-On) */}
          <div className="p-3.5 bg-gradient-to-r from-purple-50 to-amber-50 border border-purple-200 rounded-xl space-y-2">
            <div className="font-bold text-purple-950 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-purple-800" />
                <span>1. Google Assistant Voice Commands (Android App Actions)</span>
              </span>
              <span className="px-2 py-0.5 text-[9px] font-bold bg-amber-200 text-amber-950 rounded-full border border-amber-300">
                Gloves-On Ready
              </span>
            </div>
            <p className="text-[11px] text-stone-600 leading-relaxed">
              When your phone is locked or on your tractor mount, speak directly to your phone's Google Assistant:
            </p>
            <div className="p-2.5 bg-white rounded-xl border border-purple-200 font-mono text-[11px] text-purple-900 space-y-1.5 shadow-2xs">
              <div className="flex items-center gap-1.5">
                <span className="text-emerald-600 font-bold">🎙️ Briefing:</span>
                <span>"Hey Google, show me Farm Briefing on QK Farm Management"</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-emerald-600 font-bold">📝 Field Note:</span>
                <span>"Hey Google, make a note in QK Farm: dam 402 delivered heifer calf"</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-emerald-600 font-bold">🧤 Muddy Hands:</span>
                <span>"Hey Google, open hands-free voice in QK Farm"</span>
              </div>
            </div>
            <p className="text-[10px] text-stone-500">
              App Actions must be registered through Google Play before Assistant can recognize these phrases. Test with the same Google account enrolled in the Play testing track. Once available, the app opens and speaks the briefing aloud through your phone speaker or Bluetooth headset.
            </p>
          </div>

          {/* Method 2: Gemini 3.8 Flash Agricultural Intelligence */}
          <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-xl space-y-1">
            <div className="font-bold text-blue-950 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-blue-700" />
              <span>2. Powered by Google Gemini 3.8 Flash</span>
            </div>
            <p className="text-[11px] text-stone-600 leading-relaxed">
              Parses natural conversational farming language, extracts animal ear tags (e.g. <em>ANG-204</em>, <em>SHP-050</em>), calculates drug withdrawal windows, records birth observations into the livestock registry, and updates rotational grazing schedules seamlessly.
            </p>
          </div>

        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-stone-100 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-purple-900 hover:bg-purple-800 text-yellow-300 font-bold text-xs rounded-lg transition-colors border border-purple-950 shadow-xs"
          >
            Got It, Let's Farm
          </button>
        </div>

      </div>
    </div>
  );
};
