// Prueba rápida del buscador desde la terminal:
//   npx tsx scripts/probar-busqueda.ts "leche la serenisima"
import { searchAll } from "../src/lib/stores/index";

const q = process.argv[2] ?? "leche";
searchAll(q).then((r) => {
  console.log("Errores:", r.errors);
  for (const g of r.groups.slice(0, Number(process.argv[3] ?? 15))) {
    console.log(`\n# ${g.name} | ${g.brand ?? ""} | ${g.size ?? ""}`);
    for (const o of g.offers) {
      const unit = o.unitPrice ? `$${Math.round(o.unitPrice.value)}/${o.unitPrice.unit}` : "";
      const promo = o.promo ? `PROMO ${o.promo.text} → $${o.promo.unitPrice} c/u` : "";
      const before = o.regularPrice ? ` (antes $${o.regularPrice})` : "";
      console.log(`   ${o.store.padEnd(10)} $${o.price}${before} ${unit} ${promo} ${o.ean ?? ""} — ${o.name}`);
    }
  }
  const multi = r.groups.filter((g) => g.offers.length > 1).length;
  console.log(`\nProductos: ${r.groups.length} (en más de un súper: ${multi})`);
});
