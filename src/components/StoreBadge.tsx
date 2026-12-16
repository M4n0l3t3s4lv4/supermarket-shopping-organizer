import type { StoreId } from "@/lib/types";
import { storeName } from "@/lib/types";

const COLORS: Record<StoreId, string> = {
  monarca: "bg-monarca",
  carrefour: "bg-carrefour",
  coope: "bg-coope",
  golopolis: "bg-golopolis",
};

export function storeColor(store: StoreId) {
  return COLORS[store];
}

export default function StoreBadge({ store, small }: { store: StoreId; small?: boolean }) {
  return (
    <span
      className={`${COLORS[store]} inline-flex shrink-0 items-center rounded-full font-semibold text-white ${
        small ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      {storeName(store)}
    </span>
  );
}
