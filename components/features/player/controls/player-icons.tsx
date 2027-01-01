/**
 * Iconos propios del reproductor: trazo redondeado y relleno sólido en los de transporte, pensados para verse
 * nítidos sobre vídeo. Todos heredan `currentColor`.
 */
import type { SVGProps } from "react";

type IconProps = { size?: number } & Omit<SVGProps<SVGSVGElement>, "width" | "height">;

function Svg({ size = 22, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

export const IconPlay = (p: IconProps) => (
  <Svg {...p} stroke="none" fill="currentColor"><path d="M8.2 4.6c-1-.6-2.2.1-2.2 1.2v12.4c0 1.1 1.2 1.8 2.2 1.2l10.4-6.2a1.4 1.4 0 0 0 0-2.4L8.2 4.6Z" /></Svg>
);
export const IconPause = (p: IconProps) => (
  <Svg {...p} stroke="none" fill="currentColor"><rect x="6" y="4.5" width="4.2" height="15" rx="1.3" /><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.3" /></Svg>
);
export const IconBack10 = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4 3.8v3.6h3.6" /><text x="12" y="15.2" textAnchor="middle" fontSize="7.2" fontWeight="700" stroke="none" fill="currentColor" fontFamily="system-ui, sans-serif">10</text></Svg>
);
export const IconForward10 = (p: IconProps) => (
  <Svg {...p}><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M20 3.8v3.6h-3.6" /><text x="12" y="15.2" textAnchor="middle" fontSize="7.2" fontWeight="700" stroke="none" fill="currentColor" fontFamily="system-ui, sans-serif">10</text></Svg>
);
export const IconPrevious = (p: IconProps) => (
  <Svg {...p} stroke="none" fill="currentColor"><rect x="4.5" y="5" width="2.4" height="14" rx="1" /><path d="M18.4 5.6c.8-.5 1.6.1 1.6.9v11c0 .8-.8 1.4-1.6.9L9.6 13a1.2 1.2 0 0 1 0-2l8.8-5.4Z" /></Svg>
);
export const IconNext = (p: IconProps) => (
  <Svg {...p} stroke="none" fill="currentColor"><rect x="17.1" y="5" width="2.4" height="14" rx="1" /><path d="M5.6 5.6c-.8-.5-1.6.1-1.6.9v11c0 .8.8 1.4 1.6.9l8.8-5.4a1.2 1.2 0 0 0 0-2L5.6 5.6Z" /></Svg>
);
export const IconChevronDown = (p: IconProps) => (<Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>);
export const IconChevronLeft = (p: IconProps) => (<Svg {...p}><path d="m15 6-6 6 6 6" /></Svg>);
export const IconChevronRight = (p: IconProps) => (<Svg {...p}><path d="m9 6 6 6-6 6" /></Svg>);
export const IconClose = (p: IconProps) => (<Svg {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>);
export const IconMore = (p: IconProps) => (
  <Svg {...p} stroke="none" fill="currentColor"><circle cx="5.5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="18.5" cy="12" r="1.8" /></Svg>
);
export const IconSubtitles = (p: IconProps) => (
  <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M7 15h4M13 15h4M7 11.5h2M11 11.5h6" /></Svg>
);
export const IconRepeat = (p: IconProps) => (
  <Svg {...p}><path d="M17 2.5 20.5 6 17 9.5" /><path d="M3.5 11V9a3 3 0 0 1 3-3h14" /><path d="M7 21.5 3.5 18 7 14.5" /><path d="M20.5 13v2a3 3 0 0 1-3 3h-14" /></Svg>
);
export const IconRepeatOne = (p: IconProps) => (
  <Svg {...p}><path d="M17 2.5 20.5 6 17 9.5" /><path d="M3.5 11V9a3 3 0 0 1 3-3h14" /><path d="M7 21.5 3.5 18 7 14.5" /><path d="M20.5 13v2a3 3 0 0 1-3 3h-14" /><path d="M11.2 10.6 12.5 10v5" strokeWidth={1.7} /></Svg>
);
export const IconLock = (p: IconProps) => (
  <Svg {...p}><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></Svg>
);
export const IconUnlock = (p: IconProps) => (
  <Svg {...p}><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7" /></Svg>
);
export const IconAspect = (p: IconProps) => (
  <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M7 9v-.5A.5.5 0 0 1 7.5 8H10M17 15v.5a.5.5 0 0 1-.5.5H14" /></Svg>
);
export const IconPip = (p: IconProps) => (
  <Svg {...p}><rect x="2.5" y="4.5" width="19" height="15" rx="2.5" /><rect x="12" y="11.5" width="7" height="5" rx="1" fill="currentColor" stroke="none" /></Svg>
);
export const IconFullscreen = (p: IconProps) => (
  <Svg {...p}><path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" /></Svg>
);
export const IconExitFullscreen = (p: IconProps) => (
  <Svg {...p}><path d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M20 9h-3.5A1.5 1.5 0 0 1 15 7.5V4M15 20v-3.5a1.5 1.5 0 0 1 1.5-1.5H20M4 15h3.5A1.5 1.5 0 0 1 9 16.5V20" /></Svg>
);
export const IconAirplay = (p: IconProps) => (
  <Svg {...p}><path d="M6 17H4.5A1.5 1.5 0 0 1 3 15.5v-10A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v10a1.5 1.5 0 0 1-1.5 1.5H18" /><path d="m12 14 5 6H7l5-6Z" fill="currentColor" stroke="none" /></Svg>
);
export const IconCast = (p: IconProps) => (
  <Svg {...p}><path d="M3 8V6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5H14" /><path d="M3 12a7 7 0 0 1 7 7M3 15.5A3.5 3.5 0 0 1 6.5 19" /><circle cx="3.6" cy="18.4" r=".6" fill="currentColor" /></Svg>
);
export const IconVolume = (p: IconProps) => (
  <Svg {...p}><path d="M4 9.5h3l4.5-4v13L7 14.5H4z" fill="currentColor" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></Svg>
);
export const IconMute = (p: IconProps) => (
  <Svg {...p}><path d="M4 9.5h3l4.5-4v13L7 14.5H4z" fill="currentColor" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></Svg>
);
export const IconSun = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></Svg>
);
export const IconSpeed = (p: IconProps) => (
  <Svg {...p}><path d="M4.2 17a8.5 8.5 0 1 1 15.6 0" /><path d="m12 13 4-4.5" /><circle cx="12" cy="13" r="1.2" fill="currentColor" /></Svg>
);
export const IconMoon = (p: IconProps) => (<Svg {...p}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></Svg>);
export const IconFilters = (p: IconProps) => (
  <Svg {...p}><circle cx="9" cy="9" r="5.5" /><circle cx="15" cy="9" r="5.5" /><circle cx="12" cy="14.5" r="5.5" /></Svg>
);
export const IconLoopAB = (p: IconProps) => (
  <Svg {...p}><path d="M4 12a8 8 0 0 1 13.7-5.6M20 12a8 8 0 0 1-13.7 5.6" /><path d="M18 3v3.7h-3.7M6 21v-3.7h3.7" /><text x="12" y="14.6" textAnchor="middle" fontSize="6.4" fontWeight="800" stroke="none" fill="currentColor" fontFamily="system-ui, sans-serif">AB</text></Svg>
);
export const IconBookmark = (p: IconProps) => (<Svg {...p}><path d="M6.5 4h11a1 1 0 0 1 1 1v15.2l-6.5-4.4-6.5 4.4V5a1 1 0 0 1 1-1Z" /></Svg>);
export const IconQuality = (p: IconProps) => (
  <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M7 9v6M7 12h3.5M10.5 9v6M14 9h2a2.5 2.5 0 0 1 0 5h-2V9Z" /></Svg>
);
export const IconInfo = (p: IconProps) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.6v.1" /></Svg>);
export const IconKeyboard = (p: IconProps) => (
  <Svg {...p}><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7.5 14h9" /></Svg>
);
export const IconAutoplay = (p: IconProps) => (
  <Svg {...p}><path d="M4 6h10M4 11h10M4 16h6" /><path d="M15 13.5v7l5.5-3.5L15 13.5Z" fill="currentColor" /></Svg>
);
export const IconAudio = (p: IconProps) => (
  <Svg {...p}><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></Svg>
);
export const IconTrash = (p: IconProps) => (<Svg {...p}><path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5h6V7" /></Svg>);
export const IconPlus = (p: IconProps) => (<Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>);
export const IconMinus = (p: IconProps) => (<Svg {...p}><path d="M5 12h14" /></Svg>);
export const IconCheck = (p: IconProps) => (<Svg {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Svg>);
export const IconReset = (p: IconProps) => (<Svg {...p}><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4h4" /></Svg>);
