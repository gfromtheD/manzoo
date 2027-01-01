"use client";

/** Capas que acompañan al reproductor: aviso de apoyo al creador y el cargador de Manzoo. */
import { motion, AnimatePresence } from "motion/react";
import { Xmark as X } from "@/components/ui/icons";
import styles from "./player-screen.module.css";

export function DonationBanner({ visible, onClose, onOpenPanel }: {
  visible: boolean;
  onClose: () => void;
  onOpenPanel: () => void;
}) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="donation-banner"
          initial={{ clipPath: "inset(0 100% 0 0 round 20px)" }}
          animate={{ clipPath: "inset(0 0% 0 0 round 20px)" }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className={`${styles.supportBanner} absolute left-5 top-[4.75rem] z-20 flex max-w-[min(85vw,26.25rem)] items-start gap-2.5 rounded-[1.25rem] border border-white/10 px-4 py-2.5`}
          style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(12px)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="min-w-0 text-[0.8125rem] leading-relaxed text-white/90">
            <p>¿Te ha gustado? Puedes apoyar al creador para que siga haciendo más.</p>
            <button
              type="button"
              onClick={onOpenPanel}
              className="inline-flex min-h-11 items-center font-semibold text-[#22B16B] underline underline-offset-2 transition-opacity hover:opacity-80"
            >
              Apoyar al creador
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`${styles.dismissButton} ml-1 flex h-11 w-11 shrink-0 items-center justify-center text-white/40 transition-colors hover:text-white`}
            aria-label="Cerrar"
          >
            <X size={13} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function GmaBufferingSpinner() {
  const PATH = "m 164,100 c 0,-35.346224 -28.65378,-64 -64,-64 -35.346224,0 -64,28.653776 -64,64 0,35.34622 28.653776,64 64,64 35.34622,0 64,-26.21502 64,-64 0,-37.784981 -26.92058,-64 -64,-64 -37.079421,0 -65.267479,26.922736 -64,64 1.267479,37.07726 26.703171,65.05317 64,64 37.29683,-1.05317 64,-64 64,-64";
  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
      style={{ zIndex: 15 }}
      aria-hidden="true"
    >
      <style>{`
        @keyframes GmaSnurra {
          0%   { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: -403px; }
        }
        @keyframes GmaMiniSpin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        .gma-spin-halvan {
          animation: GmaSnurra 10s infinite linear;
          stroke-dasharray: 180 800;
          fill: none;
          stroke: url(#gmaSpinGradient);
          stroke-width: 23;
          stroke-linecap: round;
        }
        .gma-spin-strecken {
          animation: GmaSnurra 3s infinite linear;
          stroke-dasharray: 26 54;
          fill: none;
          stroke: url(#gmaSpinGradient);
          stroke-width: 23;
          stroke-linecap: round;
        }
      `}</style>
      <div style={{ position: "relative", width: 120, height: 120 }}>
        {/* Filter definition */}
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <defs>
            <filter id="gmaSpinFilter">
              <feGaussianBlur in="SourceGraphic" stdDeviation={3} result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 10 -5" result="inreGegga" />
              <feComposite in="SourceGraphic" in2="inreGegga" operator="atop" />
            </filter>
          </defs>
        </svg>

        {/* Main spinner */}
        <svg
          width={120} height={120} viewBox="0 0 200 200"
          style={{ filter: "url(#gmaSpinFilter)", display: "block" }}
        >
          <defs>
            <linearGradient id="gmaSpinGradient" x1={20} y1={20} x2={180} y2={180} gradientUnits="userSpaceOnUse">
              <stop offset={0}    stopColor="#031A0D" />
              <stop offset={0.25} stopColor="#22B16B" />
              <stop offset={0.5}  stopColor="#6EF0AE" />
              <stop offset={0.75} stopColor="#14C876" />
              <stop offset={1}    stopColor="#0A5C35" />
            </linearGradient>
          </defs>
          <path className="gma-spin-halvan" d={PATH} />
          <circle className="gma-spin-strecken" cx={100} cy={100} r={64} />
        </svg>

        {/* Shadow */}
        <svg
          width={120} height={120} viewBox="0 0 200 200"
          style={{ filter: "blur(3px)", opacity: 0.15, position: "absolute", top: 0, left: 0, transform: "translate(2px, 2px)" }}
        >
          <path className="gma-spin-halvan" d={PATH} />
          <circle className="gma-spin-strecken" cx={100} cy={100} r={64} />
        </svg>
      </div>
    </div>
  );
}
