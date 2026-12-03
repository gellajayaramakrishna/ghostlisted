"use client";

import { useRef, type KeyboardEvent } from "react";
import { nextTabIndex } from "../_lib/tabs";

export type TabDef = { id: string; label: string };

export const tabButtonId = (prefix: string, id: string) => `${prefix}-tab-${id}`;
export const tabPanelId = (prefix: string, id: string) => `${prefix}-panel-${id}`;

type Props = {
  tabs: readonly TabDef[];
  selected: string;
  onSelect: (id: string) => void;
  /** Used to build the ids that tie each tab to its panel. */
  prefix: string;
  label: string;
};

/** Tabs with arrow-key, Home and End support. Selecting follows focus (requirement 7.3). */
export function Tabs({ tabs, selected, onSelect, prefix, label }: Props) {
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = nextTabIndex(event.key, index, tabs.length);
    if (next === null) return;
    event.preventDefault();
    const tab = tabs[next]!;
    onSelect(tab.id);
    buttons.current[tab.id]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className="flex gap-1 border-b border-line-soft">
      {tabs.map((tab, index) => {
        const active = tab.id === selected;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              buttons.current[tab.id] = el;
            }}
            id={tabButtonId(prefix, tab.id)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={tabPanelId(prefix, tab.id)}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              active ? "border-candle text-ink" : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
