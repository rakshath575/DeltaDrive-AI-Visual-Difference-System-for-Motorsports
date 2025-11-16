import { useState } from 'react';
import Navigation from './components/Navigation';
import SimulationPage from './components/SimulationPage';
import VisualDifferenceHub from './components/VisualDifferenceHub';
import TelemetryDashboard from './components/TelemetryDashboard';
import AIDetectionPage from './components/AIDetectionPage';
import ReportsPage from './components/ReportsPage';
import SettingsPage from './components/SettingsPage';
// ✅ New: Visual Diff Engine page component
import VisualDiffEngine from './components/VisualDiffEnginePage';

function App() {
  const [currentPage, setCurrentPage] = useState('simulation');

  const renderPage = () => {
    switch (currentPage) {
      case 'simulation':
        return <SimulationPage />;
      case 'visual':
        return <VisualDifferenceHub />;
      // ✅ New page id matches Navigation: 'visual-diff'
      case 'visual-diff':
        return <VisualDiffEngine />;
      case 'telemetry':
        return <TelemetryDashboard />;
      case 'ai':
        return <AIDetectionPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <SimulationPage />;
    }
  };

  return (
    <div className="min-h-screen bg-black">
      <Navigation currentPage={currentPage} onNavigate={setCurrentPage} />
      <div className="transition-all duration-300 ease-in-out">
        {renderPage()}
      </div>

      <div className="fixed bottom-0 left-0 right-0 carbon-fiber backdrop-blur-xl border-t border-red-600/30 py-3 z-40 shadow-2xl">
        <div className="absolute inset-0 haas-gradient opacity-5"></div>
        <div className="container mx-auto px-6 relative">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-2">
                <div className="relative">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse shadow-lg shadow-green-400/60"></div>
                  <div className="absolute inset-0 bg-green-400 rounded-full blur-sm animate-pulse"></div>
                </div>
                <span className="text-gray-400 font-semibold">
                  System Status:{' '}
                  <span className="text-green-400 font-black drop-shadow-[0_0_6px_rgba(74,222,128,0.6)]">
                    Operational
                  </span>
                </span>
              </div>
              <span className="text-red-600/40">|</span>
              <span className="text-gray-400 font-semibold">
                API Latency:{' '}
                <span className="text-cyan-400 font-mono font-bold drop-shadow-[0_0_6px_rgba(34,211,238,0.6)]">
                  23ms
                </span>
              </span>
              <span className="text-red-600/40">|</span>
              <span className="text-gray-400 font-semibold">
                ML Models:{' '}
                <span className="text-red-400 font-black drop-shadow-[0_0_6px_rgba(239,68,68,0.6)]">
                  3 Active
                </span>
              </span>
            </div>
            <div className="text-gray-500 font-semibold">
              <span className="text-gray-300 font-bold">DeltaDrive v2.5.0</span>{' '}
              <span className="text-red-600/40">|</span>{' '}
              <span className="text-gray-500">© 2025 MoneyGram Haas F1 Team</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
