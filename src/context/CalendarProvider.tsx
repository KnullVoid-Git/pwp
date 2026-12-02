import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ConvexProvider,
  ConvexReactClient,
  useMutation,
  useQuery,
} from "convex/react";
import type { GenericId } from "convex/values";
import {
  DEFAULT_DAY_MESSAGES,
  DEFAULT_TRIBUTE,
  SIGN_OFF,
} from "../data/defaultMessages";
import { convexApi, type UpdateTributePhotoArg } from "../lib/convexApi";
import type {
  AudioSettings,
  CalendarDayView,
  CalendarStateView,
  CrossStatus,
  SessionInfo,
  TributeManifestView,
  VisitorRole,
} from "../types/calendar";

export interface UpdateTributeInput {
  headline: string;
  finaleMessage: string;
  videoFile?: File | null;
  videoUrl?: string | null;
  audioFile?: File | null;
  audioUrl?: string | null;
  photos: Array<{
    file?: File | null;
    url?: string | null;
    caption: string;
  }>;
}

export interface CalendarContextValue {
  isConvexConnected: boolean;
  isLoading: boolean;
  error: string | null;
  session: SessionInfo | null;
  state: CalendarStateView;
  tribute: TributeManifestView | null;
  previewMode: boolean;
  audio: AudioSettings;
  toggleMute: () => void;
  setAudio: (updater: AudioSettings | ((prev: AudioSettings) => AudioSettings)) => void;
  authenticate: (
    role: VisitorRole,
    pin: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  togglePreviewMode: () => void;
  setPreviewMode: (enabled: boolean) => void;
  crossDay: (day: number) => Promise<CalendarDayView | null>;
  updateDayMessage: (
    day: number,
    title: string,
    message: string,
    photoFile?: File | null,
    photoUrl?: string | null
  ) => Promise<void>;
  uncrossDay: (
    day: number,
    target?: "shaurya" | "shahee" | "both"
  ) => Promise<void>;
  updateTribute: (payload: UpdateTributeInput) => Promise<void>;
}

const CalendarContext = createContext<CalendarContextValue | null>(null);

const SESSION_STORAGE_KEY = "snowman_keepsake_session_v2";
const AUDIO_STORAGE_KEY = "snowman_keepsake_audio_v1";
const LOCAL_DATA_STORAGE_KEY = "snowman_keepsake_local_data_v2";

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  muted: false,
  volume: 0.75,
  sfxEnabled: true,
  ambientEnabled: true,
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const RAW_CONVEX_URL = import.meta.env.VITE_CONVEX_URL?.trim();
const ACTIVE_CONVEX_URL =
  RAW_CONVEX_URL && !RAW_CONVEX_URL.includes("your-deployment.convex.cloud")
    ? RAW_CONVEX_URL
    : null;

const convexClient = ACTIVE_CONVEX_URL
  ? new ConvexReactClient(ACTIVE_CONVEX_URL)
  : null;

interface LocalDayRecord {
  day: number;
  title: string;
  message: string;
  shauryaCrossedAt?: number;
  shaheeCrossedAt?: number;
  photoUrl?: string;
  updatedAt: number;
}

interface LocalTributeRecord {
  headline: string;
  finaleMessage: string;
  videoUrl?: string;
  audioUrl?: string;
  photos: Array<{ url?: string; caption: string }>;
  updatedAt: number;
}

interface LocalStoreData {
  days: Record<number, LocalDayRecord>;
  tribute: LocalTributeRecord;
}

function getClientCalendarClock(timezone = "Asia/Kolkata") {
  let currentDateIso: string;
  try {
    currentDateIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    currentDateIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }

  const [yearStr, monthStr, dayStr] = currentDateIso.split("-");
  const year = Number.parseInt(yearStr ?? "2026", 10);
  const month = Number.parseInt(monthStr ?? "12", 10);
  const dayOfMonth = Number.parseInt(dayStr ?? "1", 10);

  let unlockedUpToDay: number;
  if (year > 2026) {
    unlockedUpToDay = 29;
  } else if (year === 2026 && month === 12) {
    unlockedUpToDay = Math.min(29, Math.max(1, dayOfMonth));
  } else {
    unlockedUpToDay = 1;
  }

  return {
    timezone,
    currentDateIso,
    year,
    month,
    dayOfMonth,
    unlockedUpToDay,
  };
}

function getWeekdayLabel(day: number): string {
  const idx = new Date(Date.UTC(2026, 11, day)).getUTCDay();
  return WEEKDAYS[idx] ?? "Tue";
}

function computeCrossStatus(
  shauryaCrossedAt: number | null,
  shaheeCrossedAt: number | null
): CrossStatus {
  if (shauryaCrossedAt !== null && shaheeCrossedAt !== null) {
    return "both";
  }
  if (shauryaCrossedAt !== null) {
    return "shaurya_only";
  }
  if (shaheeCrossedAt !== null) {
    return "shahee_only";
  }
  return "uncrossed";
}

function createInitialLocalStore(): LocalStoreData {
  const days: Record<number, LocalDayRecord> = {};
  for (const item of DEFAULT_DAY_MESSAGES) {
    days[item.day] = {
      day: item.day,
      title: item.title,
      message: item.message,
      updatedAt: 0,
    };
  }
  return {
    days,
    tribute: {
      headline: DEFAULT_TRIBUTE.headline,
      finaleMessage: DEFAULT_TRIBUTE.finaleMessage,
      photos: [],
      updatedAt: 0,
    },
  };
}

function loadLocalStore(): LocalStoreData {
  const fallback = createInitialLocalStore();
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_DATA_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    const mergedDays: Record<number, LocalDayRecord> = { ...fallback.days };
    if (parsed.days) {
      for (const item of DEFAULT_DAY_MESSAGES) {
        const saved = parsed.days[item.day];
        if (saved) {
          mergedDays[item.day] = {
            ...fallback.days[item.day],
            ...saved,
            day: item.day,
          };
        }
      }
    }
    return {
      days: mergedDays,
      tribute: {
        ...fallback.tribute,
        ...(parsed.tribute ?? {}),
        photos: Array.isArray(parsed.tribute?.photos)
          ? parsed.tribute.photos
          : [],
      },
    };
  } catch {
    return fallback;
  }
}

function saveLocalStore(store: LocalStoreData): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(LOCAL_DATA_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota overflow for large media previews
  }
}

function loadStoredSession(): SessionInfo | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as SessionInfo;
    if (
      !parsed ||
      typeof parsed.token !== "string" ||
      (parsed.role !== "shaurya" && parsed.role !== "shahee") ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= Date.now()
    ) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function persistSession(session: SessionInfo | null): void {
  if (typeof window === "undefined") {
    return;
  }
  if (!session) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

function loadAudioSettings(): AudioSettings {
  if (typeof window === "undefined") {
    return DEFAULT_AUDIO_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_AUDIO_SETTINGS;
    }
    return { ...DEFAULT_AUDIO_SETTINGS, ...(JSON.parse(raw) as Partial<AudioSettings>) };
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

function buildFallbackCalendarState(
  role: VisitorRole | null,
  previewMode: boolean
): CalendarStateView {
  const clock = getClientCalendarClock();
  const effectivePreview = role === "shaurya" && previewMode;

  const days: CalendarDayView[] = DEFAULT_DAY_MESSAGES.map((item) => {
    const isDateUnlocked = item.day <= clock.unlockedUpToDay;
    const canRead = role !== null && (isDateUnlocked || effectivePreview);
    return {
      day: item.day,
      dateLabel: `Dec ${item.day}`,
      weekdayLabel: getWeekdayLabel(item.day),
      title: canRead ? item.title : null,
      message: canRead ? item.message : null,
      signOff: canRead ? SIGN_OFF : null,
      isDateUnlocked,
      isToday:
        clock.year === 2026 &&
        clock.month === 12 &&
        clock.dayOfMonth === item.day,
      isDec29: item.day === 29,
      isRevealed: effectivePreview,
      shauryaCrossedAt: null,
      shaheeCrossedAt: null,
      crossStatus: "uncrossed",
      photoUrl: null,
      updatedAt: 0,
    };
  });

  return {
    role,
    previewMode: effectivePreview,
    timezone: clock.timezone,
    currentDateIso: clock.currentDateIso,
    unlockedUpToDay: clock.unlockedUpToDay,
    totalDays: 29,
    crossedByShauryaCount: 0,
    crossedByShaheeCount: 0,
    bothCrossedCount: 0,
    tributeAvailable: clock.unlockedUpToDay >= 29 || effectivePreview,
    days,
  };
}

function generateLocalHexToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}

async function fileToLocalMediaUrl(file: File): Promise<string> {
  if (file.type.startsWith("image/") && file.size <= 1_200_000) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          resolve(URL.createObjectURL(file));
        }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
  return URL.createObjectURL(file);
}

function extractReadableError(err: unknown): string {
  if (err && typeof err === "object" && "data" in err) {
    const data = (err as { data?: unknown }).data;
    if (typeof data === "string" && data.trim()) {
      return data;
    }
  }
  if (err instanceof Error) {
    const cleaned = err.message
      .replace(/^\[CONVEX[^\]]*\]\s*/i, "")
      .replace(/^Uncaught ConvexError:\s*/i, "")
      .trim();
    if (cleaned) {
      return cleaned;
    }
  }
  return "Something went wrong. Please try again.";
}

function useSharedSessionAndAudio() {
  const [session, setSessionState] = useState<SessionInfo | null>(() =>
    loadStoredSession()
  );
  const [previewModeState, setPreviewModeState] = useState<boolean>(false);
  const [audio, setAudioState] = useState<AudioSettings>(() =>
    loadAudioSettings()
  );

  const setSession = useCallback((next: SessionInfo | null) => {
    setSessionState(next);
    persistSession(next);
    if (!next || next.role !== "shaurya") {
      setPreviewModeState(false);
    }
  }, []);

  const previewMode = session?.role === "shaurya" ? previewModeState : false;

  const setPreviewMode = useCallback(
    (enabled: boolean) => {
      if (session?.role === "shaurya") {
        setPreviewModeState(enabled);
      } else {
        setPreviewModeState(false);
      }
    },
    [session?.role]
  );

  const togglePreviewMode = useCallback(() => {
    if (session?.role === "shaurya") {
      setPreviewModeState((prev) => !prev);
    }
  }, [session?.role]);

  const setAudio = useCallback(
    (updater: AudioSettings | ((prev: AudioSettings) => AudioSettings)) => {
      setAudioState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (typeof window !== "undefined") {
          window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(next));
        }
        return next;
      });
    },
    []
  );

  const toggleMute = useCallback(() => {
    setAudio((prev) => ({ ...prev, muted: !prev.muted }));
  }, [setAudio]);

  return {
    session,
    setSession,
    previewMode,
    setPreviewMode,
    togglePreviewMode,
    audio,
    setAudio,
    toggleMute,
  };
}

function ConvexCalendarBridge({ children }: { children: ReactNode }) {
  const {
    session,
    setSession,
    previewMode,
    setPreviewMode,
    togglePreviewMode,
    audio,
    setAudio,
    toggleMute,
  } = useSharedSessionAndAudio();

  const [error, setError] = useState<string | null>(null);

  const calendarState = useQuery(convexApi.calendar.getCalendarState, {
    token: session?.token,
    previewMode,
  });

  const tributeManifest = useQuery(convexApi.calendar.getTributeManifest, {
    token: session?.token,
    previewMode,
  });

  const verifyPinMutation = useMutation(convexApi.auth.verifyPin);
  const crossDayMutation = useMutation(convexApi.calendar.crossDay);
  const updateDayMutation = useMutation(convexApi.desk.updateDayMessage);
  const uncrossDayMutation = useMutation(convexApi.desk.uncrossDay);
  const generateUploadUrlMutation = useMutation(convexApi.desk.generateUploadUrl);
  const updateTributeMutation = useMutation(convexApi.desk.updateTribute);

  useEffect(() => {
    if (calendarState && session && calendarState.role === null) {
      setSession(null);
    }
  }, [calendarState, session, setSession]);

  const uploadFileToConvex = useCallback(
    async (token: string, file: File): Promise<GenericId<"_storage">> => {
      const uploadUrl = await generateUploadUrlMutation({ token });
      const response = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        },
        body: file,
      });
      if (!response.ok) {
        throw new Error("Could not upload media file to Convex storage.");
      }
      const data = (await response.json()) as {
        storageId: GenericId<"_storage">;
      };
      return data.storageId;
    },
    [generateUploadUrlMutation]
  );

  const authenticate = useCallback(
    async (
      role: VisitorRole,
      pin: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        setError(null);
        const nextSession = await verifyPinMutation({ role, pin });
        setSession(nextSession);
        return { ok: true };
      } catch (err) {
        const message = extractReadableError(err);
        setError(message);
        return { ok: false, error: message };
      }
    },
    [verifyPinMutation, setSession]
  );

  const logout = useCallback(() => {
    setError(null);
    setSession(null);
  }, [setSession]);

  const crossDay = useCallback(
    async (day: number): Promise<CalendarDayView | null> => {
      if (!session) {
        return null;
      }
      try {
        setError(null);
        return await crossDayMutation({ token: session.token, day });
      } catch (err) {
        const message = extractReadableError(err);
        setError(message);
        throw new Error(message);
      }
    },
    [session, crossDayMutation]
  );

  const updateDayMessage = useCallback(
    async (
      day: number,
      title: string,
      message: string,
      photoFile?: File | null,
      photoUrl?: string | null
    ): Promise<void> => {
      if (!session || session.role !== "shaurya") {
        throw new Error("Only Snowman can edit letters.");
      }
      setError(null);
      let photoStorageId: GenericId<"_storage"> | null | undefined = undefined;
      let resolvedPhotoUrl: string | null | undefined = photoUrl;

      if (photoFile) {
        photoStorageId = await uploadFileToConvex(session.token, photoFile);
        resolvedPhotoUrl = null;
      } else if (photoUrl === null) {
        photoStorageId = null;
      }

      await updateDayMutation({
        token: session.token,
        day,
        title,
        message,
        photoStorageId,
        photoUrl: resolvedPhotoUrl,
      });
    },
    [session, uploadFileToConvex, updateDayMutation]
  );

  const uncrossDay = useCallback(
    async (
      day: number,
      target: "shaurya" | "shahee" | "both" = "both"
    ): Promise<void> => {
      if (!session || session.role !== "shaurya") {
        throw new Error("Only Snowman can reset cross marks.");
      }
      setError(null);
      await uncrossDayMutation({
        token: session.token,
        day,
        targetRole: target,
      });
    },
    [session, uncrossDayMutation]
  );

  const updateTribute = useCallback(
    async (payload: UpdateTributeInput): Promise<void> => {
      if (!session || session.role !== "shaurya") {
        throw new Error("Only Snowman can update the Dec 29 Birthday Reel.");
      }
      setError(null);

      let videoStorageId: GenericId<"_storage"> | null | undefined = undefined;
      let videoUrl: string | null | undefined = payload.videoUrl;
      if (payload.videoFile) {
        videoStorageId = await uploadFileToConvex(
          session.token,
          payload.videoFile
        );
        videoUrl = null;
      } else if (payload.videoUrl === null) {
        videoStorageId = null;
      }

      let audioStorageId: GenericId<"_storage"> | null | undefined = undefined;
      let audioUrl: string | null | undefined = payload.audioUrl;
      if (payload.audioFile) {
        audioStorageId = await uploadFileToConvex(
          session.token,
          payload.audioFile
        );
        audioUrl = null;
      } else if (payload.audioUrl === null) {
        audioStorageId = null;
      }

      const uploadedPhotos: UpdateTributePhotoArg[] = await Promise.all(
        payload.photos.map(async (photo) => {
          if (photo.file) {
            const storageId = await uploadFileToConvex(
              session.token,
              photo.file
            );
            return { storageId, caption: photo.caption };
          }
          return {
            url: photo.url ?? undefined,
            caption: photo.caption,
          };
        })
      );

      await updateTributeMutation({
        token: session.token,
        headline: payload.headline,
        finaleMessage: payload.finaleMessage,
        videoStorageId,
        videoUrl,
        audioStorageId,
        audioUrl,
        photos: uploadedPhotos,
      });
    },
    [session, uploadFileToConvex, updateTributeMutation]
  );

  const fallbackState = useMemo(
    () => buildFallbackCalendarState(session?.role ?? null, previewMode),
    [session?.role, previewMode]
  );

  const value: CalendarContextValue = {
    isConvexConnected: true,
    isLoading: calendarState === undefined,
    error,
    session,
    state: calendarState ?? fallbackState,
    tribute: tributeManifest ?? null,
    previewMode,
    audio,
    toggleMute,
    setAudio,
    authenticate,
    logout,
    togglePreviewMode,
    setPreviewMode,
    crossDay,
    updateDayMessage,
    uncrossDay,
    updateTribute,
  };

  return (
    <CalendarContext.Provider value={value}>
      {children}
    </CalendarContext.Provider>
  );
}

function LocalCalendarBridge({ children }: { children: ReactNode }) {
  const {
    session,
    setSession,
    previewMode,
    setPreviewMode,
    togglePreviewMode,
    audio,
    setAudio,
    toggleMute,
  } = useSharedSessionAndAudio();

  const [store, setStore] = useState<LocalStoreData>(() => loadLocalStore());
  const [error, setError] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState<number>(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === LOCAL_DATA_STORAGE_KEY) {
        setStore(loadLocalStore());
      }
      if (event.key === SESSION_STORAGE_KEY) {
        setSession(loadStoredSession());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [setSession]);

  const updateStore = useCallback(
    (updater: (prev: LocalStoreData) => LocalStoreData) => {
      setStore((prev) => {
        const next = updater(prev);
        saveLocalStore(next);
        return next;
      });
    },
    []
  );

  const state = useMemo<CalendarStateView>(() => {
    void clockTick;
    const clock = getClientCalendarClock();
    const role: VisitorRole | null = session?.role ?? null;
    const effectivePreview = role === "shaurya" && previewMode;

    let crossedByShauryaCount = 0;
    let crossedByShaheeCount = 0;
    let bothCrossedCount = 0;

    const days: CalendarDayView[] = DEFAULT_DAY_MESSAGES.map((fallback) => {
      const record = store.days[fallback.day] ?? {
        day: fallback.day,
        title: fallback.title,
        message: fallback.message,
        updatedAt: 0,
      };
      const isDateUnlocked = record.day <= clock.unlockedUpToDay;
      const canReadContent =
        role !== null && (isDateUnlocked || effectivePreview);

      const shauryaCrossedAt = record.shauryaCrossedAt ?? null;
      const shaheeCrossedAt = record.shaheeCrossedAt ?? null;
      const crossStatus = computeCrossStatus(shauryaCrossedAt, shaheeCrossedAt);

      if (shauryaCrossedAt !== null) crossedByShauryaCount += 1;
      if (shaheeCrossedAt !== null) crossedByShaheeCount += 1;
      if (crossStatus === "both") bothCrossedCount += 1;

      const isRevealed =
        role === "shaurya"
          ? shauryaCrossedAt !== null || effectivePreview
          : role === "shahee"
            ? shaheeCrossedAt !== null
            : false;

      return {
        day: record.day,
        dateLabel: `Dec ${record.day}`,
        weekdayLabel: getWeekdayLabel(record.day),
        title: canReadContent ? record.title : null,
        message: canReadContent ? record.message : null,
        signOff: canReadContent ? SIGN_OFF : null,
        isDateUnlocked,
        isToday:
          clock.year === 2026 &&
          clock.month === 12 &&
          clock.dayOfMonth === record.day,
        isDec29: record.day === 29,
        isRevealed,
        shauryaCrossedAt,
        shaheeCrossedAt,
        crossStatus,
        photoUrl: canReadContent ? (record.photoUrl ?? null) : null,
        updatedAt: record.updatedAt,
      };
    });

    return {
      role,
      previewMode: effectivePreview,
      timezone: clock.timezone,
      currentDateIso: clock.currentDateIso,
      unlockedUpToDay: clock.unlockedUpToDay,
      totalDays: 29,
      crossedByShauryaCount,
      crossedByShaheeCount,
      bothCrossedCount,
      tributeAvailable: clock.unlockedUpToDay >= 29 || effectivePreview,
      days,
    };
  }, [store.days, session?.role, previewMode, clockTick]);

  const tribute = useMemo<TributeManifestView>(() => {
    void clockTick;
    const clock = getClientCalendarClock();
    const role: VisitorRole | null = session?.role ?? null;
    const effectivePreview = role === "shaurya" && previewMode;
    const isUnlocked =
      role !== null && (clock.unlockedUpToDay >= 29 || effectivePreview);

    if (!isUnlocked) {
      return {
        isUnlocked: false,
        headline: store.tribute.headline,
        finaleMessage: "",
        videoUrl: null,
        audioUrl: null,
        photos: [],
        updatedAt: store.tribute.updatedAt,
      };
    }

    return {
      isUnlocked: true,
      headline: store.tribute.headline,
      finaleMessage: store.tribute.finaleMessage,
      videoUrl: store.tribute.videoUrl ?? null,
      audioUrl: store.tribute.audioUrl ?? null,
      photos: store.tribute.photos.map((photo) => ({
        url: photo.url ?? null,
        caption: photo.caption,
      })),
      updatedAt: store.tribute.updatedAt,
    };
  }, [store.tribute, session?.role, previewMode, clockTick]);

  const authenticate = useCallback(
    async (
      role: VisitorRole,
      pin: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const expected =
        role === "shaurya"
          ? (import.meta.env.VITE_LOCAL_SHAURYA_PIN ?? "0000")
          : (import.meta.env.VITE_LOCAL_SHAHEE_PIN ?? "0000");
      if (pin.trim() !== expected) {
        const message = "That secret PIN does not match this keepsake.";
        setError(message);
        return { ok: false, error: message };
      }

      setError(null);
      const nextSession: SessionInfo = {
        token: generateLocalHexToken(),
        role,
        expiresAt: Date.now() + 60 * 24 * 60 * 60 * 1000,
      };
      setSession(nextSession);
      return { ok: true };
    },
    [setSession]
  );

  const logout = useCallback(() => {
    setError(null);
    setSession(null);
  }, [setSession]);

  const crossDay = useCallback(
    async (day: number): Promise<CalendarDayView | null> => {
      if (!session) {
        return null;
      }
      const clock = getClientCalendarClock();
      const isDateUnlocked = day <= clock.unlockedUpToDay;
      if (!isDateUnlocked && session.role !== "shaurya") {
        const message = "This December note has not unlocked yet.";
        setError(message);
        throw new Error(message);
      }

      const now = Date.now();
      updateStore((prev) => {
        const existing = prev.days[day];
        if (!existing) {
          return prev;
        }
        const nextRecord: LocalDayRecord = {
          ...existing,
          shauryaCrossedAt:
            session.role === "shaurya"
              ? (existing.shauryaCrossedAt ?? now)
              : existing.shauryaCrossedAt,
          shaheeCrossedAt:
            session.role === "shahee"
              ? (existing.shaheeCrossedAt ?? now)
              : existing.shaheeCrossedAt,
          updatedAt: now,
        };
        return {
          ...prev,
          days: { ...prev.days, [day]: nextRecord },
        };
      });

      const currentDay = state.days.find((d) => d.day === day) ?? null;
      if (!currentDay) {
        return null;
      }
      const shauryaCrossedAt =
        session.role === "shaurya"
          ? (currentDay.shauryaCrossedAt ?? now)
          : currentDay.shauryaCrossedAt;
      const shaheeCrossedAt =
        session.role === "shahee"
          ? (currentDay.shaheeCrossedAt ?? now)
          : currentDay.shaheeCrossedAt;

      return {
        ...currentDay,
        isRevealed: true,
        shauryaCrossedAt,
        shaheeCrossedAt,
        crossStatus: computeCrossStatus(shauryaCrossedAt, shaheeCrossedAt),
        updatedAt: now,
      };
    },
    [session, state.days, updateStore]
  );

  const updateDayMessage = useCallback(
    async (
      day: number,
      title: string,
      message: string,
      photoFile?: File | null,
      photoUrl?: string | null
    ): Promise<void> => {
      if (!session || session.role !== "shaurya") {
        throw new Error("Only Snowman can edit letters.");
      }
      let nextPhotoUrl: string | undefined =
        photoUrl === null ? undefined : (photoUrl?.trim() || undefined);

      if (photoFile) {
        nextPhotoUrl = await fileToLocalMediaUrl(photoFile);
      } else if (photoUrl === undefined) {
        nextPhotoUrl = store.days[day]?.photoUrl;
      }

      const now = Date.now();
      updateStore((prev) => {
        const existing = prev.days[day];
        if (!existing) {
          return prev;
        }
        return {
          ...prev,
          days: {
            ...prev.days,
            [day]: {
              ...existing,
              title: title.trim(),
              message: message.trim(),
              photoUrl: nextPhotoUrl,
              updatedAt: now,
            },
          },
        };
      });
    },
    [session, store.days, updateStore]
  );

  const uncrossDay = useCallback(
    async (
      day: number,
      target: "shaurya" | "shahee" | "both" = "both"
    ): Promise<void> => {
      if (!session || session.role !== "shaurya") {
        throw new Error("Only Snowman can reset cross marks.");
      }
      const now = Date.now();
      updateStore((prev) => {
        const existing = prev.days[day];
        if (!existing) {
          return prev;
        }
        return {
          ...prev,
          days: {
            ...prev.days,
            [day]: {
              ...existing,
              shauryaCrossedAt:
                target === "shaurya" || target === "both"
                  ? undefined
                  : existing.shauryaCrossedAt,
              shaheeCrossedAt:
                target === "shahee" || target === "both"
                  ? undefined
                  : existing.shaheeCrossedAt,
              updatedAt: now,
            },
          },
        };
      });
    },
    [session, updateStore]
  );

  const updateTribute = useCallback(
    async (payload: UpdateTributeInput): Promise<void> => {
      if (!session || session.role !== "shaurya") {
        throw new Error("Only Snowman can update the Dec 29 Birthday Reel.");
      }

      let videoUrl =
        payload.videoUrl === null
          ? undefined
          : payload.videoUrl === undefined
            ? store.tribute.videoUrl
            : payload.videoUrl.trim() || undefined;
      if (payload.videoFile) {
        videoUrl = await fileToLocalMediaUrl(payload.videoFile);
      }

      let audioUrl =
        payload.audioUrl === null
          ? undefined
          : payload.audioUrl === undefined
            ? store.tribute.audioUrl
            : payload.audioUrl.trim() || undefined;
      if (payload.audioFile) {
        audioUrl = await fileToLocalMediaUrl(payload.audioFile);
      }

      const photos = await Promise.all(
        payload.photos.map(async (photo) => {
          if (photo.file) {
            return {
              url: await fileToLocalMediaUrl(photo.file),
              caption: photo.caption.trim(),
            };
          }
          return {
            url: photo.url?.trim() || undefined,
            caption: photo.caption.trim(),
          };
        })
      );

      updateStore((prev) => ({
        ...prev,
        tribute: {
          headline: payload.headline.trim() || DEFAULT_TRIBUTE.headline,
          finaleMessage:
            payload.finaleMessage.trim() || DEFAULT_TRIBUTE.finaleMessage,
          videoUrl,
          audioUrl,
          photos,
          updatedAt: Date.now(),
        },
      }));
    },
    [session, store.tribute, updateStore]
  );

  const value: CalendarContextValue = {
    isConvexConnected: false,
    isLoading: false,
    error,
    session,
    state,
    tribute,
    previewMode,
    audio,
    toggleMute,
    setAudio,
    authenticate,
    logout,
    togglePreviewMode,
    setPreviewMode,
    crossDay,
    updateDayMessage,
    uncrossDay,
    updateTribute,
  };

  return (
    <CalendarContext.Provider value={value}>
      {children}
    </CalendarContext.Provider>
  );
}

export function CalendarProvider({ children }: { children: ReactNode }) {
  if (convexClient) {
    return (
      <ConvexProvider client={convexClient}>
        <ConvexCalendarBridge>{children}</ConvexCalendarBridge>
      </ConvexProvider>
    );
  }
  return <LocalCalendarBridge>{children}</LocalCalendarBridge>;
}

export function useCalendar(): CalendarContextValue {
  const ctx = useContext(CalendarContext);
  if (!ctx) {
    throw new Error("useCalendar must be used within a CalendarProvider");
  }
  return ctx;
}
