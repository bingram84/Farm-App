import React from 'react';
import { 
  X, 
  Sparkles, 
  Smartphone, 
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
          
          {/* Method 1: In-App Hey Google Wake-Word */}
          <div className="p-3.5 bg-purple-50/70 border border-purple-200 rounded-xl space-y-1.5">
            <div className="font-bold text-purple-950 flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-purple-800" />
              <span>1. In-App Wake-Word Detection (Live Now)</span>
            </div>
            <p className="text-[11px] text-stone-600 leading-relaxed">
              When the voice microphone is active or in <strong>Continuous Field Standby</strong>, simply speak out loud:
            </p>
            <div className="p-2 bg-white rounded-lg border border-purple-200 font-mono text-[11px] text-purple-900 space-y-1">
              <div>"Hey Google, move the cattle herd to North Ridge Pasture for 10 days"</div>
              <div>"Hey Google, record eight pounds of wool sheared from sheep SHP-050"</div>
              <div>"Hey Google, give cow ANG-204 twenty mL Nuflor with 28 days withdrawal"</div>
            </div>
            <p className="text-[10px] text-stone-500">
              The app plays the signature Google chime, processes with Gemini 3.8 Flash, and speaks back confirmation aloud.
            </p>
          </div>

          {/* Method 2: Android & Phone Google Assistant Integration */}
          <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl space-y-1.5">
            <div className="font-bold text-stone-900 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-stone-700" />
              <span>2. Phone Google Assistant & Home Routine Shortcuts</span>
            </div>
            <p className="text-[11px] text-stone-600 leading-relaxed">
              You can trigger QK Farm Management directly from your phone's native Google Assistant or smart speaker:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-stone-600 pl-1">
              <li>Open the <strong>Google Assistant</strong> app on your Android or iOS device.</li>
              <li>Go to <strong>Settings &gt; Routines</strong> and tap <strong>+ Add Routine</strong>.</li>
              <li>Set trigger: <em>"When I say: 'Hey Google, farm record'"</em>.</li>
              <li>Set action: <em>"Open website: [Your QK Farm URL]"</em>.</li>
              <li>Save. Now saying <strong>"Hey Google, farm record"</strong> will automatically open QK Farm Management ready to log entries!</li>
            </ol>
          </div>

          {/* Method 3: Gemini AI Intelligence */}
          <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-xl space-y-1">
            <div className="font-bold text-blue-950 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-blue-700" />
              <span>3. Powered by Google Gemini 3.8 Flash</span>
            </div>
            <p className="text-[11px] text-stone-600 leading-relaxed">
              Unlike basic keyword matchers, Gemini parses natural spoken sentences, handles regional farming phrasing, automatically maps ear tags to individual animals, calculates gestation & pasture exit dates, and converts weights and dosages accurately.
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
