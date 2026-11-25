// Web Speech API interface declarations for TypeScript
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export interface SpeechRecognitionResultItem {
  transcript: string;
  confidence: number;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Explicitly requests microphone permission via getUserMedia.
 * On Android WebViews and mobile browsers, this triggers the native system
 * "Allow QK Farm Management to record audio?" permission prompt.
 */
export async function requestMicrophonePermission(): Promise<{ granted: boolean; error?: string }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    // If mediaDevices is not directly available, check if SpeechRecognition is supported
    if (isSpeechRecognitionSupported()) {
      return { granted: true };
    }
    return {
      granted: false,
      error: 'Microphone access is not supported on this browser or platform.'
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Immediately release tracks once permission is verified so Web Speech or other listeners can use the mic
    stream.getTracks().forEach((track) => track.stop());
    return { granted: true };
  } catch (err: any) {
    console.warn('Microphone permission request result:', err);
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return {
        granted: false,
        error: 'Microphone permission was denied. Please allow microphone access in your device settings or browser.'
      };
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return {
        granted: false,
        error: 'No microphone hardware found on this device.'
      };
    }
    return {
      granted: false,
      error: err.message || 'Unable to access microphone.'
    };
  }
}

export function playAudioFeedback(type: 'start' | 'stop' | 'success' | 'hey-google') {
  if (typeof window === 'undefined' || (!window.AudioContext && !(window as any).webkitAudioContext)) return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    if (type === 'hey-google') {
      // Signature Google Assistant two-tone rising chime (G4 -> C5 / E5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(392, now); // G4
      gain1.gain.setValueAtTime(0.09, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc1.start(now);
      osc1.stop(now + 0.12);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(523.25, now + 0.11); // C5
      gain2.gain.setValueAtTime(0.12, now + 0.11);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc2.start(now + 0.11);
      osc2.stop(now + 0.28);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'start') {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === 'stop') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(330, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  } catch {
    // Audio context not allowed or failed, ignore quietly
  }
}

/**
 * Speaks a response aloud like Google Assistant / Gemini voice
 */
export function speakText(text: string, onEnd?: () => void, onError?: (message: string) => void) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    onError?.('Read aloud is not supported on this device.');
    return;
  }
  try {
    window.speechSynthesis.cancel(); // Stop any pending speech
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.lang = 'en-US';

    // Prefer high-quality Google or natural English voice if available
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => 
      v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha'))
    );
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    if (onEnd) {
      utterance.onend = onEnd;
    }
    utterance.onerror = (event) => {
      if (event.error === 'canceled' || event.error === 'interrupted') {
        onError?.('Briefing playback was interrupted.');
      } else {
        console.error('Speech playback failed:', event.error);
        onError?.('Unable to read the briefing aloud. Check your device audio and try again.');
      }
    };

    window.speechSynthesis.speak(utterance);
  } catch (error) {
    console.error('Speech playback failed:', error);
    onError?.('Unable to read the briefing aloud. Check your device audio and try again.');
  }
}

/**
 * Checks for "Hey Google", "OK Google", "Hi Google", or "Google" wake-words and extracts the actual command.
 */
export function detectHeyGoogle(transcript: string): { isTriggered: boolean; cleanedCommand: string } {
  if (!transcript) return { isTriggered: false, cleanedCommand: '' };

  const lower = transcript.toLowerCase().trim();
  
  // Check for wake words at beginning or preceded by space/punctuation:
  // e.g. "hey google", "ok google", "okay google", "hi google"
  const wakeRegex = /(?:^|[\s,;.!?])(?:hey|ok|okay|hi)\s+google[,\s:;!?-]*(.*)$/i;
  const match = lower.match(wakeRegex);
  if (match) {
    return {
      isTriggered: true,
      cleanedCommand: match[1]?.trim() || ''
    };
  }

  // Also match standalone or direct "google, [command]"
  const directGoogleRegex = /(?:^|[\s,;.!?])google[,\s:;!?-]+(.*)$/i;
  const directMatch = lower.match(directGoogleRegex);
  if (directMatch) {
    return {
      isTriggered: true,
      cleanedCommand: directMatch[1]?.trim() || ''
    };
  }

  // If transcript is just "google"
  if (lower === 'google') {
    return {
      isTriggered: true,
      cleanedCommand: ''
    };
  }

  return {
    isTriggered: false,
    cleanedCommand: transcript.trim()
  };
}
