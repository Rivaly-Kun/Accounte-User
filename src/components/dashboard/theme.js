// ============================================
// Matcha Green Theme - Modern & Sleek
// ============================================
// Primary: #11302b (deep forest green)
// Secondary: #56806d (sage green)
// Accent: #b0c4b2 (light mint/matcha)
// Plus white, cream, and warm neutrals

export const overlayBackdrop =
  "fixed inset-0 z-50 flex items-center justify-center bg-[#11302b]/85 backdrop-blur-xl px-4";

export const modalShell =
  "w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-[32px] bg-white text-[#11302b] shadow-2xl shadow-[#11302b]/25 ring-1 ring-[#b0c4b2]/40";

export const sectionTitle =
  "text-xs font-semibold uppercase tracking-[0.3em] text-[#56806d]";

export const mutedCard =
  "rounded-2xl border border-[#b0c4b2]/40 bg-gradient-to-br from-white to-[#b0c4b2]/10 p-4 shadow-sm";

export const tintedEmerald =
  "rounded-2xl border border-[#56806d]/30 bg-gradient-to-br from-[#b0c4b2]/25 to-[#56806d]/10 text-[#11302b]";

export const tintedSky =
  "rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50 to-cyan-50/60 text-sky-900";

export const tintedRose =
  "rounded-2xl border border-amber-200/70 bg-gradient-to-br from-amber-50 to-orange-50/50 text-amber-900";

export const subtleBadge =
  "inline-flex items-center gap-1 rounded-full border border-[#b0c4b2]/50 bg-[#b0c4b2]/20 px-3 py-1 text-xs font-semibold text-[#11302b]";

export const accentButton =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#56806d] to-[#11302b] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#11302b]/30 transition-all duration-200 hover:shadow-xl hover:shadow-[#11302b]/40 hover:scale-[1.02] active:scale-[0.98]";

export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#b0c4b2] to-[#56806d]/70 px-5 py-3.5 text-sm font-semibold text-[#11302b] shadow-md transition-all duration-200 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]";

export const ghostButton =
  "inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#b0c4b2]/60 bg-white px-5 py-3.5 text-sm font-semibold text-[#11302b] transition-all duration-200 hover:bg-[#b0c4b2]/15 hover:border-[#56806d]/50";

export const destructiveButton =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-red-600 px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-rose-500/30 transition-all duration-200 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]";

export const mediaFrame =
  "aspect-[3/4] overflow-hidden rounded-[28px] bg-gradient-to-br from-[#b0c4b2]/20 via-white to-[#56806d]/10 shadow-lg shadow-[#11302b]/10 ring-1 ring-[#b0c4b2]/30";

export const toastShell =
  "rounded-2xl bg-[#11302b] text-white shadow-2xl shadow-[#11302b]/60 ring-1 ring-[#56806d]/30";

export const sectionGrid = "grid gap-3";

export const inputStyle =
  "w-full rounded-xl border-2 border-[#b0c4b2]/50 bg-white px-4 py-3 text-[#11302b] placeholder-[#56806d]/50 transition duration-200 focus:border-[#56806d] focus:outline-none focus:ring-4 focus:ring-[#56806d]/15";

export const cardHover =
  "transition-all duration-300 hover:shadow-xl hover:shadow-[#11302b]/10 hover:-translate-y-1";

export const statusVariants = {
  pending: "bg-amber-50 text-amber-700 border border-amber-200",
  approved: "bg-[#b0c4b2]/30 text-[#11302b] border border-[#56806d]/30",
  rejected: "bg-rose-50 text-rose-700 border border-rose-200",
  completed: "bg-sky-50 text-sky-700 border border-sky-200",
};
