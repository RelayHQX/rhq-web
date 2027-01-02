"use client";

export interface DotColumnItem {
  label: string;
  value: number;
  formattedValue: string;
  accent?: "emerald" | "sky" | "amber" | "white" | "muted";
}

interface DotMatrixChartProps {
  title: string;
  headline: string;
  subtitle?: string;
  items: DotColumnItem[];
  tabs?: { id: string; label: string }[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
}

const DOT_COLOR_MAP: Record<NonNullable<DotColumnItem["accent"]>, string> = {
  emerald: "bg-emerald-400",
  sky: "bg-sky-400",
  amber: "bg-amber-400",
  white: "bg-white",
  muted: "bg-neutral-500",
};

const MAX_DOT_ROWS = 8;

export function DotMatrixChart({
  title,
  headline,
  subtitle,
  items,
  tabs,
  activeTab,
  onTabChange,
}: DotMatrixChartProps) {
  const maxVal = Math.max(1, ...items.map((item) => item.value));

  return (
    <section className="rounded-3xl bg-white/4 border border-white/10 overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="px-6 py-6 sm:px-7 border-b border-white/10 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-mono uppercase tracking-wider text-neutral-400">
            {title}
          </div>
          <div className="text-4xl sm:text-5xl font-semibold tracking-tight text-white">
            {headline}
          </div>
          {subtitle && (
            <p className="text-sm text-neutral-400">{subtitle}</p>
          )}
        </div>

        {tabs && tabs.length > 0 && onTabChange && (
          <div className="inline-flex items-center gap-1 p-1.5 rounded-full bg-white/5 border border-white/10 self-start">
            {tabs.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                    isActive
                      ? "bg-white text-black font-medium"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Dot Matrix Columns */}
      <div className="px-6 py-8 sm:px-7 bg-black/40">
        <div
          className="grid gap-5 sm:gap-6 items-end"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))`,
          }}
        >
          {items.map((item) => {
            const ratio = item.value > 0 ? item.value / maxVal : 0;
            const filledRows =
              item.value > 0
                ? Math.max(1, Math.round(ratio * MAX_DOT_ROWS))
                : 0;
            const activeColor = DOT_COLOR_MAP[item.accent ?? "white"];

            return (
              <div key={item.label} className="flex flex-col items-center gap-3.5">
                {/* 2-dot wide column stack for clean Image-2 matrix aesthetic */}
                <div className="flex flex-col-reverse gap-2 h-40 justify-start">
                  {Array.from({ length: MAX_DOT_ROWS }).map((_, rowIdx) => {
                    const isFilled = rowIdx < filledRows;
                    return (
                      <div key={rowIdx} className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full transition-colors ${
                            isFilled ? activeColor : "bg-white/10"
                          }`}
                        />
                        <span
                          className={`w-2.5 h-2.5 rounded-full transition-colors ${
                            isFilled ? activeColor : "bg-white/10"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="text-center space-y-1">
                  <div className="text-base sm:text-lg font-semibold font-mono text-white">
                    {item.formattedValue}
                  </div>
                  <div className="text-xs font-mono uppercase tracking-wider text-neutral-400">
                    {item.label}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
