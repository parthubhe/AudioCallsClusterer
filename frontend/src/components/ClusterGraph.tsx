import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Tag, Check, Play, Search, CheckSquare, Square, Download, Sparkles } from 'lucide-react';

interface ClusterGraphProps {
  clusters: string[][];
  labels: Record<string, string>;
  onSelectAudio: (url: string) => void;
  onLabelChange: (clusterIdx: number, label: string) => void;
  playingUrl: string | null;
  jobId?: string | null;
  batchName?: string | null;
}

export default function ClusterGraph({ clusters, labels, onSelectAudio, onLabelChange, playingUrl, jobId, batchName }: ClusterGraphProps) {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [exporting, setExporting] = useState(false);
  const [selectedClusters, setSelectedClusters] = useState<Set<number>>(new Set());
  const [extracting, setExtracting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Sort clusters so biggest are first
  const sortedClusters = useMemo(() => {
    return [...clusters].sort((a, b) => b.length - a.length);
  }, [clusters]);

  // Filter clusters by search query
  const filteredClusters = useMemo(() => {
    if (!searchQuery.trim()) return sortedClusters.map((c, i) => ({ cluster: c, origIdx: i }));
    const q = searchQuery.toLowerCase().trim();
    return sortedClusters
      .map((c, i) => ({ cluster: c, origIdx: i }))
      .filter(({ cluster, origIdx }) => {
        const label = (labels[String(origIdx)] || '').toLowerCase();
        const clusterName = `cluster ${origIdx + 1}`;
        return label.includes(q) || clusterName.includes(q) || `${cluster.length} clips`.includes(q);
      });
  }, [sortedClusters, labels, searchQuery]);

  const startEditing = (idx: number) => {
    setEditingIdx(idx);
    setEditValue(labels[String(idx)] || '');
  };

  const commitLabel = (idx: number) => {
    onLabelChange(idx, editValue.trim());
    setEditingIdx(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'Enter') commitLabel(idx);
    if (e.key === 'Escape') setEditingIdx(null);
  };

  const handleBulkExport = async () => {
    if (!jobId) return;
    setExporting(true);
    try {
      const response = await fetch(`http://localhost:8000/api/export-callertunes/${jobId}`, {
        method: 'POST'
      });
      if (response.ok) {
        const data = await response.json();
        alert(`Success! ${data.message}`);
      } else {
        const errData = await response.json().catch(() => ({}));
        alert(`Export failed: ${errData.detail || response.statusText}`);
      }
    } catch (e) {
      alert(`Export failed: ${e}`);
    } finally {
      setExporting(false);
    }
  };

  const handleExtract = async () => {
    if (!batchName) {
      alert("No batch name provided. Please save the batch first before extracting!");
      return;
    }
    if (selectedClusters.size === 0) return;

    setExtracting(true);
    const selectedData = Array.from(selectedClusters).map(idx => {
      const cluster = sortedClusters[idx];
      return {
        label: labels[String(idx)] || `Cluster ${idx + 1}`,
        urls: cluster
      };
    });

    try {
      const response = await fetch(`http://localhost:8000/api/extract-clusters`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch_name: batchName, selected_clusters: selectedData })
      });
      if (response.ok) {
        const data = await response.json();
        alert(`Success! ${data.message}`);
        setSelectedClusters(new Set());
      } else {
        const errData = await response.json().catch(() => ({}));
        alert(`Extraction failed: ${errData.detail || response.statusText}`);
      }
    } catch (e) {
      alert(`Extraction failed: ${e}`);
    } finally {
      setExtracting(false);
    }
  };

  const toggleSelect = (idx: number) => {
    const next = new Set(selectedClusters);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    setSelectedClusters(next);
  };

  const toggleSelectAll = () => {
    if (selectedClusters.size === filteredClusters.length && filteredClusters.length > 0) {
      setSelectedClusters(new Set());
    } else {
      setSelectedClusters(new Set(filteredClusters.map(item => item.origIdx)));
    }
  };

  return (
    <div className="w-full h-full flex flex-col">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/5 bg-black/20 backdrop-blur-sm">
        {/* Search input and selection controls */}
        <div className="flex items-center gap-2.5 flex-1 min-w-[240px] max-w-md">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search clusters by label or #..."
              className="w-full bg-white/5 border border-white/10 hover:border-white/20 focus:border-cyan-400/60 rounded-lg pl-8 pr-3 py-1.5 text-xs text-gray-200 placeholder-gray-500 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 hover:text-gray-300"
              >
                ✕
              </button>
            )}
          </div>

          <button
            onClick={toggleSelectAll}
            className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 transition-all flex-shrink-0"
            title="Toggle Select All Filtered"
          >
            {selectedClusters.size > 0 && selectedClusters.size === filteredClusters.length ? (
              <CheckSquare size={13} className="text-cyan-400" />
            ) : (
              <Square size={13} className="text-gray-400" />
            )}
            <span className="text-[11px] font-medium">
              {selectedClusters.size > 0 && selectedClusters.size === filteredClusters.length ? 'Deselect All' : 'Select All'}
            </span>
          </button>
        </div>

        {/* Action Controls & Summary */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <span className="font-semibold text-gray-300">{filteredClusters.length}</span>
            <span>of {sortedClusters.length} clusters</span>
            {selectedClusters.size > 0 && (
              <span className="bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-md font-semibold text-[10px] ml-1">
                {selectedClusters.size} selected
              </span>
            )}
          </div>

          <button
            onClick={handleExtract}
            disabled={extracting || selectedClusters.size === 0}
            className="bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:from-emerald-500/30 hover:to-teal-500/30 text-emerald-300 text-xs font-bold py-1.5 px-4 rounded-lg transition-all disabled:opacity-30 flex items-center gap-2 border border-emerald-500/30 shadow-sm"
          >
            <Download size={13} />
            {extracting ? 'Extracting...' : 'Extract Selected'}
          </button>
        </div>
      </div>
      
      {/* Clusters Grid */}
      <div className="flex-1 p-4 overflow-y-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        <AnimatePresence>
          {filteredClusters.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-500 gap-3">
              <Search size={32} className="opacity-40 text-cyan-500" />
              <p className="text-sm">No clusters match your search query "{searchQuery}".</p>
            </div>
          ) : (
            filteredClusters.map(({ cluster, origIdx: i }) => {
              const label = labels[String(i)] || '';
              const isEditing = editingIdx === i;
              const isCallerTunes = label.toLowerCase() === 'caller tunes';
              const isSelected = selectedClusters.has(i);

              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.25, delay: Math.min(i * 0.02, 0.2) }}
                  key={i}
                  className={`
                    h-[340px] rounded-2xl p-4.5 transition-all flex flex-col justify-between group relative overflow-hidden backdrop-blur-md
                    ${isSelected ? 'ring-2 ring-cyan-400/80 shadow-[0_0_25px_rgba(34,211,238,0.25)]' : ''}
                    ${isCallerTunes 
                      ? 'bg-gradient-to-b from-indigo-950/40 to-slate-900/60 border-2 border-indigo-500/50 shadow-[0_4px_24px_rgba(99,102,241,0.15)] hover:border-indigo-400/70 hover:shadow-[0_8px_32px_rgba(99,102,241,0.25)]' 
                      : 'bg-white/[0.03] border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:bg-white/[0.06] hover:border-cyan-500/40 hover:shadow-[0_8px_30px_rgba(6,182,212,0.15)]'
                    }
                  `}
                >
                  {/* Top Part: Header + Label */}
                  <div className="flex-shrink-0">
                    {/* Header */}
                    <div className="flex justify-between items-center mb-2.5">
                      <div className="flex items-center gap-2.5">
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(i)}
                          className="w-4 h-4 rounded border-gray-600 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-gray-900 bg-gray-700 cursor-pointer transition-colors"
                        />
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-bold text-gray-200 group-hover:text-white transition-colors">
                            Cluster {i + 1}
                          </h3>
                          {isCallerTunes && (
                            <span className="flex items-center gap-1 text-[9px] uppercase tracking-wider font-extrabold bg-indigo-500/30 text-indigo-300 px-1.5 py-0.5 rounded border border-indigo-500/40">
                              <Sparkles size={10} /> Music
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-xs bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded-full font-semibold">
                        {cluster.length} {cluster.length === 1 ? 'clip' : 'clips'}
                      </span>
                    </div>

                    {/* Label section */}
                    <div>
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            autoFocus
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => handleKeyDown(e, i)}
                            onBlur={() => commitLabel(i)}
                            placeholder="e.g. Not Reachable — Hindi"
                            className="flex-1 bg-white/5 border border-cyan-500/50 rounded-lg px-3 py-1 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-cyan-400 transition-colors shadow-inner"
                          />
                          <button
                            onClick={() => commitLabel(i)}
                            className="p-1 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-colors"
                          >
                            <Check size={14} />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => startEditing(i)}
                          className={`
                            flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg transition-all w-full text-left
                            ${label
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                              : 'bg-white/5 text-gray-500 border border-transparent hover:border-white/15 hover:text-gray-400'
                            }
                          `}
                        >
                          <Tag size={11} className="flex-shrink-0" />
                          <span className="truncate">{label || 'Add label...'}</span>
                        </button>
                      )}
                      
                      {isCallerTunes && (
                        <button
                          onClick={handleBulkExport}
                          disabled={exporting}
                          className="mt-1.5 text-[11px] font-semibold bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-md transition-colors w-full flex items-center justify-center gap-1.5"
                          title="Exports all audio files to 'backend/exported_callertunes'"
                        >
                          {exporting ? (
                            <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                          ) : (
                            <Download size={12} />
                          )}
                          {exporting ? 'Exporting...' : 'Bulk Export Caller Tunes'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Scrollable Audio Clips Tray (Fixed-height container with scrollable body) */}
                  <div className="flex-1 min-h-0 mt-2.5 flex flex-col bg-black/40 border border-white/5 rounded-xl p-2.5 overflow-hidden">
                    <div className="flex items-center justify-between text-[10px] text-gray-400 font-medium mb-1.5 px-0.5 flex-shrink-0">
                      <span className="uppercase tracking-wider text-gray-500 font-bold">Audio Clips</span>
                      <span className="text-gray-500">
                        {cluster.length > 15 ? 'Scroll to view all' : `${cluster.length} total`}
                      </span>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto thin-scrollbar flex flex-wrap content-start gap-2 pr-1">
                      {cluster.map((url, j) => {
                        const isPlaying = playingUrl === url;
                        return (
                          <motion.button
                            key={j}
                            whileHover={{ scale: 1.12 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => onSelectAudio(url)}
                            title={url.split('/').pop()}
                            className={`
                              w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold
                              border transition-all cursor-pointer relative flex-shrink-0
                              ${isPlaying
                                ? 'bg-gradient-to-tr from-emerald-400 to-cyan-300 shadow-[0_0_16px_rgba(52,211,153,0.6)] border-emerald-300 text-[#0b0c10]'
                                : 'bg-gradient-to-tr from-blue-600/80 to-cyan-500/80 shadow-[0_0_8px_rgba(34,211,238,0.2)] border-white/20 hover:border-white/60 text-white/90'
                              }
                            `}
                          >
                            {isPlaying ? <Play size={11} fill="currentColor" /> : j + 1}
                            {/* Playing ring animation */}
                            {isPlaying && (
                              <motion.span
                                className="absolute inset-0 rounded-full border-2 border-emerald-400/70"
                                animate={{ scale: [1, 1.45], opacity: [0.7, 0] }}
                                transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
                              />
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

