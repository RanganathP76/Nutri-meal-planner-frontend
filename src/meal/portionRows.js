// What is on a plate, as separate lines: "2 pcs  Chapati", "250 g  Palya". Used for the meal itself and for each add-on,
// so an add-on's portion is shown just like the main meal's. A food with no plate items falls back to its serving size.
const UNIT = { piece: 'pcs', pieces: 'pcs', gram: 'g', grams: 'g', katori: 'katori', cup: 'cup' };
const nice = (x, unit) => {
  if (/^(g|ml)$/i.test(unit)) return x >= 100 ? Math.round(x / 10) * 10 : Math.max(5, Math.round(x / 5) * 5);
  return Math.max(0.5, Math.round(x * 2) / 2);
};

export function portionRows(it) {
  if (!it) return [];
  const c = (it.components || []).filter((x) => x.name && x.quantity != null);
  if (c.length) return c.map((x) => ({ q: `${x.quantityText ?? x.quantity} ${UNIT[x.unit] || x.unit || ''}`.trim(), name: x.name }));
  if (it.portionText) return [{ q: '', name: it.portionText }];
  const s = it.servingSize;
  if (s && Number(s.amount) > 0) {
    const f = Number(it.portionFactor) > 0 ? Number(it.portionFactor) : 1;
    const q = nice(Number(s.amount) * f, s.unit);
    return [{ q: `${q} ${UNIT[s.unit] || s.unit || ''}`.trim(), name: it.mealName }];
  }
  return [];
}

// One group per food on the plate: the main meal first, then each add-on.
export const plateGroups = (plate) => plate.map((it, i) => ({ id: it.mealId, name: it.mealName, addon: i > 0, rows: portionRows(it) })).filter((g) => g.rows.length);
