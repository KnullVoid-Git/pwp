export type VisitorRole = "shaurya" | "shahee";

export type CrossStatus = "uncrossed" | "shaurya_only" | "shahee_only" | "both";

export interface CalendarDayView {
  day: number;
  dateLabel: string;
  weekdayLabel: string;
  title: string | null;
  message: string | null;
  signOff: string | null;
  isDateUnlocked: boolean;
  isToday: boolean;
  isDec29: boolean;
  isRevealed: boolean;
  shauryaCrossedAt: number | null;
  shaheeCrossedAt: number | null;
  crossStatus: CrossStatus;
  photoUrl: string | null;
  updatedAt: number;
}

export interface TributePhotoView {
  url: string | null;
  caption: string;
}

export interface TributeManifestView {
  isUnlocked: boolean;
  headline: string;
  finaleMessage: string;
  videoUrl: string | null;
  audioUrl: string | null;
  photos: TributePhotoView[];
  updatedAt: number;
}

export interface CalendarStateView {
  role: VisitorRole | null;
  previewMode: boolean;
  timezone: string;
  currentDateIso: string;
  unlockedUpToDay: number;
  totalDays: number;
  crossedByShauryaCount: number;
  crossedByShaheeCount: number;
  bothCrossedCount: number;
  tributeAvailable: boolean;
  days: CalendarDayView[];
}

export interface SessionInfo {
  token: string;
  role: VisitorRole;
  expiresAt: number;
}

export interface AudioSettings {
  muted: boolean;
  volume: number;
  sfxEnabled: boolean;
  ambientEnabled: boolean;
}
