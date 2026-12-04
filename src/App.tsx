import { useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { AppRoute, Layout } from './components/Layout';
import { MethodologyView } from './components/MethodologyView';
import { PlaygroundView } from './components/PlaygroundView';
import { ScannerView } from './components/ScannerView';
import { scanPrompt } from './engine/detector';
import { ScanResult } from './engine/types';
import {
  appendScanToHistory,
  clearScanHistory,
  deleteScanFromHistory,
  loadScanHistory,
} from './storage/historyStorage';

export default function App() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>('scanner');
  const [history, setHistory] = useState<ScanResult[]>(() => loadScanHistory());
  const [promptInput, setPromptInput] = useState<string>('');
  const [activeResult, setActiveResult] = useState<ScanResult | null>(null);

  const handleScan = (prompt: string) => {
    if (!prompt.trim()) return;
    if (activeResult && activeResult.prompt === prompt) {
      return;
    }
    const result = scanPrompt(prompt);
    setActiveResult(result);
    const updated = appendScanToHistory(result);
    setHistory(updated);
  };

  const handleReopenInScanner = (result: ScanResult) => {
    setPromptInput(result.prompt);
    setActiveResult(result);
    setActiveRoute('scanner');
  };

  const handleInspectFromPlayground = (result: ScanResult) => {
    setPromptInput(result.prompt);
    setActiveResult(result);
    const updated = appendScanToHistory(result);
    setHistory(updated);
    setActiveRoute('scanner');
  };

  const handleDeleteEntry = (id: string) => {
    const updated = deleteScanFromHistory(id);
    setHistory(updated);
    if (activeResult?.id === id) {
      setActiveResult(null);
    }
  };

  const handleClearHistory = () => {
    const updated = clearScanHistory();
    setHistory(updated);
  };

  return (
    <Layout
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      historyCount={history.length}
    >
      {activeRoute === 'scanner' && (
        <ScannerView
          promptInput={promptInput}
          onPromptInputChange={setPromptInput}
          activeResult={activeResult}
          onScan={handleScan}
          onClearResult={() => setActiveResult(null)}
        />
      )}

      {activeRoute === 'playground' && (
        <PlaygroundView onInspectInScanner={handleInspectFromPlayground} />
      )}

      {activeRoute === 'history' && (
        <HistoryView
          history={history}
          onReopenInScanner={handleReopenInScanner}
          onDeleteEntry={handleDeleteEntry}
          onClearHistory={handleClearHistory}
          onNavigateScanner={() => setActiveRoute('scanner')}
        />
      )}

      {activeRoute === 'dashboard' && (
        <DashboardView
          history={history}
          onReopenInScanner={handleReopenInScanner}
          onNavigateScanner={() => setActiveRoute('scanner')}
          onNavigatePlayground={() => setActiveRoute('playground')}
        />
      )}

      {activeRoute === 'methodology' && <MethodologyView />}
    </Layout>
  );
}
