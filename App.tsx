
import React, { useState, useEffect, useRef } from 'react';
import { AppMode, ImageSize, GeneratedImage, BookConfig } from './types';
import { generatePagePrompts, generateColoringPage, generateThemeSuggestions, generateCoverImage } from './services/geminiService';
import { generateBookPDF } from './services/pdfService';
import { ChatBot } from './components/ChatBot';
import { ImageDisplay } from './components/ImageDisplay';
import { 
  Wand2, 
  Baby, 
  Skull, 
  Loader, 
  Key,
  Layers,
  Trash2,
  Save,
  Share2,
  Sparkles,
  XCircle,
  AlertCircle,
  Image as ImageIcon,
  PenTool
} from 'lucide-react';

const App: React.FC = () => {
  // Initialize config
  const [config, setConfig] = useState<BookConfig>(() => {
    // Check LocalStorage
    try {
      const saved = localStorage.getItem('dreamColorConfig');
      return saved ? JSON.parse(saved) : {
        theme: '',
        name: '',
        mode: AppMode.Kids,
        imageSize: ImageSize.Size1K,
        pageCount: 5,
        lineWidth: 5,
        coverImage: null
      };
    } catch (e) {
      return {
        theme: '',
        name: '',
        mode: AppMode.Kids,
        imageSize: ImageSize.Size1K,
        pageCount: 5,
        lineWidth: 5,
        coverImage: null
      };
    }
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingCover, setIsGeneratingCover] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  
  // Undo/Redo History
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [history, setHistory] = useState<GeneratedImage[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const [error, setError] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    localStorage.setItem('dreamColorConfig', JSON.stringify(config));
  }, [config]);

  // Sync images to history when they change conceptually (not during loading toggles)
  // This is a bit tricky with React state. We'll manage history explicitly on reorder.
  // We initialize history with the first non-empty image set.
  useEffect(() => {
    if (images.length > 0 && history.length === 0) {
      setHistory([images]);
      setHistoryIndex(0);
    }
  }, [images.length]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (formRef.current && config.theme && config.name && !isGenerating) {
          formRef.current.requestSubmit();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSaveConfig();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleClearAll();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [config, isGenerating]);

  // Check for API Key selection on mount
  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio && window.aistudio.hasSelectedApiKey) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      } else {
        setHasApiKey(true); 
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio && window.aistudio.openSelectKey) {
      await window.aistudio.openSelectKey();
      setHasApiKey(true);
      setError(null);
    }
  };

  const handleGetSuggestions = async () => {
    setLoadingSuggestions(true);
    try {
      const results = await generateThemeSuggestions(config.theme, config.mode);
      setSuggestions(results);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const applySuggestion = (text: string) => {
    setConfig({ ...config, theme: text });
    setSuggestions([]);
  };

  const handleClearAll = () => {
    if (window.confirm("Are you sure you want to clear all settings and generated images?")) {
      setConfig({
        theme: '',
        name: '',
        mode: AppMode.Kids,
        imageSize: ImageSize.Size1K,
        pageCount: 5,
        lineWidth: 5,
        coverImage: null
      });
      setImages([]);
      setHistory([]);
      setHistoryIndex(-1);
      setSuggestions([]);
      setError(null);
      setProgress('');
      setProgressPercent(0);
      window.history.pushState({}, '', window.location.pathname);
    }
  };

  const handleSaveConfig = () => {
    localStorage.setItem('dreamColorConfig', JSON.stringify(config));
    setSaveMessage("Configuration saved!");
    setTimeout(() => setSaveMessage(null), 2000);
  };

  const handleShareConfig = async () => {
    const params = new URLSearchParams();
    if (config.theme) params.set('theme', config.theme);
    if (config.name) params.set('name', config.name);
    params.set('mode', config.mode);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setSaveMessage("Link copied!");
      setTimeout(() => setSaveMessage(null), 2000);
    } catch (err) {
      setSaveMessage("Failed to copy link");
    }
  };

  const handleRegeneratePage = async (imageToRegen: GeneratedImage) => {
    if (!imageToRegen.prompt) return;
    if ((config.imageSize === ImageSize.Size2K || config.imageSize === ImageSize.Size4K) && !hasApiKey) {
        setError("Please select a valid API Key to use high-quality models.");
        return;
    }
    setImages(prev => prev.map(img => img.id === imageToRegen.id ? { ...img, isLoading: true } : img));
    setError(null);
    try {
        const base64 = await generateColoringPage(imageToRegen.prompt, config.mode, config.imageSize, config.lineWidth);
        if (base64) {
            setImages(prev => prev.map(img => 
                img.id === imageToRegen.id 
                ? { ...img, url: base64, isLoading: false } 
                : img
            ));
        } else {
            throw new Error("Failed to regenerate image");
        }
    } catch (err: any) {
        setImages(prev => prev.map(img => img.id === imageToRegen.id ? { ...img, isLoading: false } : img));
        handleError(err);
    }
  };

  const handleGenerateCover = async () => {
    if (!config.theme) return;
    setIsGeneratingCover(true);
    try {
      const coverUrl = await generateCoverImage(config.theme, config.mode);
      if (coverUrl) {
        setConfig(prev => ({ ...prev, coverImage: coverUrl }));
      }
    } catch (err: any) {
      handleError(err);
    } finally {
      setIsGeneratingCover(false);
    }
  };

  const handleError = (err: any) => {
    const msg = err.message || '';
    if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("Requested entity was not found")) {
        setError("Access denied (403). Check API key.");
        setHasApiKey(false); 
    } else if (msg.includes("503") || msg.includes("overloaded")) {
        setError("The AI model is overloaded. Retrying...");
    } else {
        setError(`Error: ${msg.substring(0, 100)}...`);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config.theme || !config.name) return;
    if ((config.imageSize === ImageSize.Size2K || config.imageSize === ImageSize.Size4K) && !hasApiKey) {
      await handleSelectKey();
    }

    setIsGenerating(true);
    setImages([]);
    setHistory([]);
    setHistoryIndex(-1);
    setError(null);
    setProgressPercent(0);
    setProgress('Brainstorming...');

    try {
      const prompts = await generatePagePrompts(config.theme, config.mode, config.pageCount);
      setProgressPercent(10); 
      
      const newImages: GeneratedImage[] = [];

      for (let i = 0; i < prompts.length; i++) {
        setProgress(`Drawing page ${i + 1}/${prompts.length}...`);
        const currentProgress = 10 + Math.round(((i) / prompts.length) * 90);
        setProgressPercent(currentProgress);

        const base64 = await generateColoringPage(prompts[i], config.mode, config.imageSize, config.lineWidth);
        
        if (base64) {
          const img: GeneratedImage = {
            id: Date.now().toString() + i,
            url: base64,
            prompt: prompts[i],
            isLoading: false
          };
          newImages.push(img);
          setImages(prev => [...prev, img]);
        }
      }

      if (newImages.length === 0) throw new Error("No images generated.");
      
      // Initialize history with complete set
      setHistory([newImages]);
      setHistoryIndex(0);

      setProgress('Done!');
      setProgressPercent(100);
    } catch (err: any) {
      handleError(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPDF = () => {
    if (images.length === 0) return;
    generateBookPDF(images, config.theme, config.name, config.mode === AppMode.Kids ? 'Kids' : 'Manga/Adult', config.coverImage);
  };

  // Undo/Redo Logic
  const handleReorderImages = (newOrder: GeneratedImage[]) => {
    // Add new state to history, remove any future states (if we undid previously)
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newOrder);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setImages(newOrder);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setImages(history[newIndex]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setImages(history[newIndex]);
    }
  };

  const isAdultMode = config.mode === AppMode.Adult;

  return (
    <div className={`min-h-screen transition-colors duration-500 font-sans ${isAdultMode ? 'bg-slate-950 text-slate-200' : 'bg-slate-50 text-slate-800'}`}>
      
      {/* Top Controls Bar (Replaces Header) */}
      <div className={`sticky top-0 z-40 border-b backdrop-blur-md px-4 h-16 flex items-center justify-between ${isAdultMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white/80 border-slate-200'}`}>
         
         <div className="flex items-center gap-4">
             {/* Mode Switcher as simple tabs */}
            <div className={`flex p-1 rounded-lg ${isAdultMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
               <button
                 onClick={() => setConfig({ ...config, mode: AppMode.Kids })}
                 className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${config.mode === AppMode.Kids ? 'bg-white shadow text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
               >
                 <Baby size={16} className="inline mr-2" /> Kids
               </button>
               <button
                 onClick={() => setConfig({ ...config, mode: AppMode.Adult })}
                 className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${config.mode === AppMode.Adult ? 'bg-slate-700 shadow text-purple-300' : 'text-slate-500 hover:text-slate-800'}`}
               >
                 <Skull size={16} className="inline mr-2" /> Adult
               </button>
            </div>
         </div>

         <div className="flex items-center gap-2">
            <button onClick={handleShareConfig} className={`p-2 rounded-full hover:bg-black/5 transition ${isAdultMode ? 'text-slate-400 hover:bg-white/10' : 'text-slate-500'}`} title="Share">
               <Share2 size={18} />
            </button>
            <button onClick={handleSaveConfig} className={`p-2 rounded-full hover:bg-black/5 transition ${isAdultMode ? 'text-slate-400 hover:bg-white/10' : 'text-slate-500'}`} title="Save">
               <Save size={18} />
            </button>
            <button onClick={handleClearAll} className={`p-2 rounded-full hover:bg-red-50 text-red-400 transition ${isAdultMode ? 'hover:bg-red-900/20' : ''}`} title="Clear">
               <Trash2 size={18} />
            </button>
         </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 w-full max-w-md px-4 animate-fade-in-up">
           <div className="bg-red-50 border border-red-200 rounded-lg p-3 shadow-lg flex items-center gap-3">
              <AlertCircle className="text-red-500 shrink-0" size={20} />
              <div className="flex-1 text-sm text-red-700 font-medium">{error}</div>
              <button onClick={() => setError(null)}><XCircle size={18} className="text-red-400" /></button>
           </div>
        </div>
      )}

      {/* Save Toast */}
      {saveMessage && (
         <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 bg-green-600 text-white text-xs px-4 py-2 rounded-full shadow-lg animate-fade-in-up font-bold">
            {saveMessage}
         </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-8">
        
        {/* Workspace Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Controls (4 cols) */}
            <div className="lg:col-span-4 space-y-6">
                
                {/* Main Configuration Card */}
                <div className={`rounded-2xl p-6 shadow-sm border ${isAdultMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <form ref={formRef} onSubmit={handleGenerate} className="space-y-6">
                        
                        {/* Theme */}
                        <div className="space-y-2">
                            <label className={`text-xs font-bold uppercase tracking-wider ${isAdultMode ? 'text-slate-500' : 'text-slate-400'}`}>Book Theme</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={config.theme}
                                    onChange={(e) => setConfig({ ...config, theme: e.target.value })}
                                    placeholder="e.g. Space Cats"
                                    className={`w-full p-3 rounded-xl border outline-none focus:ring-2 focus:ring-purple-500 transition ${isAdultMode ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-600' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                                />
                                <button type="button" onClick={handleGetSuggestions} disabled={loadingSuggestions} className="absolute right-2 top-2 p-1.5 text-purple-500 hover:bg-purple-500/10 rounded-lg transition">
                                    {loadingSuggestions ? <Loader size={16} className="animate-spin" /> : <Sparkles size={16} />}
                                </button>
                            </div>
                            {suggestions.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    {suggestions.map((s, i) => (
                                        <button key={i} type="button" onClick={() => applySuggestion(s)} className="text-[10px] px-2 py-1 rounded bg-purple-100 text-purple-700 hover:bg-purple-200 transition">
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Name */}
                        <div className="space-y-2">
                            <label className={`text-xs font-bold uppercase tracking-wider ${isAdultMode ? 'text-slate-500' : 'text-slate-400'}`}>Kid's Name</label>
                            <input
                                type="text"
                                value={config.name}
                                onChange={(e) => setConfig({ ...config, name: e.target.value })}
                                placeholder="e.g. Charlie"
                                className={`w-full p-3 rounded-xl border outline-none focus:ring-2 focus:ring-purple-500 transition ${isAdultMode ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-600' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                            />
                        </div>

                         {/* Sliders Group */}
                        <div className={`p-4 rounded-xl space-y-5 ${isAdultMode ? 'bg-slate-950/50' : 'bg-slate-50'}`}>
                            {/* Page Count */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-semibold">
                                    <span className={isAdultMode ? 'text-slate-400' : 'text-slate-500'}>Pages</span>
                                    <span>{config.pageCount}</span>
                                </div>
                                <input 
                                    type="range" min="1" max="10" 
                                    value={config.pageCount} 
                                    onChange={(e) => setConfig({...config, pageCount: parseInt(e.target.value)})} 
                                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                                />
                            </div>

                            {/* Line Width */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-semibold">
                                    <span className={isAdultMode ? 'text-slate-400' : 'text-slate-500'}>Line Width</span>
                                    <span>{config.lineWidth}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <PenTool size={14} className="text-slate-400" />
                                    <input 
                                        type="range" min="1" max="10" 
                                        value={config.lineWidth} 
                                        onChange={(e) => setConfig({...config, lineWidth: parseInt(e.target.value)})} 
                                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                                    />
                                    <div className={`w-4 h-4 rounded-full bg-black`} style={{ transform: `scale(${0.5 + (config.lineWidth/10)})` }} />
                                </div>
                            </div>
                        </div>
                        
                         {/* Quality / API Key */}
                        {!hasApiKey && (
                            <div onClick={handleSelectKey} className="text-xs text-center p-2 bg-yellow-100 text-yellow-800 rounded cursor-pointer hover:bg-yellow-200 transition">
                                ⚠ Select API Key for HD
                            </div>
                        )}

                        {/* Generate Button */}
                        <button
                            type="submit"
                            disabled={isGenerating || !config.theme}
                            className={`w-full py-3 rounded-xl font-bold text-white shadow-lg transform transition active:scale-95 disabled:opacity-50 disabled:transform-none flex justify-center items-center gap-2 relative overflow-hidden ${isAdultMode ? 'bg-purple-700 hover:bg-purple-600' : 'bg-gradient-to-r from-purple-600 to-indigo-600'}`}
                        >
                            <div className="relative z-10 flex items-center gap-2">
                                {isGenerating ? <Loader className="animate-spin" size={20} /> : <Wand2 size={20} />}
                                {isGenerating ? progress || 'Creating...' : 'Generate Book'}
                            </div>
                            {isGenerating && (
                                <div className="absolute left-0 top-0 bottom-0 bg-white/20 transition-all duration-300" style={{ width: `${progressPercent}%` }} />
                            )}
                        </button>

                    </form>
                </div>

                {/* Cover Art Generator Section */}
                <div className={`rounded-2xl p-6 shadow-sm border ${isAdultMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                    <h3 className={`text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2 ${isAdultMode ? 'text-slate-500' : 'text-slate-400'}`}>
                        <ImageIcon size={14} /> Cover Art
                    </h3>
                    
                    {config.coverImage ? (
                        <div className="relative aspect-[3/4] w-full rounded-lg overflow-hidden border border-slate-200 group">
                            <img src={config.coverImage} alt="Cover" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                                <button onClick={handleGenerateCover} className="bg-white text-black px-4 py-2 rounded-full text-xs font-bold hover:bg-slate-100">
                                    Regenerate
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className={`aspect-[3/4] w-full rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-3 p-4 text-center ${isAdultMode ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'}`}>
                            <p className="text-xs text-slate-500">Create a custom full-color cover based on your theme.</p>
                            <button 
                                onClick={handleGenerateCover}
                                disabled={isGeneratingCover || !config.theme}
                                className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${isAdultMode ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-white text-purple-600 border border-purple-200 hover:bg-purple-50'}`}
                            >
                                {isGeneratingCover ? <Loader className="animate-spin" size={16} /> : 'Generate Cover'}
                            </button>
                        </div>
                    )}
                </div>

            </div>

            {/* Right Column: Results (8 cols) */}
            <div className="lg:col-span-8">
                 {images.length > 0 ? (
                    <ImageDisplay 
                        images={images}
                        mode={config.mode}
                        onRegenerate={handleRegeneratePage} 
                        onDownloadAll={handleDownloadPDF} 
                        onReorder={handleReorderImages}
                        canUndo={historyIndex > 0}
                        canRedo={historyIndex < history.length - 1}
                        onUndo={handleUndo}
                        onRedo={handleRedo}
                    />
                 ) : (
                    <div className="h-full min-h-[400px] flex flex-col items-center justify-center opacity-30">
                        <Wand2 size={48} className="mb-4" />
                        <p className="text-xl font-medium">Ready to create magic?</p>
                        <p className="text-sm">Enter a theme on the left to get started.</p>
                    </div>
                 )}
            </div>

        </div>
      </main>

      <ChatBot />
    </div>
  );
};

export default App;
