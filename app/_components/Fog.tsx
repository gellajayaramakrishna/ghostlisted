/** Three slow, translucent fog layers for the home hero. Decorative only. Pure CSS (see globals.css). */
export function Fog() {
  return (
    <div aria-hidden="true" className="hero-fog pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="hero-fog-layer hero-fog-1" />
      <div className="hero-fog-layer hero-fog-2" />
      <div className="hero-fog-layer hero-fog-3" />
    </div>
  );
}
