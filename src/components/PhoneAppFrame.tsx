import React, { useState, useEffect } from 'react';
import { Smartphone, Monitor, Wifi, Battery, Signal, ChevronLeft, Volume2 } from 'lucide-react';

interface PhoneAppFrameProps {
  children: React.ReactNode;
  activeTabTitle?: string;
  onGoBack?: () => void;
}

export const PhoneAppFrame: React.FC<PhoneAppFrameProps> = ({
  children,
  activeTabTitle = 'QK Farm',
  onGoBack
}) => {
  // Check if device is mobile screen (< 768px)
  const [isMobileScreen, setIsMobileScreen] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? window.innerWidth < 768 : false;
  });

  // Enable phone device frame on desktop by default
  const [usePhoneFrameOnDesktop, setUsePhoneFrameOnDesktop] = useState<boolean>(true);

  // Time state for status bar
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const handleResize = () => {
      setIsMobileScreen(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);

    const updateClock = () => {
      const now = new Date();
      let hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      setCurrentTime(`${hours}:${minutes}`);
    };
    updateClock();
    const interval = setInterval(updateClock, 30000);

    return () => {
      window.removeEventListener('resize', handleResize);
      clearInterval(interval);
    };
  }, []);

  // If actual phone viewport or phone frame toggle disabled on desktop, render clean native full layout
  if (isMobileScreen || !usePhoneFrameOnDesktop) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col font-sans">
        {/* On mobile screens, add top native mobile status bar strip */}
        <div className="bg-purple-950 text-white px-4 py-1 flex items-center justify-between text-[11px] font-mono font-semibold tracking-tight border-b border-purple-900/50 select-none">
          <span>{currentTime || '9:41'}</span>
          <div className="w-16 h-3.5 bg-black rounded-full mx-auto hidden sm:block opacity-80"></div>
          <div className="flex items-center gap-1.5 opacity-90">
            <Signal className="w-3 h-3" />
            <Wifi className="w-3 h-3" />
            <Battery className="w-3.5 h-3.5 text-yellow-300" />
          </div>
        </div>
        
        {/* Mobile View Content */}
        <div className="flex-1 flex flex-col">
          {children}
        </div>
      </div>
    );
  }

  // Desktop preview inside a realistic Smartphone Shell Frame
  return (
    <div className="min-h-screen bg-stone-900 bg-radial from-stone-800 to-stone-950 flex flex-col items-center justify-start p-3 sm:p-6 text-stone-100 font-sans">
      
      {/* Desktop View Switcher Header Control */}
      <div className="w-full max-w-5xl mb-4 flex items-center justify-between gap-3 bg-stone-800/80 backdrop-blur-md px-4 py-2.5 rounded-xl border border-stone-700/60 shadow-lg text-xs">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 animate-pulse"></div>
          <span className="font-bold text-yellow-300">Native Mobile Phone Mode</span>
          <span className="text-stone-400 hidden sm:inline">· Running QK Farm iOS / Android Smartphone App Shell</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setUsePhoneFrameOnDesktop(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-700 hover:bg-stone-600 text-stone-200 font-medium transition-colors"
            title="Expand to browser full-screen layout"
          >
            <Monitor className="w-3.5 h-3.5 text-stone-300" />
            <span>Full Desktop View</span>
          </button>
        </div>
      </div>

      {/* Realistic Smartphone Frame Device */}
      <div className="relative w-full max-w-[430px] h-[890px] bg-stone-950 rounded-[52px] p-3 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] border-[10px] border-stone-800 ring-1 ring-stone-700/60 flex flex-col overflow-hidden transition-all duration-300">
        
        {/* Dynamic Island / Camera Notch */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 w-28 h-6 bg-black rounded-full flex items-center justify-between px-2.5 shadow-md border border-stone-800/80 pointer-events-none">
          <div className="w-2.5 h-2.5 rounded-full bg-stone-900 border border-stone-700"></div>
          <div className="w-2 h-2 rounded-full bg-purple-900/80 animate-pulse"></div>
        </div>

        {/* Mobile Status Bar */}
        <div className="bg-purple-950 text-white px-6 pt-2.5 pb-1 flex items-center justify-between text-[11px] font-mono font-bold select-none z-40 shrink-0 border-b border-purple-900/40">
          <span>{currentTime || '9:41'}</span>
          <div className="flex items-center gap-1.5 text-yellow-300">
            <Signal className="w-3 h-3 text-stone-300" />
            <Wifi className="w-3 h-3 text-stone-300" />
            <Battery className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
          </div>
        </div>

        {/* Phone Screen Canvas Body */}
        <div className="flex-1 bg-stone-50 overflow-y-auto overflow-x-hidden flex flex-col relative rounded-b-[36px] custom-scrollbar">
          {children}
        </div>

        {/* iOS / Android Home Indicator Bar */}
        <div className="w-full bg-purple-950 pt-1 pb-2 flex justify-center shrink-0 border-t border-purple-900/40">
          <div className="w-32 h-1 bg-yellow-300/80 rounded-full"></div>
        </div>

      </div>

    </div>
  );
};
