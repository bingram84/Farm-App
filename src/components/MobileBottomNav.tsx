import React from 'react';
import { 
  LayoutDashboard, 
  Beef, 
  Compass,
  Wheat, 
  HeartPulse, 
  CalendarClock,
  Mic,
  Plus,
  Menu
} from 'lucide-react';
import { ActiveTab } from './Navigation';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenVoice: () => void;
  onOpenQuickMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  onOpenVoice,
  onOpenQuickMenu
}) => {
  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 px-2 py-1 shadow-lg">
      <div className="flex items-center justify-around h-14">
        
        {/* Tab 1: Overview */}
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex-1 flex flex-col items-center justify-center py-1 transition-colors min-h-[44px] ${
            activeTab === 'dashboard'
              ? 'text-purple-950 font-bold'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <LayoutDashboard className={`w-5 h-5 ${activeTab === 'dashboard' ? 'stroke-[2.5] text-purple-900' : 'stroke-[1.8]'}`} />
          <span className="text-[10px] mt-0.5 tracking-tight">Overview</span>
        </button>

        {/* Tab 2: Livestock */}
        <button
          onClick={() => setActiveTab('livestock')}
          className={`flex-1 flex flex-col items-center justify-center py-1 transition-colors min-h-[44px] ${
            activeTab === 'livestock'
              ? 'text-purple-950 font-bold'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Beef className={`w-5 h-5 ${activeTab === 'livestock' ? 'stroke-[2.5] text-purple-900' : 'stroke-[1.8]'}`} />
          <span className="text-[10px] mt-0.5 tracking-tight">Livestock</span>
        </button>

        {/* Center: Quick Voice Mic Button */}
        <div className="relative -top-3 px-1">
          <button
            onClick={onOpenVoice}
            className="w-12 h-12 rounded-full bg-purple-900 text-white shadow-md flex items-center justify-center active:scale-95 transition-transform ring-4 ring-yellow-400 relative group"
            title="Hey Google & Gemini Voice Entry"
          >
            <Mic className="w-5 h-5 text-yellow-400" />
            <div className="absolute -bottom-1 flex items-center gap-0.5 bg-white px-1 py-0.5 rounded-full shadow-2xs border border-stone-200">
              <span className="w-1 h-1 rounded-full bg-[#4285F4]" />
              <span className="w-1 h-1 rounded-full bg-[#EA4335]" />
              <span className="w-1 h-1 rounded-full bg-[#FBBC05]" />
              <span className="w-1 h-1 rounded-full bg-[#34A853]" />
            </div>
          </button>
        </div>

        {/* Tab 3: Grazing Rotation */}
        <button
          onClick={() => setActiveTab('grazing')}
          className={`flex-1 flex flex-col items-center justify-center py-1 transition-colors min-h-[44px] ${
            activeTab === 'grazing'
              ? 'text-purple-950 font-bold'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Compass className={`w-5 h-5 ${activeTab === 'grazing' ? 'stroke-[2.5] text-purple-900' : 'stroke-[1.8]'}`} />
          <span className="text-[10px] mt-0.5 tracking-tight">Grazing</span>
        </button>

        {/* Tab 4: Quick Action Sheet / More */}
        <button
          onClick={onOpenQuickMenu}
          className="flex-1 flex flex-col items-center justify-center py-1 transition-colors min-h-[44px] text-stone-500 hover:text-stone-800"
          title="Field Actions & Other Tabs"
        >
          <Menu className="w-5 h-5 stroke-[1.8]" />
          <span className="text-[10px] mt-0.5 tracking-tight">Actions</span>
        </button>

      </div>
    </div>
  );
};
