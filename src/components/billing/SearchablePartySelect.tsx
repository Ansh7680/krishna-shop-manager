import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, UserPlus, X } from 'lucide-react';
import { Party } from '@/types';

interface SearchablePartySelectProps {
  parties: Party[];
  value: string;
  placeholder?: string;
  addNewLabel?: string;
  onSelect: (partyId: string) => void;
  onRequestNewParty?: () => void;
}

export const SearchablePartySelect: React.FC<SearchablePartySelectProps> = ({
  parties,
  value,
  placeholder = 'Search customer / supplier by name, mobile or GST...',
  addNewLabel = '+ Add New Party',
  onSelect,
  onRequestNewParty
}) => {
  const selectedParty = useMemo(() => parties.find((p) => p.id === value) || null, [parties, value]);
  const [query, setQuery] = useState(selectedParty?.name || '');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dropdownSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery(selectedParty?.name || '');
    }
  }, [selectedParty, open]);

  const updatePosition = () => {
    const el = wrapperRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setRect({
      top: r.bottom + window.scrollY,
      left: r.left + window.scrollX,
      width: Math.max(r.width, 320)
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onResize = () => updatePosition();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wrapperRef.current?.contains(target)) return;
      const portalEl = document.getElementById('kt-party-search-portal');
      if (portalEl?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selectedParty && query === selectedParty.name)) return parties.slice(0, 80);
    return parties
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.mobile_1 || '').toLowerCase().includes(q) ||
          (p.mobile_2 || '').toLowerCase().includes(q) ||
          (p.gst_number || '').toLowerCase().includes(q) ||
          (p.company_name || '').toLowerCase().includes(q) ||
          p.party_type.toLowerCase().includes(q)
      )
      .slice(0, 80);
  }, [parties, query, selectedParty]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  const pick = (party: Party) => {
    onSelect(party.id);
    setQuery(party.name);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      pick(filtered[activeIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className="relative flex-1 min-w-0">
      <button
        type="button"
        onClick={() => {
          updatePosition();
          setOpen((v) => !v);
          setQuery('');
          setTimeout(() => dropdownSearchRef.current?.focus(), 20);
        }}
        className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm font-semibold text-slate-900 hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          {selectedParty ? (
            <span className="truncate">
              {selectedParty.name}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({selectedParty.mobile_1}) [{selectedParty.party_type}]
              </span>
            </span>
          ) : (
            <span className="text-slate-400 font-normal truncate">{placeholder}</span>
          )}
        </div>
        <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
      </button>

      {open &&
        rect &&
        createPortal(
          <div
            id="kt-party-search-portal"
            style={{
              position: 'absolute',
              top: rect.top + 4,
              left: rect.left,
              width: Math.min(rect.width, window.innerWidth - 16),
              zIndex: 95
            }}
            className="rounded-xl border-2 border-blue-400 bg-white shadow-2xl overflow-hidden"
          >
            {/* Dedicated Search Bar inside Dropdown */}
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-2.5 py-2">
              <Search className="h-4 w-4 text-blue-700 shrink-0" />
              <input
                ref={dropdownSearchRef}
                type="text"
                value={query}
                placeholder={placeholder}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {query && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuery('');
                    dropdownSearchRef.current?.focus();
                  }}
                  className="text-slate-400 hover:text-red-600 p-1"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Matching Parties */}
            <div className="max-h-64 overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="p-3 text-xs text-slate-500 text-center">
                  No matching party found for &ldquo;{query}&rdquo;
                </div>
              ) : (
                filtered.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(p);
                    }}
                    className={`w-full px-3 py-2.5 text-left border-b border-slate-100 last:border-0 flex items-center justify-between gap-2 transition-colors ${
                      idx === activeIdx ? 'bg-blue-900 text-white' : 'hover:bg-blue-50 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold truncate">
                        {p.name}
                        {p.company_name ? ` — ${p.company_name}` : ''}
                      </p>
                      <p className={`text-[11px] truncate ${idx === activeIdx ? 'text-blue-100' : 'text-slate-500'}`}>
                        Mob: {p.mobile_1 || '-'}
                        {p.gst_number ? ` • GST: ${p.gst_number}` : ''}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                        idx === activeIdx
                          ? 'bg-amber-400 text-blue-950'
                          : p.party_type === 'supplier'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-900'
                      }`}
                    >
                      {p.party_type}
                    </span>
                  </button>
                ))
              )}
            </div>

            {onRequestNewParty && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setOpen(false);
                  onRequestNewParty();
                }}
                className="w-full px-3 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border-t border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <UserPlus className="h-4 w-4" /> {addNewLabel}
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
