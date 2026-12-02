import { useEffect, useRef, useState, type FormEvent } from "react";
import { gsap, useGSAP } from "../lib/gsap";
import type { VisitorRole } from "../types/calendar";

export interface GatekeeperModalProps {
  isOpen: boolean;
  onAuthenticate: (
    role: VisitorRole,
    pin: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onClose?: () => void;
  onLogout?: () => void;
  canDismiss?: boolean;
}

export function GatekeeperModal({
  isOpen,
  onAuthenticate,
  onClose,
  onLogout,
  canDismiss = false,
}: GatekeeperModalProps) {
  const [selectedRole, setSelectedRole] = useState<VisitorRole>("shahee");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const pinFieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setPin("");
    setShowPin(false);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !canDismiss || !onClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, canDismiss, onClose]);

  useGSAP(
    () => {
      if (!isOpen || !cardRef.current) return;
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (prefersReducedMotion) {
        gsap.set(cardRef.current, { opacity: 1, y: 0, scale: 1 });
        return;
      }

      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 16, scale: 0.985 },
        { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "power2.out" }
      );
    },
    { scope: containerRef, dependencies: [isOpen] }
  );

  const triggerShake = () => {
    if (!pinFieldRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.fromTo(
      pinFieldRef.current,
      { x: 0 },
      {
        keyframes: [
          { x: -8, duration: 0.055 },
          { x: 8, duration: 0.055 },
          { x: -6, duration: 0.05 },
          { x: 5, duration: 0.05 },
          { x: -2, duration: 0.04 },
          { x: 0, duration: 0.04 },
        ],
        ease: "power1.inOut",
      }
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmed = pin.trim();
    if (!trimmed) {
      setError("Please enter your secret PIN to unseal the calendar.");
      triggerShake();
      inputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await onAuthenticate(selectedRole, trimmed);
      if (!result.ok) {
        setError(
          result.error || "That PIN did not match this keepsake seal."
        );
        triggerShake();
        inputRef.current?.select();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify right now. Please try again."
      );
      triggerShake();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gatekeeper-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-espresso-plum/45 backdrop-blur-[3px] overflow-y-auto"
      onClick={(event) => {
        if (canDismiss && onClose && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={cardRef}
        className="letterpress-card paper-grain stationery-inner-rule relative w-full max-w-lg rounded-sm p-6 sm:p-9 shadow-[var(--shadow-keepsake-modal)] my-auto"
      >
        {canDismiss && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close visitor switcher"
            className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-sm text-muted-meta hover:text-espresso-plum hover:bg-debossed-well/70 transition-colors cursor-pointer"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        )}

        {/* Editorial Header */}
        <div className="text-center mb-6">
          <p className="font-sans text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-muted-meta mb-2">
            Twenty-Nine Days of December · A Keepsake for Shahee
          </p>
          <h2
            id="gatekeeper-title"
            className="font-serif text-3xl sm:text-[2.15rem] leading-tight font-medium italic text-espresso-plum"
          >
            Who Is Opening Today&rsquo;s Page?
          </h2>
          <div className="mt-3.5 flex items-center justify-center gap-3">
            <span className="h-px w-12 bg-hairline-rule" />
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              className="text-wax-seal/70"
              aria-hidden="true"
            >
              <circle
                cx="6"
                cy="6"
                r="4.25"
                stroke="currentColor"
                strokeWidth="1.25"
              />
              <circle cx="6" cy="6" r="1.5" fill="currentColor" />
            </svg>
            <span className="h-px w-12 bg-hairline-rule" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Role Selection Cards */}
          <fieldset>
            <legend className="sr-only">Select visitor identity</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Shahee Card */}
              <button
                type="button"
                onClick={() => {
                  setSelectedRole("shahee");
                  setError(null);
                  inputRef.current?.focus();
                }}
                aria-pressed={selectedRole === "shahee"}
                className={`group text-left rounded-sm p-4 transition-all cursor-pointer border ${
                  selectedRole === "shahee"
                    ? "bg-soft-blush/85 border-shahee-rose shadow-[0_2px_10px_-2px_rgba(185,107,115,0.22)]"
                    : "letterpress-card hover:border-shahee-rose/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span
                    className={`inline-flex items-center justify-center w-8 h-8 rounded-full border ${
                      selectedRole === "shahee"
                        ? "border-shahee-rose/50 bg-raised-card text-shahee-rose"
                        : "border-hairline-rule bg-debossed-well/60 text-shahee-rose/80"
                    }`}
                  >
                    {/* 1.25px SVG Heart / Rosebud Crest */}
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 18 18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M9 14.8S3.2 11.2 3.2 6.8a3.2 3.2 0 0 1 5.8-1.85A3.2 3.2 0 0 1 14.8 6.8c0 4.4-5.8 8-5.8 8Z" />
                      <path d="M9 5.5c.65.8.65 1.85 0 2.65" />
                    </svg>
                  </span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center mt-0.5 ${
                      selectedRole === "shahee"
                        ? "border-shahee-rose bg-shahee-rose"
                        : "border-hairline-rule"
                    }`}
                  >
                    {selectedRole === "shahee" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-raised-card" />
                    )}
                  </span>
                </div>
                <div className="font-serif text-xl font-medium text-espresso-plum">
                  Shahee
                </div>
                <p className="font-sans text-xs text-muted-meta mt-0.5 leading-relaxed">
                  Unseal today&rsquo;s letter &amp; leave your rose mark
                </p>
              </button>

              {/* Shaurya · Your Snowman Card */}
              <button
                type="button"
                onClick={() => {
                  setSelectedRole("shaurya");
                  setError(null);
                  inputRef.current?.focus();
                }}
                aria-pressed={selectedRole === "shaurya"}
                className={`group text-left rounded-sm p-4 transition-all cursor-pointer border ${
                  selectedRole === "shaurya"
                    ? "bg-snowman-slate/[0.08] border-snowman-slate shadow-[0_2px_10px_-2px_rgba(91,107,124,0.2)]"
                    : "letterpress-card hover:border-snowman-slate/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span
                    className={`inline-flex items-center justify-center w-8 h-8 rounded-full border ${
                      selectedRole === "shaurya"
                        ? "border-snowman-slate/50 bg-raised-card text-snowman-slate"
                        : "border-hairline-rule bg-debossed-well/60 text-snowman-slate/85"
                    }`}
                  >
                    {/* 1.25px SVG Snowman Crest */}
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 18 18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="9" cy="5.6" r="2.2" />
                      <circle cx="9" cy="11.8" r="3.4" />
                      <path d="M6.4 3.5h5.2M7.3 3.5V2.2h3.4v1.3" />
                      <path d="M6.8 8.2h4.4" />
                    </svg>
                  </span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center mt-0.5 ${
                      selectedRole === "shaurya"
                        ? "border-snowman-slate bg-snowman-slate"
                        : "border-hairline-rule"
                    }`}
                  >
                    {selectedRole === "shaurya" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-raised-card" />
                    )}
                  </span>
                </div>
                <div className="font-serif text-xl font-medium text-espresso-plum">
                  Shaurya
                </div>
                <p className="font-sans text-xs text-muted-meta mt-0.5 leading-relaxed">
                  Your Snowman · Letters, desk &amp; frost mark
                </p>
              </button>
            </div>
          </fieldset>

          {/* Secret PIN Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="keepsake-pin"
                className="font-sans text-[11px] uppercase tracking-[0.16em] text-muted-meta font-medium"
              >
                Secret PIN or Passphrase
              </label>
              <span className="font-sans text-[11px] text-muted-meta/80">
                {selectedRole === "shahee" ? "Shahee's key" : "Snowman's key"}
              </span>
            </div>

            <div ref={pinFieldRef} className="relative">
              <input
                ref={inputRef}
                id="keepsake-pin"
                type={showPin ? "text" : "password"}
                value={pin}
                onChange={(event) => {
                  setPin(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter secret PIN…"
                autoComplete="off"
                className={`w-full rounded-sm px-3.5 py-2.5 pr-11 font-sans text-sm text-espresso-plum placeholder:text-muted-meta/60 bg-debossed-well/65 border transition-colors focus:outline-none ${
                  error
                    ? "border-wax-seal bg-soft-blush/50"
                    : "border-hairline-rule focus:border-wax-seal/70 focus:bg-raised-card"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? "Hide PIN" : "Show PIN"}
                aria-pressed={showPin}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-muted-meta hover:text-espresso-plum transition-colors cursor-pointer"
              >
                {showPin ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M2.5 2.5l13 13" />
                    <path d="M7.3 7.3a2.4 2.4 0 0 0 3.4 3.4" />
                    <path d="M4.6 4.7C2.9 5.9 1.8 7.7 1.5 9c1 2.9 3.9 5 7.5 5 1.4 0 2.7-.35 3.8-.95" />
                    <path d="M7.2 4.2A7.8 7.8 0 0 1 9 4c3.6 0 6.5 2.1 7.5 5-.35 1-1 1.95-1.85 2.7" />
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1.5 9c1-2.9 3.9-5 7.5-5s6.5 2.1 7.5 5c-1 2.9-3.9 5-7.5 5S2.5 11.9 1.5 9Z" />
                    <circle cx="9" cy="9" r="2.3" />
                  </svg>
                )}
              </button>
            </div>

            {error ? (
              <p
                role="alert"
                className="mt-2 font-sans text-xs text-wax-seal flex items-center gap-1.5"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  aria-hidden="true"
                >
                  <circle cx="7" cy="7" r="5.5" />
                  <path d="M7 4.4v3.1M7 9.6h.01" strokeLinecap="round" />
                </svg>
                <span>{error}</span>
              </p>
            ) : (
              <p className="mt-2 font-sans text-[11px] text-muted-meta/85 leading-relaxed">
                Private keepsake gate · Choose Shahee or Shaurya above and enter your secret PIN to unseal.
              </p>
            )}
          </div>

          {/* Warm Burgundy Wax-Seal CTA */}
          <div className="pt-1 flex flex-col gap-2.5">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-5 rounded-sm bg-wax-seal text-canvas-cotton font-sans text-xs uppercase tracking-[0.18em] font-medium shadow-[var(--shadow-wax-seal)] hover:bg-[#6A2833] active:scale-[0.985] disabled:opacity-65 transition-all cursor-pointer flex items-center justify-center gap-2.5"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 18 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                aria-hidden="true"
              >
                <path d="M9 1.8c1 0 1.4.8 2.3.8.9 0 1.5-.6 2.3-.1.8.5.6 1.4 1.2 2.1.6.7 1.5.7 1.7 1.6.2.9-.5 1.5-.5 2.4 0 .9.7 1.5.5 2.4-.2.9-1.1.9-1.7 1.6-.6.7-.4 1.6-1.2 2.1-.8.5-1.4-.1-2.3-.1-.9 0-1.3.8-2.3.8s-1.4-.8-2.3-.8c-.9 0-1.5.6-2.3.1-.8-.5-.6-1.4-1.2-2.1-.6-.7-1.5-.7-1.7-1.6-.2-.9.5-1.5.5-2.4 0-.9-.7-1.5-.5-2.4.2-.9 1.1-.9 1.7-1.6.6-.7.4-1.6 1.2-2.1.8-.5 1.4.1 2.3.1.9 0 1.3-.8 2.3-.8Z" />
                <circle cx="9" cy="9" r="3.4" />
              </svg>
              <span>
                {isSubmitting
                  ? "Unsealing Keepsake…"
                  : `Unseal as ${selectedRole === "shahee" ? "Shahee" : "Snowman"}`}
              </span>
            </button>

            {canDismiss && onClose && (
              <div className="flex items-center justify-between gap-3 pt-0.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="py-1.5 font-sans text-xs text-muted-meta hover:text-espresso-plum transition-colors cursor-pointer"
                >
                  Cancel and return to calendar
                </button>
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="py-1.5 font-sans text-xs text-wax-seal/85 hover:text-wax-seal transition-colors cursor-pointer"
                  >
                    Lock &amp; sign out
                  </button>
                )}
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
