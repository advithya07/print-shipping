import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { api } from '../api';
import type { User } from '../types';
import { estimatePrint, FINISHES, MATERIALS, QUALITIES } from '../utils/estimator';
import { formatInr } from '../utils/format';

interface CustomEstimatorSectionProps {
  user: User | null;
  preset: { material: string; weightGrams: number; quantity: number; notes: string } | null;
  onQuoteCreated: (quoteCode: string) => void;
}

export function CustomEstimatorSection({ user, preset, onQuoteCreated }: CustomEstimatorSectionProps) {
  const [material, setMaterial] = useState<string>('PLA Matte');
  const [quality, setQuality] = useState<string>('Standard (0.20mm)');
  const [finish, setFinish] = useState<string>('Raw Matte');
  const [weightGrams, setWeightGrams] = useState<number>(110);
  const [quantity, setQuantity] = useState<number>(1);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [modelUrl, setModelUrl] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name);
      setEmail((prev) => prev || user.email);
      setPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (preset) {
      setMaterial(preset.material);
      setWeightGrams(preset.weightGrams);
      setQuantity(preset.quantity);
      setNotes(preset.notes);
      setSubmittedCode(null);
    }
  }, [preset]);

  const estimate = useMemo(
    () => estimatePrint({ material, quality, finish, weightGrams, quantity }),
    [material, quality, finish, weightGrams, quantity]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.submitQuote({
        name,
        email,
        phone,
        material,
        quality,
        finish,
        weightGrams,
        quantity,
        modelUrl,
        notes,
      });
      setSubmittedCode(res.quote.quoteCode);
      onQuoteCreated(res.quote.quoteCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="custom-estimator"
      className="mx-auto max-w-[1380px] border-t border-[rgba(30,30,30,0.12)] px-5 py-24 sm:px-8 lg:px-12 lg:py-28"
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <h2 className="font-display text-[clamp(2rem,4vw,3.2rem)] font-bold leading-[0.98] tracking-[-0.03em] text-[#111111]">
            Instant Print Estimate
          </h2>
          <p className="mt-4 max-w-[44ch] text-[15px] leading-[1.6] text-[#4e4e4e]">
            Tune filament, layer height, and mass to preview realistic pricing grounded in our actual spool, machine time, and packaging rates. Submit the brief directly to our studio queue for final slicing.
          </p>

          <div className="mt-10 rounded-[14px] border border-[rgba(30,30,30,0.14)] bg-white p-7">
            <div className="flex items-baseline justify-between gap-4 border-b border-[rgba(30,30,30,0.1)] pb-5">
              <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-[#525252]">
                Estimated Total
              </span>
              <span className="font-display tabular-nums text-[40px] font-bold leading-none tracking-[-0.03em] text-[#111111]">
                {formatInr(estimate.totalInr)}
              </span>
            </div>

            <dl className="mt-5 space-y-3 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-[#525252]">Unit price</dt>
                <dd className="tabular-nums font-medium text-[#111111]">{formatInr(estimate.unitPriceInr)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#525252]">Estimated print time</dt>
                <dd className="tabular-nums font-medium text-[#111111]">{estimate.totalHours} hrs</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#525252]">Material mass</dt>
                <dd className="tabular-nums font-medium text-[#111111]">{weightGrams * quantity} g</dd>
              </div>
              {estimate.bulkLabel && (
                <div className="flex justify-between border-t border-[rgba(30,30,30,0.08)] pt-3">
                  <dt className="text-[#111111]">Batch pricing</dt>
                  <dd className="font-medium text-[#111111]">{estimate.bulkLabel}</dd>
                </div>
              )}
            </dl>
            <p className="mt-5 text-[12px] text-[#666666]">
              Shipping across India calculated at confirmation. Exact final quote confirmed after reviewing your STL or STEP geometry.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-7 lg:col-span-7">
          <div>
            <label className="block text-[13px] font-medium uppercase tracking-[0.06em] text-[#111111]">
              Filament Material
            </label>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {MATERIALS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMaterial(m.id)}
                  className={`cursor-pointer rounded-[12px] border p-4 text-left transition-colors ${
                    material === m.id
                      ? 'border-[#111111] bg-[#111111] text-[#f2f2f2]'
                      : 'border-[rgba(30,30,30,0.16)] bg-transparent text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  <span className="block font-display text-[16px] font-bold">{m.id}</span>
                  <span
                    className={`mt-1 block text-[12px] leading-[1.4] ${
                      material === m.id ? 'text-[#d4d4d4]' : 'text-[#5a5a5a]'
                    }`}
                  >
                    {m.note}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-[13px] font-medium uppercase tracking-[0.06em] text-[#111111]">
                Layer Resolution
              </label>
              <div className="mt-2.5 flex flex-col gap-2">
                {QUALITIES.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setQuality(q.id)}
                    className={`cursor-pointer rounded-full border px-4 py-2 text-left text-[13px] font-medium transition-colors ${
                      quality === q.id
                        ? 'border-[#111111] bg-[#111111] text-[#f2f2f2]'
                        : 'border-[rgba(30,30,30,0.16)] text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    {q.id}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium uppercase tracking-[0.06em] text-[#111111]">
                Surface Finish
              </label>
              <div className="mt-2.5 flex flex-col gap-2">
                {FINISHES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFinish(f.id)}
                    className={`flex cursor-pointer items-center justify-between rounded-full border px-4 py-2 text-[13px] font-medium transition-colors ${
                      finish === f.id
                        ? 'border-[#111111] bg-[#111111] text-[#f2f2f2]'
                        : 'border-[rgba(30,30,30,0.16)] text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    <span>{f.id}</span>
                    <span className="tabular-nums text-[12px] opacity-80">
                      {f.addon === 0 ? 'Included' : `+${formatInr(f.addon)}/unit`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <div className="flex justify-between text-[13px] font-medium">
                <label htmlFor="est-weight" className="uppercase tracking-[0.06em] text-[#111111]">
                  Estimated Weight
                </label>
                <span className="tabular-nums text-[#111111]">{weightGrams} g / unit</span>
              </div>
              <input
                id="est-weight"
                type="range"
                min={20}
                max={450}
                step={5}
                value={weightGrams}
                onChange={(e) => setWeightGrams(Number(e.target.value))}
                className="swiss-range mt-4"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13px] font-medium">
                <label htmlFor="est-qty" className="uppercase tracking-[0.06em] text-[#111111]">
                  Quantity
                </label>
                <span className="tabular-nums text-[#111111]">{quantity} {quantity === 1 ? 'piece' : 'pieces'}</span>
              </div>
              <input
                id="est-qty"
                type="range"
                min={1}
                max={30}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="swiss-range mt-4"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-[rgba(30,30,30,0.12)] pt-6 sm:grid-cols-2">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              aria-label="Your name"
              className="h-11 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-transparent px-4 text-[14px] text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              aria-label="Email address"
              className="h-11 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-transparent px-4 text-[14px] text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone / WhatsApp (optional)"
              aria-label="Phone number"
              className="h-11 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-transparent px-4 text-[14px] text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
            />
            <input
              type="url"
              value={modelUrl}
              onChange={(e) => setModelUrl(e.target.value)}
              placeholder="STL / Drive / Printables link (optional)"
              aria-label="Model file link"
              className="h-11 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-transparent px-4 text-[14px] text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
            />
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Dimensions, preferred filament color, or deadline notes..."
              aria-label="Project notes"
              className="rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-transparent p-4 text-[14px] text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none sm:col-span-2"
            />
          </div>

          {error && <p className="text-[14px] font-medium text-[#991b1b]">{error}</p>}

          {submittedCode ? (
            <div className="flex items-center gap-3 rounded-[10px] border border-[#111111] bg-white px-5 py-4 text-[14px] text-[#111111]">
              <Check className="h-5 w-5 shrink-0" />
              <span>
                Quote <strong className="tabular-nums">{submittedCode}</strong> saved to the studio queue.
                {user ? ' Track it inside Account > Quotes.' : ' We will reply with a sliced confirmation.'}
              </span>
            </div>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="group inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-[#111111] px-8 py-3.5 text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85 disabled:opacity-50"
            >
              <span>{submitting ? 'Saving Request...' : 'Submit Print Quote'}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
