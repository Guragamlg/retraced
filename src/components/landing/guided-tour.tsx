"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const STEPS = [
  { id: "hero-tour", label: "01 / Optical proof", title: "Drag the optical beam.", body: "The raw image, CLAHE result, contrast gain and ridge descriptor all run in this browser." },
  { id: "exclusion-tour", label: "02 / Human impact", title: "Change the stress condition.", body: "Controlled sample damage shows what changes in the descriptor. It is not a cohort or demographic test." },
  { id: "pipeline-tour", label: "03 / Edge pipeline", title: "Follow each local stage.", body: "Capture, image recovery, browser inference and encrypted storage are separate steps with a clear trust boundary." },
  { id: "local-cpu-benchmark", label: "04 / Device check", title: "Measure this device.", body: "Run real local CLAHE, ridge, and AES-GCM timings. ONNX timing appears only when a model is already available." },
] as const;

export function GuidedTour({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [step, setStep] = React.useState(0);
  const activeTarget = React.useRef<HTMLElement | null>(null);
  const current = STEPS[step];

  const clearTarget = React.useCallback(() => {
    activeTarget.current?.classList.remove("tour-target");
    activeTarget.current = null;
  }, []);

  React.useEffect(() => {
    if (!open) {
      clearTarget();
      return;
    }
    clearTarget();
    const target = document.getElementById(current.id);
    if (target) {
      activeTarget.current = target;
      target.classList.add("tour-target");
      target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    }
    return clearTarget;
  }, [open, current.id, clearTarget]);

  const finish = () => {
    clearTarget();
    onOpenChange(false);
  };

  return <Dialog.Root open={open} onOpenChange={(next) => { if (!next) clearTarget(); onOpenChange(next); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="pointer-events-none fixed inset-0 z-[70] bg-canvas/28" />
      <Dialog.Content className="optical-aperture fixed bottom-5 left-1/2 z-[72] w-[min(92vw,29rem)] -translate-x-1/2 rounded-2xl border border-line-strong bg-surface p-4 shadow-[0_24px_80px_rgba(0,0,0,0.38)] focus:outline-none sm:bottom-8 sm:p-5" aria-describedby="tour-body">
        <div className="flex items-start justify-between gap-3">
          <div><Dialog.Description className="font-mono text-[8px] uppercase tracking-[0.14em] text-scan">{current.label} · 60 second tour</Dialog.Description><Dialog.Title className="mt-1 font-display text-[18px] font-medium text-ink">{current.title}</Dialog.Title></div>
          <Dialog.Close asChild><button type="button" onClick={clearTarget} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line text-ink-faint hover:text-ink" aria-label="Close tour"><X className="h-4 w-4" /></button></Dialog.Close>
        </div>
        <p id="tour-body" className="mt-2 text-[12px] leading-relaxed text-ink-muted">{current.body}</p>
        <div className="mt-4 flex items-center justify-between gap-3"><div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>{STEPS.map((item, index) => <span key={item.id} className={`h-1.5 w-7 rounded-full ${index === step ? "bg-scan" : "bg-line-strong"}`} />)}</div><div className="flex gap-2"><Button type="button" variant="outline" size="sm" onClick={finish}>End tour</Button><Button type="button" variant="scan" size="sm" onClick={() => { if (step + 1 >= STEPS.length) finish(); else setStep((value) => value + 1); }}>{step + 1 >= STEPS.length ? "Finish" : "Next"}<ArrowRight className="h-3.5 w-3.5" /></Button></div></div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
