import type { GuideStep } from "@/lib/institution-guide";

export function InstitutionGuide({ steps }: { steps: GuideStep[] }) {
  return (
    <ol>
      {steps.map((step, i) => (
        <li
          key={step.title}
          className="flex gap-5 border-t border-border-strong py-6"
        >
          <span
            aria-hidden="true"
            className="min-w-7 text-2xl leading-tight text-accent"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {i + 1}
          </span>
          <div className="max-w-2xl">
            <h3
              className="text-xl leading-tight tracking-tight"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {step.title}
            </h3>
            <p
              className="mt-2 text-left text-base leading-relaxed text-muted-foreground"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {step.body}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
