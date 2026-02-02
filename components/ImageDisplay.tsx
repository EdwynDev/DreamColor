
import React, { useState } from 'react';
import { AppMode, GeneratedImage } from '../types';
import { Download, ZoomIn, X, RefreshCw, Loader2, Share2, FileDown, GripVertical, Undo2, Redo2, Info } from 'lucide-react';

interface ImageDisplayProps {
  images: GeneratedImage[];
  mode: AppMode;
  onRegenerate: (image: GeneratedImage) => void;
  onDownloadAll: () => void;
  onReorder: (images: GeneratedImage[]) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

export const ImageDisplay: React.FC<ImageDisplayProps> = ({ 
  images, 
  mode, 
  onRegenerate, 
  onDownloadAll, 
  onReorder,
  canUndo,
  canRedo,
  onUndo,
  onRedo
}) => {
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleShare = async (img: GeneratedImage) => {
    if (navigator.share) {
      try {
        const res = await fetch(img.url);
        const blob = await res.blob();
        const file = new File([blob], "coloring-page.png", { type: "image/png" });
        await navigator.share({
          title: 'DreamColor Page',
          text: `Check out this coloring page I generated! Prompt: ${img.prompt}`,
          files: [file]
        });
      } catch (err) {
        console.error("Error sharing", err);
      }
    } else {
        alert("Sharing is not supported on this device/browser. Use the download button instead.");
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null) return;
    if (draggedIndex === dropIndex) return;

    const newImages = [...images];
    const [movedItem] = newImages.splice(draggedIndex, 1);
    newImages.splice(dropIndex, 0, movedItem);
    
    onReorder(newImages);
    setDraggedIndex(null);
  };

  if (images.length === 0) return null;

  const isAdult = mode === AppMode.Adult;
  const textColor = isAdult ? 'text-slate-100' : 'text-slate-800';
  const subTextColor = isAdult ? 'text-slate-400' : 'text-slate-500';
  const cardBg = isAdult ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  
  return (
    <>
      <div className="mt-12 space-y-6 animate-fade-in-up">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
             <h2 className={`text-2xl font-bold font-display ${textColor}`}>Your Pages</h2>
             <span className={`text-sm font-medium px-3 py-1 rounded-full border ${isAdult ? 'bg-slate-800 border-slate-600 text-slate-300' : 'bg-white border-slate-200 text-slate-500'}`}>
                {images.length} pages
             </span>
             <div className="flex items-center gap-1 ml-4 border-l pl-4 border-slate-300/30">
                <button 
                  onClick={onUndo} 
                  disabled={!canUndo}
                  className={`p-2 rounded-full transition ${!canUndo ? 'opacity-30 cursor-not-allowed' : isAdult ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-slate-200 text-slate-600'}`}
                  title="Undo Reorder"
                >
                  <Undo2 size={18} />
                </button>
                <button 
                  onClick={onRedo} 
                  disabled={!canRedo}
                  className={`p-2 rounded-full transition ${!canRedo ? 'opacity-30 cursor-not-allowed' : isAdult ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-slate-200 text-slate-600'}`}
                  title="Redo Reorder"
                >
                  <Redo2 size={18} />
                </button>
             </div>
          </div>
          
          <button
            onClick={onDownloadAll}
            className={`flex items-center gap-2 px-6 py-2 rounded-full transition font-bold shadow-md hover:shadow-lg text-sm ${isAdult ? 'bg-purple-600 text-white hover:bg-purple-500' : 'bg-slate-800 text-white hover:bg-slate-700'}`}
          >
            <FileDown size={18} />
            Download Book (PDF)
          </button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          {images.map((img, idx) => (
            <div 
              key={img.id}
              draggable={!img.isLoading}
              onDragStart={(e) => handleDragStart(e, idx)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, idx)}
              className={`group relative p-3 rounded-xl shadow-sm border transition-all duration-300 ${cardBg} ${draggedIndex === idx ? 'opacity-50 border-dashed border-purple-500' : 'hover:shadow-xl hover:-translate-y-1'}`}
              title={img.prompt} // Simple native tooltip fallback
            >
               {/* Drag Handle */}
               <div className="absolute top-2 right-2 z-20 opacity-0 group-hover:opacity-100 cursor-grab text-slate-400 bg-black/10 rounded p-1">
                 <GripVertical size={16} />
               </div>

               {/* Prompt Tooltip (Custom Hover) */}
               <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-64 bg-black/90 text-white text-xs p-2 rounded shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 text-center">
                  {img.prompt}
                  <div className="absolute bottom-[-4px] left-1/2 -translate-x-1/2 w-2 h-2 bg-black/90 rotate-45"></div>
               </div>

              <div className="aspect-[3/4] w-full overflow-hidden rounded-lg bg-white relative border border-slate-100">
                {img.isLoading && (
                  <div className="absolute inset-0 z-10 bg-white/80 backdrop-blur-sm flex items-center justify-center animate-in fade-in duration-300">
                    <div className="flex flex-col items-center gap-2">
                        <Loader2 className="animate-spin text-purple-600" size={32} />
                        <span className="text-xs font-semibold text-purple-600">Regenerating...</span>
                    </div>
                  </div>
                )}
                
                <img 
                  src={img.url} 
                  alt={`Page ${idx + 1}`} 
                  className={`w-full h-full object-contain p-2 transition-opacity duration-300 ${img.isLoading ? 'opacity-50' : ''}`}
                />
                
                {/* Overlay */}
                {!img.isLoading && (
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 flex-wrap p-2 cursor-default">
                     <button 
                       onClick={() => setSelectedImage(img)}
                       className="bg-white text-slate-900 p-2 rounded-full hover:bg-purple-50 transition transform hover:scale-110"
                       title="Zoom In"
                     >
                       <ZoomIn size={18} />
                     </button>
                     <button 
                       onClick={() => onRegenerate(img)}
                       className="bg-white text-slate-900 p-2 rounded-full hover:bg-purple-50 transition transform hover:scale-110"
                       title="Regenerate this page"
                     >
                       <RefreshCw size={18} />
                     </button>
                     <button 
                       onClick={() => handleShare(img)}
                       className="bg-white text-slate-900 p-2 rounded-full hover:bg-purple-50 transition transform hover:scale-110"
                       title="Share Page"
                     >
                       <Share2 size={18} />
                     </button>
                     <a 
                       href={img.url} 
                       download={`coloring-page-${idx+1}.png`}
                       className="bg-white text-slate-900 p-2 rounded-full hover:bg-purple-50 transition transform hover:scale-110"
                       title="Download Single Image"
                     >
                       <Download size={18} />
                     </a>
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-start gap-2">
                <span className={`flex-shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded ${isAdult ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>
                  #{idx + 1}
                </span>
                <p className={`text-xs font-medium leading-tight line-clamp-2 ${subTextColor}`}>{img.prompt}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="relative bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
             <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-bold text-lg text-slate-800 truncate pr-4">
                  {selectedImage.prompt}
                </h3>
                <button 
                  onClick={() => setSelectedImage(null)}
                  className="p-2 hover:bg-slate-100 rounded-full transition"
                >
                  <X size={24} className="text-slate-500" />
                </button>
             </div>
             <div className="flex-1 overflow-auto p-4 bg-slate-50 flex items-center justify-center">
               <img 
                 src={selectedImage.url} 
                 alt="Zoomed view" 
                 className="max-w-full max-h-full object-contain shadow-md" 
               />
             </div>
             <div className="p-4 border-t border-slate-100 flex justify-end gap-2">
                <button 
                   onClick={() => handleShare(selectedImage)}
                   className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 transition font-medium"
                 >
                   <Share2 size={18} /> Share
               </button>
               <a 
                   href={selectedImage.url} 
                   download="coloring-page.png"
                   className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition font-medium"
                 >
                   <Download size={18} /> Download
               </a>
             </div>
          </div>
          {/* Close on backdrop click */}
          <div className="absolute inset-0 -z-10" onClick={() => setSelectedImage(null)} />
        </div>
      )}
    </>
  );
};
