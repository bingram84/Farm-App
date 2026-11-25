import React, { useState, useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { useFarm } from '../context/FarmContext';
import { auth } from '../utils/googleAuth';
import { 
  X, 
  Mic, 
  MicOff, 
  Check, 
  Sparkles, 
  ArrowRight,
  Volume2,
  VolumeX,
  AlertCircle,
  HelpCircle,
  Radio,
  RefreshCw,
  ShieldAlert
} from 'lucide-react';
import { parseVoiceCommand, ParsedVoiceAction } from '../utils/voiceParser';
import { reportError } from '../utils/errorReporting';
import { 
  isSpeechRecognitionSupported, 
  playAudioFeedback, 
  detectHeyGoogle, 
  speakText,
  requestMicrophonePermission
} from '../utils/speechRecognition';
import { HeyGoogleGuideModal } from './HeyGoogleGuideModal';

interface VoiceCommandModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenNewAnimalWithData?: (data: any) => void;
  onOpenNewHarvestWithData?: (data: any) => void;
  onOpenNewAnimalHarvestWithData?: (data: any) => void;
  onOpenNewMedicalWithData?: (data: any) => void;
  onOpenNewGrazingWithData?: (data: any) => void;
}

const VOICE_EXAMPLES = [
  'Hey Google, give me the farm briefing',
  'Hey Google, make a note: cow 204 had twins in east meadow',
  'Hey Google, what pastures need rotating?',
  'Hey Google, do I have sick animals?',
  'Hey Google, tell me about birthing watch',
  'Hey Google, rotate cattle herd to North Ridge Pasture for 10 days',
  'Hey Google, sheared sheep SHP-050, 8.4 lbs cream wool, fine quality',
  'Hey Google, give cow ANG-204 twenty mL Nuflor antibiotic with 28 days withdrawal',
  'Hey Google, weighed bull ANG-101 at 2210 pounds today'
];

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (Capacitor.isNativePlatform() ? 'https://qklabs.us' : '')
).replace(/\/$/, '');

export const VoiceCommandModal: React.FC<VoiceCommandModalProps> = ({
  isOpen,
  onClose,
  onOpenNewAnimalWithData,
  onOpenNewHarvestWithData,
  onOpenNewAnimalHarvestWithData,
  onOpenNewMedicalWithData,
  onOpenNewGrazingWithData
}) => {
  const { 
    animals, 
    fields, 
    pastures,
    livestockGroups,
    medicalRecords,
    breedingRecords,
    grazingRotations,
    addAnimal, 
    addHarvestYield, 
    addAnimalHarvest, 
    addMedicalRecord, 
    addWeightRecord, 
    addBreedingRecord,
    addGrazingRotation,
    addFieldNote
  } = useFarm();

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [parsedAction, setParsedAction] = useState<ParsedVoiceAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  // Gemini & Hey Google States
  const [isHeyGoogleTriggered, setIsHeyGoogleTriggered] = useState(false);
  const [isGeminiProcessing, setIsGeminiProcessing] = useState(false);
  const [geminiSpokenResponse, setGeminiSpokenResponse] = useState<string | null>(null);
  const [isVoiceReadbackEnabled, setIsVoiceReadbackEnabled] = useState(true);
  const [isContinuousFieldMode, setIsContinuousFieldMode] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const recognitionRef = useRef<any>(null);
  const lastProcessedTranscriptRef = useRef<string>('');
  const isStartedRef = useRef<boolean>(false);

  // Helper to start recognition after ensuring mic permission
  const startRecognition = async () => {
    if (!isSpeechRecognitionSupported()) {
      setErrorMessage('Speech recognition is not supported in this browser. You can type commands below.');
      return;
    }

    setIsRequestingPermission(true);
    setErrorMessage(null);

    // Request native microphone permissions
    const perm = await requestMicrophonePermission();
    setIsRequestingPermission(false);

    if (!perm.granted) {
      setPermissionDenied(true);
      setErrorMessage(perm.error || 'Microphone access is required for Hey Google voice control.');
      setIsListening(false);
      return;
    }

    setPermissionDenied(false);

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        isStartedRef.current = true;
        setErrorMessage(null);
        playAudioFeedback('start');
      };

      recognition.onresult = (event: any) => {
        let currentText = '';
        for (let i = 0; i < event.results.length; i++) {
          currentText += event.results[i][0].transcript + ' ';
        }
        const trimmed = currentText.trim();
        setTranscript(trimmed);

        // Check for "Hey Google" wake word trigger
        const heyGoogleCheck = detectHeyGoogle(trimmed);
        if (heyGoogleCheck.isTriggered && !isHeyGoogleTriggered) {
          setIsHeyGoogleTriggered(true);
          playAudioFeedback('hey-google');

          // If wake word was detected by itself, greet the user
          if (!heyGoogleCheck.cleanedCommand) {
            const greeting = "Hi! I'm listening. What would you like to check or record?";
            setGeminiSpokenResponse(greeting);
            if (isVoiceReadbackEnabled) {
              speakText(greeting);
            }
          }
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition event error:', event.error);
        if (event.error === 'not-allowed') {
          setPermissionDenied(true);
          setErrorMessage('Microphone access was denied. Please allow microphone permissions in Android Settings or your browser.');
        } else if (event.error !== 'no-speech') {
          setErrorMessage(`Microphone notice: ${event.error}`);
        }
        setIsListening(false);
        isStartedRef.current = false;
        playAudioFeedback('stop');
      };

      recognition.onend = () => {
        isStartedRef.current = false;
        if (isContinuousFieldMode && isOpen) {
          try {
            recognition.start();
            return;
          } catch {}
        }
        setIsListening(false);
        playAudioFeedback('stop');
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.error('Failed to start speech recognition:', err);
      setIsListening(false);
      isStartedRef.current = false;
      setErrorMessage(err.message || 'Could not start speech recognition.');
    }
  };

  // Initialize Speech Recognition when modal opens
  useEffect(() => {
    if (!isOpen) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      setIsListening(false);
      isStartedRef.current = false;
      setTranscript('');
      setParsedAction(null);
      setSaveSuccess(false);
      setIsHeyGoogleTriggered(false);
      setGeminiSpokenResponse(null);
      setErrorMessage(null);
      setPermissionDenied(false);
      return;
    }

    // Auto-prompt permission and start listening on modal open
    startRecognition();

    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      isStartedRef.current = false;
    };
  }, [isOpen, isContinuousFieldMode]);

  // Process transcript with Gemini API (with local fallback)
  useEffect(() => {
    if (!transcript.trim()) return;
    if (transcript.trim() === lastProcessedTranscriptRef.current) return;

    const timer = setTimeout(async () => {
      lastProcessedTranscriptRef.current = transcript.trim();
      
      const { cleanedCommand, isTriggered } = detectHeyGoogle(transcript);
      if (isTriggered) {
        setIsHeyGoogleTriggered(true);
      }

      // If user only said "Hey Google", we already handled the greeting
      if (isTriggered && !cleanedCommand) {
        return;
      }

      const textToParse = cleanedCommand || transcript;

      // Try calling server-side Gemini 3.8 Flash endpoint
      setIsGeminiProcessing(true);
      try {
        const user = auth.currentUser;
        if (user) {
          const idToken = await user.getIdToken();
          const res = await fetch(`${API_BASE_URL}/api/gemini/parse-voice`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              transcript: textToParse,
              animals,
              pastures,
              medicalRecords,
              breedingRecords,
              grazingRotations
            })
          });

          if (res.ok) {
            const geminiResult = await res.json();
            if (geminiResult && geminiResult.actionType) {
              setParsedAction({
                type: geminiResult.actionType,
                title: geminiResult.title || 'Gemini Parsed Action',
                summary: geminiResult.summary || textToParse,
                confidence: geminiResult.confidence || 0.95,
                data: geminiResult.data || {}
              });

              if (geminiResult.spokenResponse) {
                setGeminiSpokenResponse(geminiResult.spokenResponse);
                if (isVoiceReadbackEnabled) {
                  speakText(geminiResult.spokenResponse);
                }
              }
              setIsGeminiProcessing(false);
              return;
            }
          } else {
            reportError(
              new Error('Voice parsing service request failed'),
              'third_party',
              'gemini-voice-parse',
              String(res.status)
            );
          }
        }
      } catch (err) {
        reportError(err, 'third_party', 'gemini-voice-parse');
      }

      // Fallback: Local Rule-based voice parser (works 100% offline)
      setIsGeminiProcessing(false);
      const localParsed = parseVoiceCommand(
        textToParse, 
        animals, 
        fields, 
        pastures, 
        livestockGroups, 
        medicalRecords, 
        breedingRecords, 
        grazingRotations
      );
      setParsedAction(localParsed);
      if (localParsed && isVoiceReadbackEnabled) {
        if (localParsed.data?.spokenResponse) {
          setGeminiSpokenResponse(localParsed.data.spokenResponse);
          speakText(localParsed.data.spokenResponse);
        } else if (isTriggered) {
          speakText(`Got it. Ready to record ${localParsed.summary}`);
        }
      }
    }, 700);

    return () => clearTimeout(timer);
  }, [transcript, animals, fields, pastures, livestockGroups, medicalRecords, breedingRecords, grazingRotations, isVoiceReadbackEnabled]);

  if (!isOpen) return null;

  const toggleListening = () => {
    if (isListening) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      setIsListening(false);
      isStartedRef.current = false;
    } else {
      setErrorMessage(null);
      setSaveSuccess(false);
      startRecognition();
    }
  };

  const handleApplyVoiceAction = async () => {
    if (!parsedAction || savingRef.current) return;

    if (parsedAction.type === 'farm_briefing') {
      playAudioFeedback('success');
      if (isVoiceReadbackEnabled) {
        speakText('Your farm briefing has been generated. Review the details above and manually save the required records.');
      }
      setSaveSuccess(true);
      setTimeout(() => {
        onClose();
      }, 900);
      return;
    }

    if (parsedAction.type === 'add_wool') {
      addAnimalHarvest(parsedAction.data as any);
    } else if (parsedAction.type === 'add_animal') {
      setSaving(true);
      savingRef.current = true;
      try {
        await addAnimal(parsedAction.data as any);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'The animal could not be saved.');
        return;
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    } else if (parsedAction.type === 'add_crop_harvest') {
      addHarvestYield(parsedAction.data as any);
    } else if (parsedAction.type === 'add_medical') {
      addMedicalRecord(parsedAction.data as any);
    } else if (parsedAction.type === 'add_weight') {
      if (parsedAction.data.animalId) {
        addWeightRecord(parsedAction.data.animalId, parsedAction.data.weightLbs);
      }
    } else if (parsedAction.type === 'add_breeding') {
      addBreedingRecord(parsedAction.data as any);
    } else if (parsedAction.type === 'add_grazing') {
      addGrazingRotation(parsedAction.data as any);
    } else if (parsedAction.type === 'add_note') {
      addFieldNote(parsedAction.data as any);
    }

    playAudioFeedback('success');
    if (isVoiceReadbackEnabled) {
      speakText(`Recorded: ${parsedAction.summary}`);
    }
    setSaveSuccess(true);
    setTimeout(onClose, 900);
  };

  const handleEditInForm = () => {
    if (!parsedAction) return;
    onClose();

    if (parsedAction.type === 'add_wool' && onOpenNewAnimalHarvestWithData) {
      onOpenNewAnimalHarvestWithData(parsedAction.data);
    } else if (parsedAction.type === 'add_animal' && onOpenNewAnimalWithData) {
      onOpenNewAnimalWithData(parsedAction.data);
    } else if (parsedAction.type === 'add_crop_harvest' && onOpenNewHarvestWithData) {
      onOpenNewHarvestWithData(parsedAction.data);
    } else if (parsedAction.type === 'add_medical' && onOpenNewMedicalWithData) {
      onOpenNewMedicalWithData(parsedAction.data);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-stone-900/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="relative my-auto bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 bg-white px-2 py-1.5 rounded-xl border border-stone-200 shadow-2xs">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4] animate-pulse" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335] animate-pulse delay-75" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FBBC05] animate-pulse delay-150" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#34A853] animate-pulse delay-200" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 flex-wrap">
                <span>Hey Google & Gemini Voice Entry</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 font-semibold flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  Gemini 3.8 Flash
                </span>
              </h2>
              <p className="text-xs text-stone-500">
                Say "Hey Google..." or tap to log pasture moves, livestock, wool, and field tasks.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsGuideOpen(true)}
              className="p-1.5 text-stone-500 hover:text-stone-800 rounded-lg hover:bg-stone-200/50 transition-colors text-[11px] font-medium flex items-center gap-1"
              title="How 'Hey Google' works"
            >
              <HelpCircle className="w-4 h-4 text-blue-600" />
              <span className="hidden sm:inline">Setup Guide</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/50 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Toolbar Controls */}
        <div className="px-4 py-2 bg-stone-100/70 border-b border-stone-200 flex items-center justify-between text-xs text-stone-600 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsContinuousFieldMode(prev => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors text-[11px] font-medium ${
                isContinuousFieldMode
                  ? 'bg-purple-900 text-yellow-300 shadow-2xs'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
              }`}
              title="Keeps microphone open in background to listen for 'Hey Google'"
            >
              <Radio className={`w-3 h-3 ${isContinuousFieldMode ? 'animate-pulse text-yellow-400' : 'text-stone-400'}`} />
              <span>Continuous Standby {isContinuousFieldMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => setIsVoiceReadbackEnabled(prev => !prev)}
              className="inline-flex items-center gap-1 text-[11px] text-stone-600 hover:text-stone-900"
              title="Toggle Google Assistant spoken audio response"
            >
              {isVoiceReadbackEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-purple-800" />
                  <span>Audio Readback ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-stone-400" />
                  <span>Audio Readback Muted</span>
                </>
              )}
            </button>
          </div>

          <div className="text-[11px] text-stone-500 font-mono">
            Wake word: <strong className="text-stone-800">"Hey Google"</strong>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
          
          {/* Permission Denied Alert & Instructions */}
          {permissionDenied && (
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs space-y-2 animate-in fade-in">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-amber-900 text-sm">Microphone Permission Needed</h4>
                  <p className="mt-0.5 text-stone-700 leading-relaxed">
                    Android needs microphone permission to listen for <strong>"Hey Google"</strong> and speech commands.
                  </p>
                  <p className="mt-1 text-[11px] text-stone-600">
                    If prompted, tap <strong>"While using the app"</strong>. You can also enable it in <strong>Settings &gt; Apps &gt; QK Farm Management &gt; Permissions &gt; Microphone</strong>.
                  </p>
                </div>
              </div>
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-amber-200">
                <button
                  type="button"
                  onClick={startRecognition}
                  disabled={isRequestingPermission}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg flex items-center gap-1.5 transition-colors"
                >
                  {isRequestingPermission ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Requesting...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      <span>Grant Microphone Permission</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Wake-Word Active Notification */}
          {isHeyGoogleTriggered && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-950 text-xs flex items-center justify-between animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  <span className="w-2 h-2 rounded-full bg-[#4285F4] animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-[#EA4335] animate-bounce delay-75" />
                  <span className="w-2 h-2 rounded-full bg-[#FBBC05] animate-bounce delay-150" />
                  <span className="w-2 h-2 rounded-full bg-[#34A853] animate-bounce delay-200" />
                </div>
                <span className="font-semibold">Hey Google Triggered!</span>
                <span className="text-[11px] text-blue-700">Listening to farm command...</span>
              </div>
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
            </div>
          )}

          {/* Big Microphone Push-to-Talk Button with Visual Feedback */}
          <div className="flex flex-col items-center justify-center py-4">
            <div className="relative">
              {isListening && (
                <div className="absolute inset-0 rounded-full bg-purple-500/25 animate-ping duration-1000" />
              )}
              <button
                onClick={toggleListening}
                disabled={isRequestingPermission}
                className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-md active:scale-95 ${
                  isListening 
                    ? 'bg-rose-600 text-white ring-8 ring-rose-100 scale-105' 
                    : 'bg-purple-900 text-yellow-300 hover:bg-purple-800'
                }`}
                title={isListening ? 'Click to pause mic' : 'Click to start speaking'}
              >
                {isRequestingPermission ? (
                  <RefreshCw className="w-8 h-8 text-yellow-300 animate-spin" />
                ) : isListening ? (
                  <Mic className="w-8 h-8 animate-pulse text-white" />
                ) : (
                  <Mic className="w-8 h-8 text-yellow-300" />
                )}
              </button>
            </div>

            <div className="mt-3 text-center">
              <span className={`text-xs font-semibold ${isListening ? 'text-rose-600 animate-pulse' : 'text-stone-600'}`}>
                {isListening ? 'Listening for "Hey Google" or your farm command...' : 'Tap microphone or speak "Hey Google"'}
              </span>
              <p className="text-[11px] text-stone-400 mt-0.5">
                {isListening ? 'Say: "Hey Google, move Angus cattle to North Ridge for 10 days"' : 'Tap to start voice recognition'}
              </p>
            </div>
          </div>

          {/* Error notice if microphone not allowed */}
          {errorMessage && !permissionDenied && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>{errorMessage}</div>
            </div>
          )}

          {/* Transcript Box */}
          <div>
            <div className="flex items-center justify-between text-stone-500 font-medium mb-1.5">
              <span>Speech Transcript:</span>
              {transcript && (
                <button
                  onClick={() => { setTranscript(''); setParsedAction(null); }}
                  className="text-stone-400 hover:text-stone-600 text-[11px]"
                >
                  Clear
                </button>
              )}
            </div>
            <textarea
              rows={2}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="e.g. Hey Google, rotate cattle herd to North Ridge Pasture for 10 days starting tomorrow..."
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-1 focus:ring-purple-800 focus:bg-white"
            />
          </div>

          {/* Gemini Real-Time Processing Indicator */}
          {isGeminiProcessing && (
            <div className="flex items-center gap-2 p-2.5 bg-purple-50/80 border border-purple-200 rounded-xl text-purple-950 text-xs animate-pulse">
              <Sparkles className="w-4 h-4 text-purple-700 animate-spin" />
              <span className="font-medium">Gemini 3.8 Flash is parsing your agricultural command...</span>
            </div>
          )}

          {/* Google Assistant Spoken Feedback Bubble */}
          {geminiSpokenResponse && (
            <div className="p-3 bg-white border border-blue-200 rounded-xl space-y-1.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-stone-900 text-[11px]">
                  <div className="flex items-center gap-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4285F4]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#EA4335]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FBBC05]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#34A853]" />
                  </div>
                  <span>Google Assistant Spoken Feedback:</span>
                </div>
                <button
                  onClick={() => speakText(geminiSpokenResponse)}
                  className="text-[11px] text-blue-700 hover:text-blue-900 flex items-center gap-1 font-semibold"
                  title="Speak aloud again"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Replay Audio</span>
                </button>
              </div>
              <p className="text-stone-700 italic text-xs leading-relaxed bg-blue-50/50 p-2.5 rounded-lg border border-blue-100">
                "{geminiSpokenResponse}"
              </p>
            </div>
          )}

          {/* Extracted Farm Action Card */}
          {parsedAction && (
            <div className="p-4 bg-purple-50/80 border border-purple-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-purple-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-yellow-600" />
                  <span>Detected Action: {parsedAction.title}</span>
                </span>
                <span className="font-mono text-[10px] text-purple-900 bg-yellow-300 font-bold px-2 py-0.5 rounded">
                  {(parsedAction.confidence * 100).toFixed(0)}% Match
                </span>
              </div>

              <div className="p-3 bg-white border border-purple-200 rounded-lg text-xs space-y-2">
                <div className="font-medium text-stone-900">
                  {parsedAction.summary}
                </div>

                {/* Structured Fields Grid */}
                {parsedAction.type === 'farm_briefing' ? (
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-stone-100 text-[11px] bg-stone-50 p-3 rounded-lg">
                        <div className="col-span-2 font-bold text-stone-900 text-sm py-1 border-b border-stone-200">
                            Farm Summary Details
                        </div>
                        <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                                <span className="text-stone-400 capitalize min-w-[120px] flex-shrink-0">Brief Summary:</span>
                                <span className="font-mono font-semibold text-stone-800 flex-grow break-words">{parsedAction.data.briefSummary}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-stone-400 capitalize min-w-[120px] flex-shrink-0">Animals Count:</span>
                                <span className="font-mono font-semibold text-stone-800">{parsedAction.data.animalCount}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-stone-400 capitalize min-w-[120px] flex-shrink-0">Pastures Count:</span>
                                <span className="font-mono font-semibold text-stone-800">{parsedAction.data.pastureCount}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-stone-400 capitalize min-w-[120px] flex-shrink-0">Notes Count:</span>
                                <span className="font-mono font-semibold text-stone-800">{parsedAction.data.notesCount}</span>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-stone-100 text-[11px]">
                      {Object.entries(parsedAction.data).slice(0, 6).map(([key, value]) => {
                        if (value === undefined || value === null) return null;
                        return (
                          <div key={key} className="truncate">
                            <span className="text-stone-400 capitalize">{key.replace(/([A-Z])/g, ' $1')}: </span >
                            <span className="font-mono font-semibold text-stone-800">{String(value)}</span>
                          </div>
                        );
                      })}
                    </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleApplyVoiceAction}
                  disabled={saving}
                  className="flex-1 py-2.5 px-4 bg-purple-900 hover:bg-purple-800 text-yellow-300 rounded-lg font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Check className="w-4 h-4 text-yellow-300" />
                  <span>{saving ? 'Saving...' : saveSuccess ? 'Saved to Records!' : 'Confirm & Save Entry'}</span>
                </button>
                <button
                  onClick={handleEditInForm}
                  className="py-2.5 px-3 bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 rounded-lg font-medium text-xs transition-colors whitespace-nowrap"
                >
                  Review in Full Form
                </button>
              </div>
            </div>
          )}

          {/* Quick Voice Suggestions Chips */}
          <div>
            <div className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-2">
              Try saying or tapping one of these:
            </div>
            <div className="flex flex-col gap-1.5">
              {VOICE_EXAMPLES.map((eg, idx) => (
                <button
                  key={idx}
                  onClick={() => setTranscript(eg)}
                  className="text-left p-2 rounded-lg bg-stone-50 hover:bg-purple-50 border border-stone-200 hover:border-purple-300 text-stone-700 hover:text-purple-950 transition-colors flex items-center justify-between group"
                >
                  <span className="text-[11px] italic">"{eg}"</span>
                  <ArrowRight className="w-3 h-3 text-stone-400 group-hover:text-purple-800 shrink-0 ml-2" />
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-stone-200 bg-stone-50/80 flex items-center justify-between text-xs text-stone-500">
          <div className="flex items-center gap-1.5 text-[11px]">
            <Volume2 className="w-3.5 h-3.5 text-stone-400" />
            <span>Voice commands work across offline field conditions.</span>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs text-stone-700 hover:text-stone-900 bg-white border border-stone-200 rounded-lg hover:bg-stone-50"
          >
            Close
          </button>
        </div>

      </div>

      {/* Hey Google & Google Assistant Guide Modal */}
      <HeyGoogleGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />

    </div>
  );
};
