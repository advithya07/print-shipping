export function PhilosophySection() {
  return (
    <section id="philosophy" className="mx-auto max-w-[1380px] px-5 pb-20 sm:px-8 lg:px-12 lg:pb-28">
      <div className="mx-auto h-20 w-px bg-[rgba(30,30,30,0.14)]" aria-hidden="true" />

      <div className="mx-auto mt-10 max-w-[920px] text-center">
        <h2 className="font-display text-[clamp(2rem,4.6vw,3.85rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[#111111] text-balance">
          Every layer is a deliberate{' '}
          <span className="font-editorial font-medium tracking-[0em] text-[#111111]">choice</span>,
          printed on demand with zero warehouse waste.
        </h2>
      </div>

      <div className="mt-16 grid grid-cols-1 gap-8 border-t border-[rgba(30,30,30,0.12)] pt-10 md:grid-cols-3 md:gap-8">
        <div>
          <h3 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
            Visible Precision
          </h3>
          <p className="mt-2.5 max-w-[34ch] text-[15px] leading-[1.6] text-[#4e4e4e]">
            We never disguise the process under glossy paint. Fine 0.16mm to 0.20mm horizontal contours give every lamp and vessel quiet tactile grain.
          </p>
        </div>

        <div>
          <h3 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
            Printed Locally
          </h3>
          <p className="mt-2.5 max-w-[34ch] text-[15px] leading-[1.6] text-[#4e4e4e]">
            Objects are sliced, calibrated, and packed straight from our studio in India, double-boxed to arrive sharp and undamaged via tracked courier.
          </p>
        </div>

        <div>
          <h3 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
            Built to Repair
          </h3>
          <p className="mt-2.5 max-w-[34ch] text-[15px] leading-[1.6] text-[#4e4e4e]">
            Need a replacement base, clip, or custom wall thickness years later? Because every edition lives as a digital file, we print single parts on request.
          </p>
        </div>
      </div>
    </section>
  );
}
