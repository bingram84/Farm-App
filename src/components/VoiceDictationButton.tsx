import React, { useState, useRef } from 'react';
import { Mic } from 'lucide-react';
import { 
  isSpeechRecognitionSupported, 
  playAudioFeedback, 
  detectHeyGoogle,
  requestMicrophonePermission
} from '../utils/speechRecognition';

interface VoiceDictationButtonProps {
  onTranscript: (text: string) => void;
  title?: string;
  className?: string;
}

export const VoiceDictationButton: React.FC<VoiceDictationButtonProps> = ({
  onTranscript,
  title = 'Click to dictate via voice (works with "Hey Google")',
  className = ''
}) => {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const startListening = async () => {
    if (!isSpeechRecognitionSupported()) return;

    // Prompt native microphone permission if not yet granted
    const perm = await requestMicrophonePermission();
    if (!perm.granted) {
      console.warn('Microphone permission not granted:', perm.error);
      return;
    }

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        playAudioFeedback('start');
      };

      recognition.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        if (text) {
          const { cleanedCommand, isTriggered } = detectHeyGoogle(text);
          if (isTriggered) {
            playAudioFeedback('hey-google');
          }
          onTranscript((cleanedCommand || text).trim());
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        playAudioFeedback('stop');
      };

      recognition.onend = () => {
        setIsListening(false);
        playAudioFeedback('stop');
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
  };

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={title}
      className={`p-1.5 rounded transition-colors inline-flex items-center justify-center shrink-0 ${
        isListening
          ? 'bg-rose-100 text-rose-700 animate-pulse ring-1 ring-rose-400'
          : 'text-stone-400 hover:text-emerald-800 hover:bg-stone-100'
      } ${className}`}
    >
      <Mic className="w-3.5 h-3.5" />
    </button>
  );
};
