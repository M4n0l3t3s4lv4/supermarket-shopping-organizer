"use client";

export default function QtyStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center rounded-xl border border-zinc-300 bg-white">
      <button
        onClick={() => onChange(Math.max(1, value - 1))}
        className="h-9 w-9 text-lg font-bold text-zinc-600 disabled:opacity-30"
        disabled={value <= 1}
        aria-label="Menos"
      >
        −
      </button>
      <span className="w-7 text-center font-semibold tabular-nums">{value}</span>
      <button
        onClick={() => onChange(Math.min(99, value + 1))}
        className="h-9 w-9 text-lg font-bold text-zinc-600"
        aria-label="Más"
      >
        +
      </button>
    </div>
  );
}
