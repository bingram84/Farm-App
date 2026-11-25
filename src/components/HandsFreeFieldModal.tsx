import React, { useState, useEffect, useRef } from 'react';
import { useFarm } from '../context/FarmContext';
import { 
  X, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  CheckCircle2, 
  Radio, 
  ShieldAlert, 
  Compass, 
  HeartPulse, 
  Baby, 
  FileText, 
  RefreshCw,
  Sun,
  Flame,
  HandMetal
} from 'lucide-react';
import { 
  isSpeechRecognitionSupported, 
  requestMicrophonePermission, 
  speakText, 
  playAudioFeedback 
} from '../utils/speechRecognition';
import { generateVoiceBriefing } from '../utils/voiceBriefing';
import { parseVoiceCommand } from '../utils/voiceParser';

interface HandsFreeFieldModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAction?: 'briefing' | 'note' | 'voice' | null;
  initialNoteText?: string | null;
  initialRequestId?: number;
}

export const HandsFreeFieldModal: React.FC<HandsFreeFieldModalProps> = ({
  isOpen,
  onClose,
  initialAction,
  initialNoteText,
  initialRequestId = 0
}) => {
  const { 
    animals, 
    medicalRecords, 
    breedingRecords, 
    pastures, 
    grazingRotations, 
    fields, 
    livestockGroups,
    farmName, 
    addFieldNote,
    addAnimalHarvest,
    addMedicalRecord,
    addGrazingRotation,
    addAnimal
  } = useFarm();

  const [isListening, setIsListening] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('Ready for voice command');
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [lastSpokenResponse, setLastSpokenResponse] = useState<string>('');
  const [recentLog, setRecentLog] = useState<{ title: string; subtitle: string; time: string }[]>([]);
  const [isWakeLocked, setIsWakeLocked] = useState(false);
  const [audioFeedbackEnabled, setAudioFeedbackEnabled] = useState(true);

  const recognitionRef = useRef<any>(null);
  const isStartedRef = useRef(false);
  const animalSavePending = useRef(false);
  const wakeLockSentinelRef = useRef<any>(null);

  // Request Wake Lock to keep screen on while wearing work gloves
  useEffect(() => {
    if (!isOpen) return;

    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLockSentinelRef.current = await (navigator as any).wakeLock.request('screen');
          setIsWakeLocked(true);
        }
      } catch (err) {
        console.log('Wake Lock not available or rejected:', err);
      }
    };

    requestWakeLock();

    return () => {
      if (wakeLockSentinelRef.current) {
        try {
          wakeLockSentinelRef.current.release();
        } catch {}
        wakeLockSentinelRef.current = null;
      }
    };
  }, [isOpen]);

  // Handle Initial Launch Actions from Google Assistant App Actions
  useEffect(() => {
    if (!isOpen) return;

    if (initialAction === 'briefing') {
      executeBriefing('full_briefing');
    } else if (initialAction === 'note') {
      if (initialNoteText && initialNoteText.trim()) {
        executeDirectNote(initialNoteText.trim());
      } else {
        setStatusMessage('Listening for your field note. Speak now...');
        speakText('Ready for field note. Please speak.');
        startContinuousListening();
      }
    } else {
      startContinuousListening();
    }
  }, [isOpen, initialAction, initialNoteText, initialRequestId]);

  // Execute and speak Daily Farm Briefing aloud
  const executeBriefing = (category: 'full_briefing' | 'pasture_rotations' | 'sick_animals' | 'birthing_watch') => {
    playAudioFeedback('hey-google');
    setStatusMessage('Generating voice farm briefing...');

    const briefing = generateVoiceBriefing(
      category,
      animals,
      medicalRecords,
      breedingRecords,
      pastures,
      grazingRotations,
      farmName
    );

    setLastSpokenResponse(briefing.spokenText);
    setStatusMessage(briefing.title);

    setRecentLog(prev => [
      {
        title: briefing.title,
        subtitle: briefing.cardSummary,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      },
      ...prev.slice(0, 5)
    ]);

    if (audioFeedbackEnabled) {
      speakText(briefing.spokenText, () => {
        setStatusMessage('Briefing completed. Listening for next command...');
        startContinuousListening();
      });
    }
  };

  // Directly save a note passed from Google Assistant
  const executeDirectNote = (text: string) => {
    playAudioFeedback('success');
    
    // Check if tag is mentioned
    const tagMatch = text.match(/(?:dam|cow|tag|#|ewe)\s*([a-z]{1,4}[-\s]?\d{1,4})/i);
    const motherTag = tagMatch ? tagMatch[1].toUpperCase().replace(/\s+/, '-') : 'FIELD-NOTE';

    const cleanDesc = text
      .replace(/^(?:make\s+a\s+note|take\s+a\s+note|note|field\s+note)[:,\s-]*/i, '')
      .trim();

    addFieldNote({
      motherTag,
      description: cleanDesc || text,
      birthDate: new Date().toISOString().split('T')[0]
    });

    const confirmation = `Field note recorded for ${motherTag}: ${cleanDesc || text}`;
    setLastSpokenResponse(confirmation);
    setStatusMessage('Note Saved to Farm Registry');

    setRecentLog(prev => [
      {
        title: `Field Note for ${motherTag}`,
        subtitle: cleanDesc || text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      },
      ...prev.slice(0, 5)
    ]);

    if (audioFeedbackEnabled) {
      speakText(confirmation, () => {
        startContinuousListening();
      });
    }
  };

  // Process any recognized voice command hands-free
  const handleProcessVoiceCommand = async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;

    setLiveTranscript(text);
    setStatusMessage('Processing voice command...');

    const lower = text.toLowerCase();

    // 1. Briefing request
    if (lower.includes('brief') || lower.includes('briefing') || lower.includes('morning update') || lower.includes('status')) {
      if (lower.includes('pasture') || lower.includes('rotation')) {
        executeBriefing('pasture_rotations');
      } else if (lower.includes('sick') || lower.includes('quarantine')) {
        executeBriefing('sick_animals');
      } else if (lower.includes('birth') || lower.includes('calving') || lower.includes('lambing')) {
        executeBriefing('birthing_watch');
      } else {
        executeBriefing('full_briefing');
      }
      return;
    }

    // 2. Note request
    if (lower.includes('note') || lower.includes('observation') || lower.includes('memo')) {
      executeDirectNote(text);
      return;
    }

    // 3. Fallback to Agricultural Voice Parser (medical, weight, grazing, shearing)
    const parsed = parseVoiceCommand(
      text,
      animals,
      fields,
      pastures,
      livestockGroups,
      medicalRecords,
      breedingRecords,
      grazingRotations
    );

    if (parsed) {
      if (parsed.type === 'add_note') {
        addFieldNote(parsed.data as any);
      } else if (parsed.type === 'add_grazing') {
        addGrazingRotation(parsed.data as any);
      } else if (parsed.type === 'add_medical') {
        addMedicalRecord(parsed.data as any);
      } else if (parsed.type === 'add_wool') {
        addAnimalHarvest(parsed.data as any);
      } else if (parsed.type === 'add_animal') {
        if (animalSavePending.current) {
          setStatusMessage('An animal is already being saved. Please wait.');
          return;
        }
        animalSavePending.current = true;
        try {
          await addAnimal(parsed.data as any);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'The animal could not be saved.';
          setStatusMessage(message);
          setLastSpokenResponse(message);
          if (audioFeedbackEnabled) speakText(message, () => startContinuousListening());
          return;
        } finally {
          animalSavePending.current = false;
        }
      }

      playAudioFeedback('success');
      const confirmation = parsed.data?.spokenResponse || `Saved: ${parsed.summary}`;
      setLastSpokenResponse(confirmation);
      setStatusMessage(parsed.title);

      setRecentLog(prev => [
        {
          title: parsed.title,
          subtitle: parsed.summary,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        },
        ...prev.slice(0, 5)
      ]);

      if (audioFeedbackEnabled) {
        speakText(confirmation, () => {
          startContinuousListening();
        });
      }
    } else {
      const fallbackMsg = `Understood: "${text}". Ready for your next command.`;
      setLastSpokenResponse(fallbackMsg);
      setStatusMessage('Listening...');
      if (audioFeedbackEnabled) {
        speakText(fallbackMsg, () => {
          startContinuousListening();
        });
      }
    }
  };

  // Continuous speech recognition engine
  const startContinuousListening = async () => {
    if (!isSpeechRecognitionSupported()) return;

    try {
      const perm = await requestMicrophonePermission();
      if (!perm.granted) {
        setStatusMessage('Microphone access denied. Check Android permissions.');
        return;
      }

      const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionClass) return;

      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }

      const recognition = new SpeechRecognitionClass();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        isStartedRef.current = true;
      };

      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            setLiveTranscript(event.results[i][0].transcript);
          }
        }

        if (finalTranscript.trim()) {
          void handleProcessVoiceCommand(finalTranscript.trim());
        }
      };

      recognition.onerror = (e: any) => {
        if (e.error !== 'no-speech') {
          console.warn('Speech recognition status:', e.error);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        isStartedRef.current = false;
        // Auto-restart in continuous hands-free mode if modal remains open
        if (isOpen) {
          setTimeout(() => {
            if (isOpen && !isStartedRef.current) {
              try { recognition.start(); } catch {}
            }
          }, 400);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      console.warn('Recognition start error:', e);
    }
  };

  const stopContinuousListening = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
    isStartedRef.current = false;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] bg-stone-950 text-white flex flex-col justify-between p-4 sm:p-8 select-none animate-in fade-in duration-200">
      
      {/* Top Bar with High Visibility Status & Exit */}
      <div className="flex items-center justify-between border-b border-stone-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shadow-lg">
            <HandMetal className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-wide">
                Muddy Hands & Gloves-On Mode
              </h2>
              {isWakeLocked && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800 rounded-full">
                  <Sun className="w-3 h-3" /> Screen Kept On
                </span>
              )}
            </div>
            <p className="text-xs text-stone-400">
              Google Assistant & Full Hands-Free Voice Controller
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setAudioFeedbackEnabled(!audioFeedbackEnabled)}
            className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 transition-colors ${
              audioFeedbackEnabled 
                ? 'bg-purple-950/60 border-purple-500 text-purple-300' 
                : 'bg-stone-900 border-stone-800 text-stone-500'
            }`}
            title="Toggle Voice Readback Aloud"
          >
            {audioFeedbackEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            <span className="hidden sm:inline">{audioFeedbackEnabled ? 'Voice Aloud: ON' : 'Muted'}</span>
          </button>

          {/* Extra Large Exit Button for Bulky Gloves */}
          <button
            onClick={() => {
              stopContinuousListening();
              window.speechSynthesis.cancel();
              onClose();
            }}
            className="px-5 py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 text-stone-200 font-bold border border-stone-700 flex items-center gap-2 transition-colors min-h-[56px] text-sm"
          >
            <X className="w-6 h-6 text-stone-400" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Center Display: Glowing Mic State & Live Speech Feedback */}
      <div className="flex-1 flex flex-col items-center justify-center py-6 text-center max-w-3xl mx-auto w-full space-y-6">
        
        {/* Pulsing Mic Indicator */}
        <div 
          onClick={() => {
            if (isListening) stopContinuousListening();
            else startContinuousListening();
          }}
          className={`w-32 h-32 sm:w-40 sm:h-40 rounded-full flex items-center justify-center cursor-pointer transition-all shadow-2xl relative ${
            isListening 
              ? 'bg-emerald-500/20 border-4 border-emerald-400 animate-pulse ring-8 ring-emerald-500/20 shadow-emerald-500/40' 
              : 'bg-stone-900 border-4 border-stone-700 text-stone-500'
          }`}
        >
          {isListening ? (
            <div className="flex flex-col items-center gap-1">
              <Mic className="w-14 h-14 sm:w-16 sm:h-16 text-emerald-400" />
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-300">
                Listening...
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <MicOff className="w-14 h-14 sm:w-16 sm:h-16 text-stone-500" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                Tap to Listen
              </span>
            </div>
          )}
        </div>

        {/* Current Status Banner */}
        <div className="space-y-2">
          <div className="text-xl sm:text-2xl font-black text-amber-300 tracking-wide">
            {statusMessage}
          </div>
          {liveTranscript && (
            <div className="text-base sm:text-lg text-emerald-300 font-mono italic max-w-xl mx-auto px-4 bg-emerald-950/40 py-2 rounded-xl border border-emerald-800/40">
              "{liveTranscript}"
            </div>
          )}
        </div>

        {/* Spoken Response Card */}
        {lastSpokenResponse && (
          <div className="w-full bg-stone-900/90 border-2 border-stone-700 rounded-3xl p-5 sm:p-6 text-left shadow-xl space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-stone-400 uppercase tracking-wider">
              <Volume2 className="w-4 h-4 text-purple-400" />
              <span>Voice Feedback Broadcast</span>
            </div>
            <p className="text-sm sm:text-base text-stone-100 font-medium leading-relaxed">
              {lastSpokenResponse}
            </p>
          </div>
        )}

        {/* Recent Voice Activities */}
        {recentLog.length > 0 && (
          <div className="w-full flex items-center justify-center gap-2 overflow-x-auto py-1">
            {recentLog.map((item, idx) => (
              <div key={idx} className="bg-stone-900 border border-stone-800 rounded-xl px-3 py-1.5 text-left shrink-0 max-w-[200px]">
                <div className="text-xs font-bold text-emerald-400 truncate">{item.title}</div>
                <div className="text-[10px] text-stone-400 truncate">{item.subtitle}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Giant Glove-Friendly Quick Action Pads (Hit with Knuckle or Forearm) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-stone-800">
        
        {/* Button 1: Daily Briefing Aloud */}
        <button
          onClick={() => executeBriefing('full_briefing')}
          className="p-4 sm:p-5 bg-gradient-to-br from-purple-900 to-purple-950 hover:from-purple-800 hover:to-purple-900 border-2 border-purple-500 rounded-2xl text-left shadow-lg active:scale-95 transition-all min-h-[85px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <Sparkles className="w-6 h-6 text-yellow-300" />
            <span className="text-[10px] font-black uppercase tracking-wider bg-purple-800 text-yellow-300 px-2 py-0.5 rounded-full">
              Voice Aloud
            </span>
          </div>
          <div>
            <div className="text-sm sm:text-base font-extrabold text-white">Full Farm Briefing</div>
            <div className="text-[11px] text-purple-200">Pastures, sick animals & calendar</div>
          </div>
        </button>

        {/* Button 2: Take Field Note */}
        <button
          onClick={() => {
            setStatusMessage('Listening for field note. Speak description...');
            speakText('Listening for field note. Speak description.');
            startContinuousListening();
          }}
          className="p-4 sm:p-5 bg-gradient-to-br from-emerald-900 to-emerald-950 hover:from-emerald-800 hover:to-emerald-900 border-2 border-emerald-500 rounded-2xl text-left shadow-lg active:scale-95 transition-all min-h-[85px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <FileText className="w-6 h-6 text-emerald-300" />
            <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-800 text-emerald-200 px-2 py-0.5 rounded-full">
              Record
            </span>
          </div>
          <div>
            <div className="text-sm sm:text-base font-extrabold text-white">Dictate Field Note</div>
            <div className="text-[11px] text-emerald-200">Speak observations & dam tags</div>
          </div>
        </button>

        {/* Button 3: Pasture Rotation Check */}
        <button
          onClick={() => executeBriefing('pasture_rotations')}
          className="p-4 sm:p-5 bg-gradient-to-br from-teal-900 to-teal-950 hover:from-teal-800 hover:to-teal-900 border-2 border-teal-500 rounded-2xl text-left shadow-lg active:scale-95 transition-all min-h-[85px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <Compass className="w-6 h-6 text-teal-300" />
            <span className="text-[10px] font-black uppercase tracking-wider bg-teal-800 text-teal-200 px-2 py-0.5 rounded-full">
              Rotations
            </span>
          </div>
          <div>
            <div className="text-sm sm:text-base font-extrabold text-white">Pastures Due</div>
            <div className="text-[11px] text-teal-200">Moves for today and tomorrow</div>
          </div>
        </button>

        {/* Button 4: Birthing Watch */}
        <button
          onClick={() => executeBriefing('birthing_watch')}
          className="p-4 sm:p-5 bg-gradient-to-br from-rose-900 to-rose-950 hover:from-rose-800 hover:to-rose-900 border-2 border-rose-500 rounded-2xl text-left shadow-lg active:scale-95 transition-all min-h-[85px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <Baby className="w-6 h-6 text-rose-300" />
            <span className="text-[10px] font-black uppercase tracking-wider bg-rose-800 text-rose-200 px-2 py-0.5 rounded-full">
              Due Watch
            </span>
          </div>
          <div>
            <div className="text-sm sm:text-base font-extrabold text-white">Birthing Watch</div>
            <div className="text-[11px] text-rose-200">Dams expecting within 7 days</div>
          </div>
        </button>

      </div>

    </div>
  );
};
