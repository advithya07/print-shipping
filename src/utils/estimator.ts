export const MATERIALS = [
  { id: 'PLA Matte', ratePerG: 0.92, note: 'Crisp matte finish for desks and indoor lighting.' },
  { id: 'PLA+ Tough', ratePerG: 1.05, note: 'Higher impact strength for stands and brackets.' },
  { id: 'PETG Heat-Safe', ratePerG: 1.18, note: 'Moisture and heat safe for planters and incense.' },
] as const;

export const QUALITIES = [
  { id: 'Draft (0.28mm)', mult: 1.18, speedGph: 36 },
  { id: 'Standard (0.20mm)', mult: 1.23, speedGph: 26 },
  { id: 'Fine (0.12mm)', mult: 0.9, speedGph: 16 },
  { id: 'Ultra Fine (0.08mm)', mult: 0.72, speedGph: 11 },
] as const;

export const FINISHES = [
  { id: 'Raw Matte', addon: 0 },
  { id: 'Sanded Smooth', addon: 180 },
] as const;

export function estimatePrint(input: {
  material: string;
  quality: string;
  finish: string;
  weightGrams: number;
  quantity: number;
}) {
  const mat = MATERIALS.find((m) => m.id === input.material) ?? MATERIALS[0];
  const qual = QUALITIES.find((q) => q.id === input.quality) ?? QUALITIES[1];
  const fin = FINISHES.find((f) => f.id === input.finish) ?? FINISHES[0];

  const hoursPerUnit = Math.max(0.6, input.weightGrams / qual.speedGph);
  // Matches Print Shipping real economics: filament + Rs 12.6/hr power/spares/wear + Rs 24 box
  const unitCost = input.weightGrams * mat.ratePerG + hoursPerUnit * 12.6 + 24 + fin.addon;
  const rawUnitPrice = Math.max(299, unitCost * 2.15 * qual.mult);
  const bulkFactor = input.quantity >= 10 ? 0.85 : input.quantity >= 5 ? 0.92 : 1;
  const unitPriceInr = Math.round(rawUnitPrice * bulkFactor);
  return {
    unitPriceInr,
    totalInr: unitPriceInr * input.quantity,
    totalHours: Number((hoursPerUnit * input.quantity).toFixed(1)),
    bulkLabel: input.quantity >= 10 ? '15% studio batch rate' : input.quantity >= 5 ? '8% small batch rate' : null,
  };
}
