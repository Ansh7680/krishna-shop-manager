import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PackagePlus, Search, X } from 'lucide-react';
import { Item } from '@/types';
import { formatINR } from '@/lib/format';

interface SearchableItemSelectProps {
  items: Item[];
  value: string;
  useBuyRate?: boolean;
  placeholder?: string;
  onSelect: (itemId: string) => void;
  onClear?: () => void;
  onFocusRow?: () => void;
  onRequestNewItem?: () => void;
}

export const SearchableItemSelect: React.FC<SearchableItemSelectProps> = ({
  items,
  value,
  useBuyRate = false,
  placeholder = 'Type to search item name / SKU / HSN...',
  onSelect,
  onClear,
  onFocusRow,
  onRequestNewItem
}) => {
  const selectedItem = useMemo(() => items.find((i) => i.id === value) || null, [items, value]);
  const [query, setQuery] = useState(selectedItem?.name || '');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery(selectedItem?.name || '');
    }
  }, [selectedItem, open]);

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
      const portalEl = document.getElementById('kt-item-search-portal');
      if (portalEl?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selectedItem && query === selectedItem.name)) return items.slice(0, 40);
    return items
      .filter(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          it.sku.toLowerCase().includes(q) ||
          it.hsn_code.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [items, query, selectedItem]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  const pick = (item: Item) => {
    onSelect(item.id);
    setQuery(item.name);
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
    <div ref={wrapperRef} className="relative flex items-center w-full">
      <Search className="h-3.5 w-3.5 text-slate-400 ml-2 shrink-0 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        placeholder={placeholder}
        onFocus={() => {
          onFocusRow?.();
          updatePosition();
          setOpen(true);
          if (selectedItem) inputRef.current?.select();
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          if (!open) {
            updatePosition();
            setOpen(true);
          }
        }}
        onKeyDown={handleKeyDown}
        className="w-full h-9 bg-transparent px-2 text-xs sm:text-sm font-semibold text-blue-950 placeholder:text-slate-400 placeholder:font-normal focus:outline-none"
      />
      {(query || value) && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            onClear?.();
            inputRef.current?.focus();
            setOpen(true);
          }}
          className="p-1 mr-1 text-slate-400 hover:text-red-600 rounded"
          aria-label="Clear item"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {open &&
        rect &&
        createPortal(
          <div
            id="kt-item-search-portal"
            style={{
              position: 'absolute',
              top: rect.top + 2,
              left: rect.left,
              width: Math.min(rect.width, window.innerWidth - 16),
              zIndex: 80
            }}
            className="max-h-72 overflow-y-auto rounded-lg border border-blue-300 bg-white shadow-2xl"
          >
            {filtered.length === 0 ? (
              <div className="p-3 text-xs text-slate-500 text-center">No matching item found for &ldquo;{query}&rdquo;</div>
            ) : (
              filtered.map((it, idx) => {
                const stk = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
                const price = useBuyRate ? it.purchase_price_paise : it.selling_price_paise;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(it);
                    }}
                    className={`w-full px-3 py-2 text-left border-b border-slate-100 last:border-0 flex items-center justify-between gap-2 transition-colors ${
                      idx === activeIdx ? 'bg-blue-900 text-white' : 'hover:bg-blue-50 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold truncate">{it.name}</p>
                      <p className={`text-[11px] truncate ${idx === activeIdx ? 'text-blue-100' : 'text-slate-500'}`}>
                        SKU: {it.sku || '-'} • HSN: {it.hsn_code || '-'} • GST {it.gst_percent}% • Stock: <strong>{stk} {it.unit}</strong>
                      </p>
                    </div>
                    <span className={`text-xs font-extrabold tabular-nums shrink-0 ${idx === activeIdx ? 'text-amber-300' : 'text-blue-950'}`}>
                      {formatINR(price)}/{it.unit}
                    </span>
                  </button>
                );
              })
            )}
            {onRequestNewItem && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setOpen(false);
                  onRequestNewItem();
                }}
                className="w-full px-3 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border-t border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <PackagePlus className="h-4 w-4" /> + Add New Item
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
