import { makeFunctionReference } from "convex/server";
import type { GenericId } from "convex/values";
import type {
  CalendarDayView,
  CalendarStateView,
  SessionInfo,
  TributeManifestView,
  VisitorRole,
} from "../types/calendar";

export interface UpdateTributePhotoArg {
  storageId?: GenericId<"_storage">;
  url?: string;
  caption: string;
}

export const verifyPinRef = makeFunctionReference<
  "mutation",
  { role: VisitorRole; pin: string },
  SessionInfo
>("auth:verifyPin");

export const getCalendarStateRef = makeFunctionReference<
  "query",
  { token?: string; previewMode?: boolean },
  CalendarStateView
>("calendar:getCalendarState");

export const crossDayRef = makeFunctionReference<
  "mutation",
  { token: string; day: number },
  CalendarDayView
>("calendar:crossDay");

export const getTributeManifestRef = makeFunctionReference<
  "query",
  { token?: string; previewMode?: boolean },
  TributeManifestView
>("calendar:getTributeManifest");

export const updateDayMessageRef = makeFunctionReference<
  "mutation",
  {
    token: string;
    day: number;
    title: string;
    message: string;
    photoStorageId?: GenericId<"_storage"> | null;
    photoUrl?: string | null;
  },
  CalendarDayView
>("desk:updateDayMessage");

export const uncrossDayRef = makeFunctionReference<
  "mutation",
  {
    token: string;
    day: number;
    targetRole?: "shaurya" | "shahee" | "both";
  },
  CalendarDayView
>("desk:uncrossDay");

export const generateUploadUrlRef = makeFunctionReference<
  "mutation",
  { token: string },
  string
>("desk:generateUploadUrl");

export const updateTributeRef = makeFunctionReference<
  "mutation",
  {
    token: string;
    headline: string;
    finaleMessage: string;
    videoStorageId?: GenericId<"_storage"> | null;
    videoUrl?: string | null;
    audioStorageId?: GenericId<"_storage"> | null;
    audioUrl?: string | null;
    photos?: UpdateTributePhotoArg[];
  },
  TributeManifestView
>("desk:updateTribute");

export const convexApi = {
  auth: {
    verifyPin: verifyPinRef,
  },
  calendar: {
    getCalendarState: getCalendarStateRef,
    crossDay: crossDayRef,
    getTributeManifest: getTributeManifestRef,
  },
  desk: {
    updateDayMessage: updateDayMessageRef,
    uncrossDay: uncrossDayRef,
    generateUploadUrl: generateUploadUrlRef,
    updateTribute: updateTributeRef,
  },
} as const;
