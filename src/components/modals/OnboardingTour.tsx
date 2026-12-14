const steps = [
  ["Choose how you build", "Switch between Game Dev Patch and Fiction Universe. The engine adapts terminology and alerts to your workflow.", "top-left"],
  ["Catch power creep early", "Live warnings show characters and factions that have moved beyond your universe constraints.", "center"],
  ["See every connection", "Explore the Relational Graph and balance character stats in the Power Matrix.", "center"],
  ["Validate every rule", "Run Logic Simulator checks, auto-fix conflicts, or jump directly to the source.", "right"],
] as const;

export default function OnboardingTour({
  step,
  setStep,
  close,
}: {
  step: number;
  setStep: (step: number) => void;
  close: () => void;
}) {
  const current = steps[step];
  if (!current) return null;

  return (
    <div className="tour-layer">
      <div className={`tour-card ${current[2]}`}>
        <div className="tour-progress">{steps.map((_, index) => <i className={index <= step ? "active" : ""} key={index} />)}</div>
        <small>STEP {step + 1} OF {steps.length}</small><h2>{current[0]}</h2><p>{current[1]}</p>
        <div className="tour-actions">
          <button className="text-link" onClick={close}>Skip tour</button><span />
          {step > 0 && <button className="secondary" onClick={() => setStep(step - 1)}>Back</button>}
          <button className="primary" onClick={() => step === steps.length - 1 ? close() : setStep(step + 1)}>{step === steps.length - 1 ? "Start Exploring" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
