import { Gauge, Eye, Activity, Brain, FileText, Settings, Layers } from 'lucide-react';

interface NavigationProps {
  currentPage: string;
  onNavigate: (page: string) => void;
}

export default function Navigation({ currentPage, onNavigate }: NavigationProps) {
  const navItems = [
    { id: 'simulation', icon: Gauge, label: 'Simulation' },
    { id: 'visual', icon: Eye, label: 'Visual Hub' },
    // NEW PAGE NEXT TO VISUAL HUB
    { id: 'visual-diff', icon: Layers, label: 'Visual Diff' },
    { id: 'telemetry', icon: Activity, label: 'Telemetry' },
    { id: 'ai', icon: Brain, label: 'AI Detection' },
    { id: 'reports', icon: FileText, label: 'Reports' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <nav className="fixed top-0 left-0 w-full carbon-fiber backdrop-blur-xl border-b border-red-600/40 z-50 shadow-2xl">
      <div className="absolute inset-0 haas-gradient opacity-10"></div>
      <div className="container mx-auto px-6 py-4 relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="relative group">
              <div className="w-14 h-14 haas-gradient rounded-xl flex items-center justify-center shadow-2xl haas-glow border border-red-600/30 transition-all duration-300 group-hover:scale-105">
                <Gauge className="w-8 h-8 text-white drop-shadow-lg" />
              </div>
              <div className="absolute inset-0 bg-red-600/40 rounded-xl blur-2xl animate-pulse opacity-50"></div>
              <div className="absolute -inset-1 haas-gradient rounded-xl blur opacity-20 group-hover:opacity-40 transition-opacity"></div>
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-gradient drop-shadow-[0_0_10px_rgba(239,68,68,0.5)]">
                DeltaDrive
              </h1>
              <p className="text-xs text-cyan-400 font-semibold tracking-widest uppercase drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]">
                MoneyGram Haas F1 • AI Intelligence
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`
                    relative px-5 py-3 rounded-lg font-bold text-sm transition-all duration-300 flex items-center space-x-2.5
                    border backdrop-blur-sm group overflow-hidden
                    ${
                      isActive
                        ? 'bg-gradient-to-r from-red-600 via-red-700 to-red-600 text-white shadow-2xl shadow-red-500/60 border-red-400/50 scale-105'
                        : 'text-gray-300 hover:text-white border-gray-700/50 hover:border-red-600/30 hover:bg-red-900/20 hover:scale-102'
                    }
                  `}
                >
                  <Icon
                    className={`w-4 h-4 transition-transform duration-300 ${
                      isActive ? 'scale-110' : 'group-hover:scale-110'
                    }`}
                  />
                  <span className="relative z-10">{item.label}</span>
                  {isActive && (
                    <>
                      <div className="absolute inset-0 bg-red-500/30 rounded-lg blur-xl animate-pulse"></div>
                      <div className="absolute inset-0 metal-shine rounded-lg"></div>
                    </>
                  )}
                  {!isActive && (
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-red-600/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center space-x-4 px-4 py-2 rounded-lg border border-green-500/30 bg-green-500/5 backdrop-blur-sm">
            <div className="relative">
              <div className="w-2.5 h-2.5 bg-green-400 rounded-full animate-pulse shadow-lg shadow-green-400/80"></div>
              <div className="absolute inset-0 bg-green-400 rounded-full blur-sm animate-pulse"></div>
            </div>
            <span className="text-green-400 text-sm font-black tracking-wider drop-shadow-[0_0_8px_rgba(74,222,128,0.6)]">
              LIVE
            </span>
          </div>
        </div>
      </div>
    </nav>
  );
}
