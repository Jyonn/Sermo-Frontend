import type { ScheduleAction, ScheduleReport } from "./scheduledChat";
import {allowed,type ClientFault,type Operations,type SwitchKey,type SwitchRule} from './operations';
import type { MessageExcerpt } from "../types";
import {videoQualityRequest, type VideoQualityTarget} from './chatVideoQuality';
import { createResearchApi } from "./researchApi";
import { isRecordShopReferenceArtist } from "./recordShopReferenceTheme";
import type { ChatWeatherCity, ChatWeatherReply, HomeCity, WeatherCondition } from "./cityWeather";
import type { ChatDateMagicWindow } from "./chatDateMagic";
import { beginAvatarFrameUpdate, rememberAvatarFrames } from "./avatarFrameCache";
import { mergeSessionUser } from "./sessionUser";
import {readWithRetry} from './reliableRead';
import { sameSessionAccount, sessionRenewalId, withRequestDeadline } from "./sessionRenewal";
import {applySquareSync,rememberSquareResponse,squareSyncRevision,type SquareSyncResult} from './squareSync';
import {buildTabCacheScope} from './tabCache';
import type { DuelLobby, DuelMatch, DuelInvitation } from "./numberDuel";
import type {RoomMessageContent, RoomVoiceSnapshot} from './gameQuickVoice';
import type { LandlordAction, LandlordLobby, LandlordTableView } from "./landlord";
import type { GameRanking, GameRankingMetric } from "./gameLeaderboard";
import type { FourPlayerAction, FourPlayerLobby, FourPlayerTable } from "./tabletop";
import type { SpaceFeatureKey } from "./spaceFeatureGrants";
import { decodeChatList, type CompactChatList } from "./chatListTransport";
import { beginChatActivities } from "./chatActivities";
import { decodeCompact, type CompactPayload } from "./compactTransport";
import type {
  ApiEnvelope,
  PasswordChangeOptionsDTO,
  PasswordChangeResultDTO,
  AdminActivityDTO,
  AdminMemberDTO,
  AvatarUploadDTO,
  AuthSession,
  AccountSwitchTicketDTO,
  ChatDTO,
  ChatSyncStateDTO,
  ChatPreferenceDTO,
  ChatMessageDTO,
  ChatHistoryRecoveryStatusDTO,
  ForwardMessagesResultDTO,
  MessageMediaKind,
  MessageSearchResponseDTO,
  MessageUploadDTO,
  CloudResourceDTO,
  CloudResourceListDTO,
  MessageEventSyncBaselineDTO,
  MessageEventSyncResponseDTO,
  UserStateEventSyncBaselineDTO,
  UserStateEventSyncResponseDTO,
  FriendshipRequestDTO,
  FriendInvitePreviewDTO,
  FriendshipStatusDTO,
  GestureLockPreferenceDTO,
  JoinResponseDTO,
  LoginAuthDTO,
  LinkPreviewDTO,
  AudioTranscriptDTO,
  ImageMetadataDTO,
  VideoMetadataDTO,
  OfficialLoginTicketDTO,
  NotificationPreferenceDTO,
  NotificationTopicPreferenceDTO,
  NotificationEventListDTO,
  PinnedMessageDTO,
  SpaceAdminDashboardDTO,
  SpaceAdminBroadcastResultDTO,
  SpaceAdminSession,
  SpaceDTO,
  SpaceAdmissionSettings,
  SpaceJoinApplication,
  SpaceJoinMode,
  SpaceJoinReceipt,
  SquareStatementRevision,
  SwitchAccountDTO,
  SpaceEmailCodeDTO,
  SpaceAuthDTO,
  UserDTO,
  UserGrowthDTO,
  UserResourceInventoryDTO,
  FeatureDiscoveryStatusDTO,
  PermanentVipActivityDTO,
  PersonalizationDTO,
  UserMeDTO,
  WebReminderPreferenceDTO,
  EmojiUsageDTO,
  StickerAssetDTO,
  StickerDTO,
  StickerListDTO,
  StickerPrepareDTO,
  WebPushInfoDTO,
  WebPushSubscriptionDTO,
  WelcomeTemplateDTO,
  WelcomeTemplateMessageDTO,
  MyTravelMapDTO,
  TravelMapCheckInDTO,
  ChatTravelMapAccessDTO,
  ChatTravelMapDTO,
  TravelMapAccessDTO,
  TravelMapComparisonDTO,
  TravelMapAccessOverviewDTO,
  SquareStatementDTO,
  SquareMuteDTO,
  SquareStatementCommentDTO,
  SquareCommentMode,
  SquareStatementDraftMedia,
  SquareQuotaDTO,
  SquareStatusDTO,
  ActivityCampaignDTO,
  ActivityCatalogItem,
  PlatformAdminSession,
  PlatformAdminSpaceDTO,
  PlatformAdminMemberDTO,
  PlatformMessageDeliveryAuditDTO,
  PlatformDashboardDTO,
  PlatformAuditDTO,
} from "../types";
import { i18n, resolveJoinLanguage, type SupportedLanguage } from "./i18n";
import { showToast } from "./toast";
import { API_BASE_URL } from "./siteConfig";
import type { StillfolioAlbum } from "./stillfolioPicker";

type AuthConfig = {
  getSession: () => AuthSession | null;
  setSession: (session: AuthSession | null) => void;
};

type AdminAuthConfig = {
  getSession: () => SpaceAdminSession | null;
  setSession: (session: SpaceAdminSession | null) => void;
};

type PlatformAdminAuthConfig = {
  getSession: () => PlatformAdminSession | null;
  setSession: (session: PlatformAdminSession | null) => void;
};

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  auth?: boolean;
  adminAuth?: boolean;
  platformAdminAuth?: boolean;
  retryOn401?: boolean;
  signal?: AbortSignal;
  responseFormat?: "envelope" | "oauth" | "image";
  cache?: RequestCache;
  expectedScope?: string;
};

export class ApiError extends Error {
  identifier: string;
  status: number;

  constructor(message: string, identifier = "ERROR", status = 500) {
    super(message);
    this.name = "ApiError";
    this.identifier = identifier;
    this.status = status;
  }
}

let authConfig: AuthConfig = {
  getSession: () => null,
  setSession: () => undefined,
};
let adminAuthConfig: AdminAuthConfig = {
  getSession: () => null,
  setSession: () => undefined,
};
let platformAdminAuthConfig: PlatformAdminAuthConfig = {
  getSession: () => null,
  setSession: () => undefined,
};
const refreshInFlight = new Map<string, Promise<AuthSession>>();
const getRequestsInFlight = new Map<string, Promise<unknown>>();

export function configureApiAuth(config: AuthConfig) {
  authConfig = config;
}

export function configureAdminApiAuth(config: AdminAuthConfig) {
  adminAuthConfig = config;
}

export function configurePlatformAdminApiAuth(config: PlatformAdminAuthConfig) {
  platformAdminAuthConfig = config;
}

function withQuery(path: string, query?: RequestOptions["query"]) {
  if (!query) return path;
  const search = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") return;
    search.set(key, String(value));
  });
  const suffix = search.toString();
  return suffix ? `${path}?${suffix}` : path;
}

function showGrowthAward(response: Response) {
  const points = Number.parseInt(response.headers.get("X-Sermo-Growth-Award") ?? "", 10);
  if (Number.isFinite(points) && points > 0) {
    showToast(i18n.t("growth.pointsAwarded", { points }));
  }
}

async function parseEnvelope<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) {
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}`, "HTTP_ERROR", response.status);
    }
    showGrowthAward(response);
    return null as T;
  }

  let payload: ApiEnvelope<T>;
  try {
    payload = JSON.parse(text) as ApiEnvelope<T>;
  } catch {
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}`, "HTTP_ERROR", response.status);
    }
    showGrowthAward(response);
    return text as T;
  }

  if (!response.ok || payload.identifier !== "OK") {
    throw new ApiError(payload.user_message || payload.message || "Request failed", payload.identifier, response.status);
  }

  showGrowthAward(response);
  return payload.body;
}

async function parseOAuthResponse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => null) as { redirect_uri?: unknown; error?: string; error_description?: string } | null;
  if (!response.ok) {
    throw new ApiError(payload?.error_description || payload?.error || `HTTP ${response.status}`, payload?.error || "OAUTH_ERROR", response.status);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ApiError("Invalid authorization response", "OAUTH_INVALID_RESPONSE", response.status);
  }
  return payload as T;
}

export function isRenewalRejected(error: unknown) {
  return error instanceof ApiError && error.status === 401
    && (error.identifier === "AUTH@REVOKED" || error.identifier === "AUTH@EXPIRED");
}

async function requestSessionRenewal(currentSession: AuthSession, signal?: AbortSignal): Promise<AuthSession> {
  const renewalId = sessionRenewalId(currentSession);
  const body = await withRequestDeadline(10_000, async deadline => {
    const response = await fetch(`${API_BASE_URL}/users/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: currentSession.refreshToken, renewal_id: renewalId }),
      cache: "no-store",
      signal: deadline,
    });
    return parseEnvelope<LoginAuthDTO>(response);
  }, signal);
  if (!body || typeof body.auth !== "string" || typeof body.refresh !== "string"
    || !body.data || body.data.user_id !== currentSession.user.user_id
    || body.data.space_id !== currentSession.user.space_id) {
    throw new ApiError("Invalid session renewal response", "INVALID_RENEWAL_RESPONSE", 502);
  }
  return {
    accessToken: body.auth,
    refreshToken: body.refresh,
    user: mergeSessionUser(currentSession.user, body.data),
  };
}

function currentAccountSession(currentSession: AuthSession): AuthSession {
  const latestSession = authConfig.getSession();
  if (!latestSession || !sameSessionAccount(latestSession, currentSession)) throw new DOMException("Account changed", "AbortError");
  return latestSession;
}

function withSessionRenewalLock(currentSession: AuthSession, run: () => Promise<AuthSession>, signal?: AbortSignal) {
  if (typeof navigator === "undefined" || !navigator.locks) return run();
  const lockName = `sermo:auth-refresh:${currentSession.user.space_id}:${currentSession.user.user_id}`;
  return withRequestDeadline(14_000, deadline => navigator.locks.request(lockName, { signal: deadline }, run), signal);
}

async function refreshSessionCoordinated(currentSession: AuthSession) {
  const run = async () => {
    const latestSession = currentAccountSession(currentSession);
    if (latestSession.refreshToken !== currentSession.refreshToken) return latestSession;
    const renewed = await requestSessionRenewal(currentSession);
    const confirmed = currentAccountSession(currentSession);
    if (confirmed.refreshToken !== currentSession.refreshToken) return confirmed;
    authConfig.setSession(renewed);
    return renewed;
  };

  return withSessionRenewalLock(currentSession, run);
}

function refreshSessionSingleFlight(currentSession: AuthSession) {
  const key = currentSession.refreshToken;
  let pending = refreshInFlight.get(key);
  if (!pending) {
    pending = refreshSessionCoordinated(currentSession).finally(() => {
      refreshInFlight.delete(key);
    });
    refreshInFlight.set(key, pending);
  }

  return pending;
}

export function refreshAuthSession(currentSession: AuthSession) {
  return refreshSessionSingleFlight(currentSession);
}

export async function refreshDetachedAuthSession(currentSession: AuthSession, signal?: AbortSignal) {
  const active = authConfig.getSession();
  if (active && sameSessionAccount(active, currentSession)) {
    if (active.refreshToken !== currentSession.refreshToken) return active;
    return waitForSharedRequest(refreshSessionSingleFlight(active), signal);
  }
  return withSessionRenewalLock(currentSession, () => requestSessionRenewal(currentSession, signal), signal);
}

export async function getDetachedOAuthAdminStatus(session: AuthSession, signal?: AbortSignal) {
  const response = await fetch(`${API_BASE_URL}/users/oauth/eligibility`, {
    headers: { Authorization: `Bearer ${session.accessToken}` }, signal, cache: "no-store",
  });
  const result = await parseOAuthResponse<{ space_admin: boolean }>(response);
  return result.space_admin === true;
}

function requestCore<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if(options.method==='POST'&&(path==='/messages/upload'||path==='/messages/resources/finalize'||path==='/messages/'&&options.expectedScope)){
    return withRequestDeadline(45000,signal=>executeRequest<T>(path,{...options,signal}),options.signal);
  }
  if ((options.method ?? "GET") !== "GET") return executeRequest<T>(path, options);
  return withRequestDeadline(20_000, signal => executeRequest<T>(path, { ...options, signal }), options.signal);
}

async function executeRequest<T>(path: string, options: RequestOptions): Promise<T> {
  const observeFrames = path === "/users/me/personalization" ? rememberAvatarFrames : beginAvatarFrameUpdate();
  const { method = "GET", body, query, auth = false, adminAuth = false, platformAdminAuth = false, retryOn401 = true, signal, responseFormat = "envelope" } = options;
  const parseResponse = responseFormat === "oauth" ? parseOAuthResponse<T> : async (response: Response) => {
    if (responseFormat !== "image") return parseEnvelope<T>(response);
    if (response.ok && response.headers.get("Content-Type")?.startsWith("image/jpeg")) return await response.blob() as T;
    throw new ApiError(i18n.t(response.status === 410 ? "photo.flashExpired" : "photo.flashFailed"), "FLASH_IMAGE", response.status);
  };
  const session = auth ? authConfig.getSession() : null;
  if (options.expectedScope !== undefined && options.expectedScope !== `${session?.user.space_id}:${session?.user.user_id}`) throw new DOMException('Account changed', 'AbortError');
  const squareScope=buildTabCacheScope(session?.user.space_id,session?.user.user_id);
  const squareRevision=squareScope?squareSyncRevision(squareScope):0;
  const rememberSquare=(value:T)=>rememberSquareResponse(squareScope,path,method,value,squareRevision);
  const rememberSquareError=(cause:unknown):never=>{
    if(squareScope&&method==='GET'&&/^\/square\/statements\/\d+$/.test(path)&&cause instanceof ApiError&&(cause.status===404||cause.identifier==='SQUARE@NOT_EXISTS')){
      applySquareSync(squareScope,{items:[],removed_ids:[Number(path.split('/').pop())]});
    }
    throw cause;
  };
  const adminSession = adminAuth ? adminAuthConfig.getSession() : null;
  const platformAdminSession = platformAdminAuth ? platformAdminAuthConfig.getSession() : null;
  const headers = new Headers();
  headers.set("Accept", auth ? "application/json; message-kinds=weather-city-request" : "application/json");
  headers.set(
    "Accept-Language",
    session?.user.language
      ?? resolveJoinLanguage(typeof navigator === "undefined" ? undefined : navigator.language)
  );
  const form = typeof FormData !== "undefined" && body instanceof FormData ? body : null;
  const requestBody = form ?? (body === undefined ? undefined : JSON.stringify(body));
  if (body !== undefined && !form) {
    headers.set("Content-Type", "application/json");
  }
  if (auth && session?.accessToken) {
    headers.set("Authorization", `Bearer ${session.accessToken}`);
  }
  if (adminAuth && adminSession?.accessToken) {
    headers.set("Authorization", `Bearer ${adminSession.accessToken}`);
  }
  if (platformAdminAuth && platformAdminSession?.accessToken) {
    headers.set("Authorization", `Bearer ${platformAdminSession.accessToken}`);
  }

  const response = await readWithRetry(path,method,()=>{
    if(auth&&session&&method==='GET')currentAccountSession(session);
    return fetch(`${API_BASE_URL}${withQuery(path, query)}`,{
      method,headers,body:requestBody,signal,cache:options.cache,
    });
  },signal);

  if (response.status === 401 && adminAuth) {
    adminAuthConfig.setSession(null);
    throw new ApiError(i18n.t("admin.sessionExpired"), "UNAUTHORIZED", response.status);
  }
  if (response.status === 401 && platformAdminAuth) {
    platformAdminAuthConfig.setSession(null);
    throw new ApiError(i18n.t("admin.sessionExpired"), "UNAUTHORIZED", response.status);
  }

  if (response.status === 401 && auth && retryOn401 && session?.refreshToken) {
    let nextSession: AuthSession;
    try {
      const latestSession = currentAccountSession(session);
      nextSession =
        latestSession.refreshToken !== session.refreshToken
          ? latestSession
          : await waitForSharedRequest(refreshSessionSingleFlight(session), signal);
    } catch (error) {
      if (!isRenewalRejected(error)) throw error;
      // Another browser window may have completed renewal as this request ran.
      const latestSession = currentAccountSession(session);
      if (latestSession.refreshToken === session.refreshToken) {
        authConfig.setSession(null);
        throw error;
      }
      nextSession = latestSession;
    }
    currentAccountSession(session);
    headers.set("Authorization", `Bearer ${nextSession.accessToken}`);
    const retryResponse = await fetch(`${API_BASE_URL}${withQuery(path, query)}`, {
      method, headers, body: requestBody, signal, cache: options.cache,
    });
    return parseResponse(retryResponse).then(observeFrames).then(rememberSquare).catch(rememberSquareError);
  }

  return parseResponse(response).then(observeFrames).then(rememberSquare).catch(rememberSquareError);
}

function waitForSharedRequest<T>(shared: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return shared;
  if (signal.aborted) return Promise.reject(new DOMException("The operation was aborted.", "AbortError"));

  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(new DOMException("The operation was aborted.", "AbortError"));
    signal.addEventListener("abort", abort, { once: true });
    shared.then(
      (value) => {
        signal.removeEventListener("abort", abort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", abort);
        reject(error);
      }
    );
  });
}

function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", auth = false, adminAuth = false, platformAdminAuth = false, query, signal } = options;
  const expectedSession=authConfig.getSession();
  if(options.expectedScope!==undefined&&options.expectedScope!==`${expectedSession?.user.space_id}:${expectedSession?.user.user_id}`)return Promise.reject(new DOMException('Account changed','AbortError'));
  if (method !== "GET") {
    return requestCore<T>(path, options).then((result) => {
      if (auth && path !== "/users/me/growth" && path !== '/square/statements/sync') {
        window.dispatchEvent(new CustomEvent("sermo:growth-refresh"));
      }
      return result;
    });
  }

  const sessionKey = auth ? authConfig.getSession()?.accessToken ?? "anonymous" : "";
  const adminSessionKey = adminAuth ? adminAuthConfig.getSession()?.accessToken ?? "anonymous" : "";
  const platformSessionKey = platformAdminAuth ? platformAdminAuthConfig.getSession()?.accessToken ?? "anonymous" : "";
  const requestKey = `${withQuery(path, query)}|auth:${sessionKey}|admin:${adminSessionKey}|platform:${platformSessionKey}`;
  let shared = getRequestsInFlight.get(requestKey) as Promise<T> | undefined;

  if (!shared) {
    shared = requestCore<T>(path, { ...options, signal: undefined }).finally(() => {
      getRequestsInFlight.delete(requestKey);
    });
    getRequestsInFlight.set(requestKey, shared);
  }

  return waitForSharedRequest(shared, signal).then(result=>{
    if(auth&&expectedSession)currentAccountSession(expectedSession);
    return result;
  });
}

const chronelleOrigins = new Set(["https://chronelle.jyonn.space", "https://chronelle.6-79.cn"]);

async function requestChronelleChatWrite<T>(path: string, body: unknown, expectedScope: string): Promise<T> {
  const { url, client_id, ticket } = await requestCore<{ url: string; client_id: string; ticket: string }>(path, {
    method: "POST", query: { transport: "direct" }, auth: true, body, expectedScope,
  });
  const destination = new URL(url);
  if (!chronelleOrigins.has(destination.origin) || destination.pathname !== "/api/oauth/chat-invitations/"
    || destination.username || destination.password || destination.search || destination.hash || !client_id || !ticket) {
    throw new ApiError("chronelle_unavailable", "CHRONELLE_CHAT_INVITATION", 503);
  }
  const session = authConfig.getSession();
  if (!session || expectedScope !== `${session.user.space_id}:${session.user.user_id}`) {
    throw new DOMException("Account changed", "AbortError");
  }
  const response = await fetch(destination, {
    method: "POST", credentials: "omit", cache: "no-store", redirect: "error",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ client_id, ticket }),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const bindingChanged = response.status === 401;
    const message = bindingChanged ? "binding_superseded" : typeof problem?.code === "string" ? problem.code : "chronelle_unavailable";
    throw new ApiError(message, "CHRONELLE_CHAT_INVITATION", bindingChanged ? 409 : response.status);
  }
  const result: T = await response.json();
  window.dispatchEvent(new CustomEvent("sermo:growth-refresh"));
  return result;
}

export interface LoginDevice {
  alias?:string;
  id: string;
  current: boolean;
  client: string;
  site: string;
  login_at: number | null;
  verified_at: number;
}

export const api = {
  club(scope:string){
    return request<import('./club').Club>('/activities/club/space',{auth:true,expectedScope:scope,cache:'no-store'});
  },
  actionInbox(scope:string){
    return request<{items:import('./library').InboxRow[]}>('/friends/inbox',{auth:true,expectedScope:scope});
  },
  respondInbox(scope:string,kind:string,id:number,accept:boolean){
    return request<unknown>(kind==='friend'?'/friends/requests/respond':'/chats/group/invite/respond',{
      auth:true,expectedScope:scope,method:'POST',query:kind==='friend'?{user_id:id}:{chat_id:id},body:{accept:accept?1:0}});
  },
  favorites(scope:string,before?:number){
    return request<{items:import('./library').Favorite[];before:number|null}>('/friends/favorites',
      {auth:true,expectedScope:scope,query:{before}});
  },
  savedPosts(scope:string){
    return request<{ids:number[]}>('/friends/favorites',{auth:true,expectedScope:scope,query:{posts:1}});
  },
  importPosts(scope:string,ids:number[]){
    return request<{ids:number[]}>('/friends/favorites',{auth:true,method:'POST',expectedScope:scope,body:{import_posts:ids}});
  },
  favorite(scope:string,source:'chat'|'post',id:number,fields:{note?:string;tags?:string[];excerpt?:{start:number;length:number};remove?:boolean;whole?:boolean}={}){
    return request<import('./library').Favorite>('/friends/favorites',{auth:true,method:'POST',expectedScope:scope,body:{source,id,...fields}});
  },
  together(scope:string,peer:number){
    return request<import('./library').Together>('/friends/together/'+peer+'?overview=1',{auth:true,expectedScope:scope});
  },
  chatStats(scope:string,peer:number,period:import('./library').StatsPeriod){
    return request<import('./library').ChatStats>('/friends/together/'+peer+'?stats='+period,{auth:true,expectedScope:scope});
  },
  writeMemory(scope:string,peer:number,body:Record<string,unknown>){
    return request<import('./library').Memory>('/friends/together/'+peer,{auth:true,method:'POST',body,expectedScope:scope});
  },
  issueAnonymousPersona(target: { chat_id: number; rotate?: 1 } | { statement_id: number }, expectedScope: string) {
    return request<import("../types").AnonymousPersonaLease>("/users/me/anonymous-identity", {
      method: "POST", auth: true, expectedScope, body: target,
    });
  },

  discardAnonymousPersona(token: string, expectedScope: string) {
    return request("/users/me/anonymous-identity", {
      method: "DELETE", auth: true, expectedScope, body: { anonymous_token: token },
    });
  },
  voiceStreamTicket(admin=false,signal?:AbortSignal) {
    return request<import('./liveTranscription').StreamGrant>(admin?'/spaces/admin/voice-stream-ticket':'/messages/voice-stream-ticket', {auth:!admin,adminAuth:admin,method:'POST',signal});
  },
  getVoiceCapability(chatId: number) {
    return request<import('./voiceCalls').VoiceCapability>('/chats/voice/capability', {auth:true,query:{chat_id:chatId}});
  },
  getCurrentVoiceCall(deviceId: string) {
    return request<{enabled:boolean;call:import('./voiceCalls').VoiceCall|null}>('/chats/voice/current', {auth:true,query:{device_id:deviceId}});
  },
  createVoiceCall(chatId: number, clientKey: string, deviceId: string) {
    return request<import('./voiceCalls').VoiceCall>('/chats/voice/calls', {auth:true,method:'POST',body:{chat_id:chatId,client_key:clientKey,device_id:deviceId}});
  },
  voiceAction(callId: string, action: 'accept'|'end'|'heartbeat', deviceId: string) {
    return request<import('./voiceCalls').VoiceCall>(`/chats/voice/calls/${encodeURIComponent(callId)}/${action}`, {auth:true,method:'POST',body:{device_id:deviceId}});
  },
  getVoiceMedia(callId: string, deviceId: string) {
    return request<{url:string;token:string}>(`/chats/voice/calls/${encodeURIComponent(callId)}/media`, {auth:true,method:'POST',body:{device_id:deviceId}});
  },
  getBirthday(signal?: AbortSignal) {
    return request<import('./birthdayTypes').BirthdayStatus>('/users/me/birthday', {auth:true, signal});
  },
  setBirthday(month:number, day:number) {
    return request<import('./birthdayTypes').BirthdayStatus>('/users/me/birthday', {auth:true, method:'POST', body:{month,day}});
  },
  acknowledgeBirthday() {
    return request<import('./birthdayTypes').BirthdayStatus>('/users/me/birthday/seen', {auth:true,method:'POST',body:{}});
  },
  getBirthdayLetters(signal?:AbortSignal) {
    return request<import('./birthdayTypes').BirthdayEnvelope[]>('/users/me/birthday/letters',{auth:true,signal});
  },
  openBirthdayLetter(id:number, signal?:AbortSignal) {
    return request<import('./birthdayTypes').BirthdayEnvelope & {body:string}>(`/users/me/birthday/letters/${id}/open`,{auth:true,method:'POST',body:{},signal});
  },
  getBirthdayLetterDraft(userId:number, platform:boolean, signal?:AbortSignal) {
    return request<import('./birthdayTypes').BirthdayLetterDraft>(platform?`/platform-admin/members/${userId}/birthday-letter`:`/spaces/admin/users/${userId}/birthday-letter`,{platformAdminAuth:platform,adminAuth:!platform,signal});
  },
  saveBirthdayLetterDraft(userId:number, platform:boolean, body:{birthday_year:number;title:string;body:string}) {
    return request<import('./birthdayTypes').BirthdayLetterDraft>(platform?`/platform-admin/members/${userId}/birthday-letter`:`/spaces/admin/users/${userId}/birthday-letter`,{platformAdminAuth:platform,adminAuth:!platform,method:'POST',body});
  },
  getMonifaOtp(url:string,signal?:AbortSignal,expectedScope?:string){return request<import('./monifa').MonifaOtp>('/messages/monifa-otp',{method:'POST',body:{text:url},auth:true,signal,expectedScope})},
  getResourceCollection(slug: string, signal?: AbortSignal) {
    return request<import('../types').ResourceCollectionDTO>(`/resources/collections/${encodeURIComponent(slug)}`, { signal });
  },
  getPlatformResources() {
    return request<import('../types').ResourceCollectionDTO[]>('/platform-admin/resources', { platformAdminAuth: true });
  },
  savePlatformCollection(value: Pick<import('../types').ResourceCollectionDTO, 'slug' | 'title' | 'title_en' | 'version' | 'category' | 'published'>) {
    return request<import('../types').ResourceCollectionDTO>('/platform-admin/resources', { method:'POST', platformAdminAuth:true, body:value });
  },
  savePlatformResource(id: number, value: { title?:string; title_en?:string; enabled?:boolean; position?:number }) {
    return request<import('../types').ManagedResourceDTO>(`/platform-admin/resources/${id}`, { method:'POST', platformAdminAuth:true, body:value });
  },
  async uploadPlatformResource(file: File, collection: string, slug: string, title: string, titleEn: string) {
    const body = new FormData();
    body.append('file', file); body.append('collection', collection); body.append('slug', slug); body.append('title', title); body.append('title_en', titleEn);
    const token = platformAdminAuthConfig.getSession()?.accessToken;
    const response = await fetch(`${API_BASE_URL}/platform-admin/resources/upload`, { method:'POST', headers:token ? { Authorization:`Bearer ${token}` } : {}, body });
    return parseEnvelope<import('../types').ManagedResourceDTO>(response);
  },
  ...createResearchApi(request),
  chronelleProfile(userId:number,params:URLSearchParams,signal?:AbortSignal) { return request<import('./chronelleProfile').ChronelleProfileDTO>(`/users/${userId}/chronelle/calendar?${params}`,{auth:true,signal}); },
  chronelleFriendInviteAvailability(userId: number, signal?: AbortSignal) {
    return request<{ available: boolean }>(`/users/${userId}/chronelle/invitations`, { auth: true, signal });
  },
  chronelleFriendInviteOptions(userId: number, signal?: AbortSignal) {
    return request<import('./chronelleProfile').ChronelleFriendInviteOptions>(`/users/${userId}/chronelle/invitations?options=1`, { auth: true, signal });
  },
  sendChronelleFriendInvite(userId: number, body: import('./chronelleProfile').ChronelleFriendInviteDraft, expectedScope: string) {
    return requestChronelleChatWrite<{ id: string; message_id: number }>(`/users/${userId}/chronelle/invitations`, body, expectedScope);
  },
  chronelleChatInvitation(messageId: number, expectedScope: string, signal?: AbortSignal) {
    return request<import('./chronelleProfile').ChronelleChatInvitationDetails>(`/users/chronelle/invitations/${messageId}`, { auth: true, expectedScope, signal });
  },
  respondToChronelleChatInvitation(messageId: number, body: import('./chronelleProfile').ChronelleChatInvitationResponse, expectedScope: string) {
    return requestChronelleChatWrite<import('./chronelleProfile').ChronelleChatInvitationDetails>(`/users/chronelle/invitations/${messageId}`, body, expectedScope);
  },
  chronelleOpenInvitationOptions(chatId: number, expectedScope: string, signal?: AbortSignal) {
    return request<import('./chronelleProfile').ChronelleFriendInviteOptions>(`/users/chronelle/open-invitations/chats/${chatId}`, { auth: true, expectedScope, signal });
  },
  sendChronelleOpenInvitation(chatId: number, body: import('./chronelleProfile').ChronelleFriendInviteDraft, expectedScope: string) {
    return requestChronelleChatWrite<{ id: string; message_id: number }>(`/users/chronelle/open-invitations/chats/${chatId}`, body, expectedScope);
  },
  chronelleOpenInvitation(messageId: number, expectedScope: string, signal?: AbortSignal) {
    return request<import('./chronelleProfile').ChronelleOpenInvitationDetails>(`/users/chronelle/open-invitations/${messageId}`, { auth: true, expectedScope, signal });
  },
  joinChronelleOpenInvitation(messageId: number, body: import('./chronelleProfile').ChronelleOpenInvitationSignup, expectedScope: string) {
    return requestChronelleChatWrite<import('./chronelleProfile').ChronelleOpenInvitationDetails>(`/users/chronelle/open-invitations/${messageId}`, body, expectedScope);
  },
  chronelleAccount(action?:string,confirmed?:boolean,callback?:{code?:string;state:string;error?:string}, options?: {signal?: AbortSignal; scope?: string}) { return request<{status:string;authorize_url?:string;rebind_required?:boolean;permissions_review_required?:boolean}>('/users/me/chronelle/account',{auth:true,signal:options?.signal,expectedScope:options?.scope,...(action?{method:'POST',body:{action,confirmed,...callback}}:{})}); },
  authorizeChronelle(context: { entry: "menu" | "profile" } | { entry: "research"; project: number; onboarding: boolean } | { entry: "activity"; activity: string; page: "menu" | "square" } | { entry: "chat"; chat: number; invitation?: number }) {
    return request<{ authorize_url: string }>("/users/me/chronelle/account", {
      auth: true, method: "POST", body: { action: "authorize", confirmed: true, ...context },
    });
  },
  pockloConnection(body?: { action: "connect"; origin: string; path: string } | { action: "disconnect" }) {
    return request<{ status?: string; authorize_url?: string }>("/users/me/pocklo", { auth: true, responseFormat: "oauth", ...(body ? { method: "POST", body } : {}) });
  },
  dropConnection(body?: {action:'connect';origin:string;path:string}|{action:'disconnect'}) {
    return request<{status?:string;authorize_url?:string;client_id?:string}>('/users/me/drop',{auth:true,responseFormat:'oauth',...(body?{method:'POST',body}:{})});
  },
  dropDiaryPreview(url:string,signal:AbortSignal,expectedScope?:string){
    return request<import('./dropDiary').DropDiaryPreview>('/users/drop/preview',{auth:true,responseFormat:'oauth',method:'POST',body:{url},signal,expectedScope});
  },
  dropDiaryDetails(url:string,signal:AbortSignal,expectedScope?:string){
    return request<import('./dropDiary').DropDiaryPreview>('/users/drop/diary',{auth:true,responseFormat:'oauth',method:'POST',body:{url},signal,expectedScope});
  },
  dropDiaryAudio(url:string,recordingId:string,signal:AbortSignal){
    return request<{status:'ready'|'gone'|'error';url?:string;expires_in?:number}>('/users/drop/audio',{auth:true,responseFormat:'oauth',method:'POST',body:{url,recording_id:recordingId},signal});
  },
  dropEntries(query:string,offset:number,signal:AbortSignal){
    return request<{entries:unknown[];allowed_fields:string[];has_more:boolean;next_offset:number|null}>('/users/me/drop/entries',{auth:true,responseFormat:'oauth',query:{q:query,offset},signal});
  },
  dropShare(entryIds:string[],fields:string[],expiresIn:number,operationId:string,signal:AbortSignal){
    return request<import('./dropPicker').DropShare>('/users/me/drop/shares',{auth:true,responseFormat:'oauth',method:'POST',body:{entry_ids:entryIds,fields,expires_in:expiresIn,operation_id:operationId},signal});
  },
  pockloFiles(id: string, offset: number, signal: AbortSignal, search: string) {
    return request<import("../components/PockloDrawer").PockloFolder>("/users/me/pocklo/files" + (id ? "/" + encodeURIComponent(id) : ""), { auth: true, responseFormat: "oauth", query: search ? { q: search } : { offset }, signal });
  },
  pockloShare(id: string, operationId: string, signal: AbortSignal) {
    return request<import('./pockloPicker').PockloSelection>("/users/me/pocklo/shares", { auth: true, responseFormat: "oauth", method: "POST",
      body: { resource_id: id, operation_id: operationId }, signal });
  },
  stillfolioConnection(body?: { action: "connect"; origin: string; path: string } | { action: "disconnect" }) {
    return request<{ status?: string; authorize_url?: string }>("/users/me/stillfolio", {
      auth: true, responseFormat: "oauth", ...(body ? { method: "POST", body } : {}),
    });
  },
  stillfolioAlbums(offset: number, signal: AbortSignal) {
    return request<{ albums: StillfolioAlbum[]; next_offset: number | null }>("/users/me/stillfolio/albums", {
      auth: true, responseFormat: "oauth", query: { offset }, signal,
    });
  },
  stillfolioShare(albumId: string, operationId: string, signal: AbortSignal) {
    return request<{ url: string }>("/users/me/stillfolio/shares", {
      auth: true, responseFormat: "oauth", method: "POST", body: { album_id: albumId, operation_id: operationId }, signal,
    });
  },
  chronellePermissions(signal?:AbortSignal) {return request<import('./chronellePermissions').ChronellePermissionsSetup>('/users/me/chronelle/permissions',{auth:true,signal});},
  saveChronellePermissions(audiences:import('./chronellePermissions').CalendarPermissions, detail_fields?:import('./chronellePermissions').CalendarDetailFields) {return request<{status:string;rebind_required:boolean}>('/users/me/chronelle/permissions',{auth:true,method:'POST',body:{audiences,detail_fields}});},
  chronelleFriendExceptions(signal?: AbortSignal) {
    return request<{ friends: import('./chronellePermissions').ChronelleFriendException[] }>('/users/me/chronelle/permissions/friends', { auth: true, signal });
  },
  chronelleFriendSharing(friendId: number, signal?: AbortSignal) {
    return request<import('./chronellePermissions').ChronelleFriendSharing>(`/users/me/chronelle/permissions/friends/${friendId}`, { auth: true, signal });
  },
  saveChronelleFriendSharing(friendId: number, policy: import('./chronellePermissions').FriendCalendarPolicy) {
    return request<{ status: string; rebind_required: boolean }>(`/users/me/chronelle/permissions/friends/${friendId}`, {
      auth: true, method: 'POST', body: { policy },
    });
  },
  getOAuthMetadata(query: Record<string, string>) {
    return request<import("./oauthClients").OAuthClientMetadata>("/users/oauth/metadata", { query, responseFormat: "oauth" });
  },
  getOAuthEligibility(signal?: AbortSignal) {
    return request<{ eligible: boolean; missing_verifications: ("email" | "phone")[]; verification_path: string; space_admin: boolean }>("/users/oauth/eligibility", { auth: true, signal, responseFormat: "oauth" });
  },
  getOAuthApplications(platform = false) {
    return request<{ applications: import("./oauthClients").OAuthApplication[]; scope_catalog?: import("./oauthScopes").OAuthScopeCatalogEntry[] }>(platform ? "/platform-admin/oauth/applications" : "/users/oauth/applications", { auth: !platform, platformAdminAuth: platform, responseFormat: "oauth" });
  },
  saveOAuthApplication(platform: boolean, id: number | null, body: Record<string, unknown>) {
    const base = platform ? "/platform-admin/oauth/applications" : "/users/oauth/applications";
    return request<import("./oauthClients").OAuthApplication>(id === null ? base : `${base}/${id}`, { method: "POST", auth: !platform, platformAdminAuth: platform, body, responseFormat: "oauth" });
  },
  cancelOAuthRequest(requestId: string) {
    return request<{ cancelled: boolean }>("/users/oauth/requests/cancel", { method: "POST", body: { request_id: requestId }, responseFormat: "oauth" });
  },
  authorizeExternalApp(payload: { request_id: string } | {
    client_id: string;
    redirect_uri: string;
    scope: string;
    state: string;
    code_challenge: string;
    code_challenge_method: "S256";
    response_type: "code";
  }) {
    return request<{ redirect_uri: string }>("/users/oauth/authorize", { method: "POST", auth: true, body: payload, responseFormat: "oauth" });
  },
  getSpaceBySlug(slug: string, signal?: AbortSignal) {
    return request<SpaceDTO>("/spaces/lookup", {
      query: { slug },
      signal,
    });
  },

  postSpaceEmailCode(payload: { slug?: string; email?: string }) {
    return request<SpaceEmailCodeDTO>("/spaces/email-code", {
      method: "POST",
      body: payload,
    });
  },

  createSpace(payload: { name: string; slug: string; email: string; code: string; language: SupportedLanguage }) {
    return request<{ space: SpaceDTO; auth: SpaceAuthDTO }>("/spaces/", {
      method: "POST",
      body: payload,
    });
  },

  loginSpace(payload: { slug: string; email?: string; code: string }) {
    return request<{ space: SpaceDTO; auth: SpaceAuthDTO }>("/spaces/login", {
      method: "POST",
      body: payload,
    });
  },

  joinSpace(payload: { slug: string; name: string; password?: string; language: SupportedLanguage; new_user_intent?: "check" | "create"; invite_code?: string; join_receipt?: string }) {
    return request<JoinResponseDTO>("/spaces/join", {
      method: "POST",
      body: payload,
    });
  },

  applyToSpace(payload: { slug: string; name: string; note: string; receipt: string }) {
    return request<SpaceJoinReceipt>("/spaces/join/applications", { method: "POST", body: payload });
  },

  getSpaceJoinApplication(slug: string, receipt: string, signal?: AbortSignal) {
    return request<SpaceJoinReceipt>("/spaces/join/applications/status", { method: "POST", body: { slug, receipt }, signal });
  },

  getAdminAdmission(signal?: AbortSignal) {
    return request<SpaceAdmissionSettings>("/spaces/admin/admission", { adminAuth: true, signal });
  },

  updateAdminAdmission(mode: SpaceJoinMode, rotate = false) {
    return request<SpaceAdmissionSettings>("/spaces/admin/admission", { adminAuth: true, method: "POST", body: { mode, rotate: rotate ? 1 : 0 } });
  },

  getAdminJoinApplications(status: "pending" | "reviewed", before?: number, signal?: AbortSignal) {
    return request<{ items: SpaceJoinApplication[]; next_before: number | null }>("/spaces/admin/admission/applications", { adminAuth: true, query: { status, before }, signal });
  },

  reviewAdminJoinApplication(id: number, decision: "approve" | "reject") {
    return request<SpaceJoinApplication>(`/spaces/admin/admission/applications/${id}`, { adminAuth: true, method: "POST", body: { decision } });
  },

  lookupPasswordRecovery(payload: { slug: string; name: string }) {
    return request<{ channels: Array<{ channel: number; type: "email" | "sms"; masked: string }> }>("/users/password-recovery/lookup", {
      method: "POST",
      body: payload,
    });
  },

  sendPasswordRecoveryCode(payload: { slug: string; name: string; channel: number }) {
    return request<{ challenge_id: number; expires_in: number }>("/users/password-recovery/code", {
      method: "POST",
      body: payload,
    });
  },

  verifyPasswordRecoveryCode(payload: { challenge_id: number; code: string }) {
    return request<{ reset_token: string; expires_in: number }>("/users/password-recovery/verify", {
      method: "POST",
      body: payload,
    });
  },

  resetRecoveredPassword(payload: { reset_token: string; new_password: string }) {
    return request<Record<string, never>>("/users/password-recovery/reset", {
      method: "POST",
      body: payload,
    });
  },

  getSpaceMe(signal?: AbortSignal) {
    return request<SpaceDTO>("/spaces/me", { auth: true, signal });
  },

  getAnnualRecap(expectedScope: string, signal?: AbortSignal) {
    return request<import("./annualRecap").AnnualRecapData>("/spaces/annual-recap", {
      auth: true, expectedScope, signal, cache: "no-store",
    });
  },

  shareLetterPage(peer: number, page: string, expectedScope: string) {
    return request<{key: string}>(`/spaces/annual-recap/share/${peer}/${page}`, {method: "POST", auth: true, expectedScope});
  },

  getLetterPage(key: string, expectedScope: string, signal: AbortSignal) {
    return request<import("./annualRecap").SharedLetter>(`/spaces/annual-recap/page/${key}`, {
      auth: true, expectedScope, signal, cache: "no-store",
    });
  },

  getAdminDashboard(signal?: AbortSignal) {
    return request<SpaceAdminDashboardDTO>("/spaces/admin/dashboard", {
      adminAuth: true,
      signal,
    });
  },

  addSpaceOperator(userId: number) {
    return request<import("../types").SpaceOperatorDTO>("/spaces/admin/operators", { method: "POST", adminAuth: true, body: { user_id: userId } });
  },

  removeSpaceOperator(userId: number) {
    return request<Record<string, never>>("/spaces/admin/operators", { method: "DELETE", adminAuth: true, query: { user_id: userId } });
  },

  getAdminActivities(signal?: AbortSignal) {
    return request<AdminActivityDTO[]>("/activities/admin", {
      adminAuth: true,
      signal,
    });
  },

  claimAdminActivity(key: string) {
    return request<AdminActivityDTO[]>(`/activities/admin/${key}/claim`, {
      method: "POST",
      adminAuth: true,
    });
  },
  requestActivityRerun(key: string, action: "apply" | "claim") {
    return request<AdminActivityDTO[]>(`/activities/admin/${key}/rerun/${action}`, { adminAuth: true, method: "POST" });
  },

  createAdminSessionFromOfficialAccount() {
    return request<{ space: SpaceDTO; auth: SpaceAuthDTO }>("/spaces/admin/session", {
      method: "POST",
      auth: true,
    });
  },

  updateAdminSettings(payload: { name: string; group_square_enabled: 0 | 1; chat_enabled: 0 | 1; space_group_enabled: 0 | 1; square_free_post_enabled: 0 | 1; submission_enabled: 0 | 1; research_enabled?:0|1; qixi_theme_enabled?:0|1; christmas_theme_enabled?:0|1; annual_recap_enabled?:0|1; square_explore_enabled: 0 | 1; qq_binding_enabled: 0 | 1; oauth_developer_enabled?: 0 | 1; unverified_group_policy?: 0 | 1 | 2; member_limit: number | null; level_names: string[] }) {
    return request<SpaceDTO>("/spaces/admin/settings", {
      method: "POST",
      adminAuth: true,
      body: payload,
    });
  },

  sendAdminPhoneCode(phone: string) {
    return request<{ expires_in: number }>("/spaces/admin/phone/code", {
      method: "POST", adminAuth: true, body: { phone },
    });
  },

  verifyAdminPhone(phone: string, code: string) {
    return request<SpaceDTO>("/spaces/admin/phone/verify", {
      method: "POST", adminAuth: true, body: { phone, code },
    });
  },

  createSpaceIdentityUpload(file_name: string, content_type: string) {
    return request<import("../types").SpaceIdentityUploadDTO>("/spaces/admin/identity/upload", {
      method: "POST", adminAuth: true, body: { file_name, content_type },
    });
  },

  submitSpaceIdentity(key: string) {
    return request<SpaceDTO>("/spaces/admin/identity/submit", {
      method: "POST", adminAuth: true, body: { key },
    });
  },

  claimGrowthEvent(event: "install_webapp" | "plaza_friend") {
    return request<{ awarded: number; growth: UserGrowthDTO; resource_inventory: UserResourceInventoryDTO[] }>("/users/me/growth-events", {
      method: "POST",
      auth: true,
      body: { event },
    });
  },

  createOfficialLoginTicket() {
    return request<OfficialLoginTicketDTO>("/spaces/admin/official-login-ticket", {
      method: "POST",
      adminAuth: true,
    });
  },

  getAdminUsers(params: { q?: string; online?: 0 | 1; limit?: number; offset?: number }, signal?: AbortSignal) {
    return request<AdminMemberDTO[]>("/spaces/admin/users", {
      adminAuth: true,
      query: params,
      signal,
    });
  },

  getAdminSquareStatements(params: { before?: number; limit?: number }, signal?: AbortSignal) {
    return request<SquareStatementDTO[]>("/square/admin/statements", {
      adminAuth: true,
      query: params,
      signal,
    });
  },

  getAdminSquareMutes(signal?: AbortSignal) {
    return request<SquareMuteDTO[]>("/square/admin/mutes", { adminAuth: true, signal });
  },

  setAdminSquareMute(userId: number, duration: string, reason: string) {
    return request<SquareMuteDTO>("/square/admin/mutes", {
      method: "POST",
      adminAuth: true,
      body: { user_id: userId, duration, reason },
    });
  },

  removeAdminSquareMute(userId: number) {
    return request<{ user_id: number; muted: boolean }>("/square/admin/mutes", {
      method: "DELETE",
      adminAuth: true,
      query: { user_id: userId },
    });
  },

  broadcastAdminMessage(payload: { content: string; type: number; broadcast_id: string; live_transcript_receipt?:string }) {
    return request<SpaceAdminBroadcastResultDTO>("/spaces/admin/broadcast", {
      method: "POST",
      adminAuth: true,
      body: payload,
    });
  },

  createAdminBroadcastUpload(kind: MessageMediaKind, file_name: string, content_type?: string) {
    return request<MessageUploadDTO>("/spaces/admin/broadcast/upload", {
      method: "POST",
      adminAuth: true,
      body: { kind, file_name, content_type },
    });
  },

  removeAdminUser(user_id: number) {
    return request<Record<string, never>>("/spaces/admin/users/remove", {
      method: "DELETE",
      adminAuth: true,
      query: { user_id },
    });
  },

  setAdminGlobalChatMute(userId: number, duration: import("../types").ChatMuteDuration) {
    return request<import("../types").ChatMuteState & { user_id: number }>("/spaces/admin/users/chat-mute", {
      method: "POST",
      adminAuth: true,
      body: { user_id: userId, duration },
    });
  },

  removeAdminGlobalChatMute(userId: number) {
    return request<import("../types").ChatMuteState & { user_id: number }>("/spaces/admin/users/chat-mute", {
      method: "DELETE",
      adminAuth: true,
      query: { user_id: userId },
    });
  },

  exchangeOfficialLoginTicket(token: string) {
    return request<JoinResponseDTO>("/spaces/official-login/exchange", {
      method: "POST",
      body: { token },
    });
  },

  updateUserName(name: string) {
    return request<UserMeDTO>("/users/me/name", {
      method: "POST",
      auth: true,
      body: { name },
    });
  },

  updateUserSignature(signature:string) {
    return request<UserMeDTO>('/users/me/signature',{method:'POST',auth:true,retryOn401:false,body:{signature}});
  },

  deleteAccount(payload: { password?: string; name_confirmation?: string; expected_grace_days: number }, expectedScope: string) {
    return request<{ deletion_due_at?: number; deletion_grace_days?: number } | null>("/users/me", {
      method: "DELETE",
      auth: true,
      expectedScope,
      retryOn401: false,
      body: payload,
    });
  },

  getSpaceUsers(params: { q?: string; online?: 0 | 1; limit?: number; offset?: number }, signal?: AbortSignal) {
    return request<UserDTO[]>("/spaces/users", { auth: true, query: params, signal });
  },

  getOnlineUsers(params: { q?: string; limit?: number; offset?: number }, signal?: AbortSignal) {
    return request<UserDTO[]>("/spaces/users/online", { auth: true, query: params, signal });
  },

  heartbeat(signal?: AbortSignal) {
    return withRequestDeadline(8_000, deadline => request<{ chat_date_magic?: ChatDateMagicWindow[] }>(
      "/users/heartbeat", { auth: true, method: "POST", query: { chat_date_magic: 1, gaming: 0 }, signal: deadline },
    ), signal);
  },

  loginDevices(expectedScope: string, signal: AbortSignal) {
    return request<LoginDevice[]>("/users/me/login-devices", {auth: true, expectedScope, signal, cache: "no-store"});
  },

  removeLoginDevice(id: string, expectedScope: string) {
    return request("/users/me/login-devices/" + encodeURIComponent(id), {method: "DELETE", auth: true, expectedScope});
  },
  removeOtherDevices(expectedScope:string){
    return request('/users/me/login-devices',{method:'DELETE',auth:true,expectedScope});
  },
  renameLogin(expectedScope:string,id:string,alias:string){
    return request('/users/me/login-devices',{method:'POST',auth:true,expectedScope,body:{id,alias}});
  },
  quietHours(expectedScope:string,body?:import('./routine').Hours|{enabled:false}){
    return request<{quiet:Partial<import('./routine').Hours>}>('/users/me/quiet-hours',
      {method:body?'POST':'GET',auth:true,expectedScope,body,cache:'no-store'});
  },

  logout(refresh: string, renewalId?: string) {
    return withRequestDeadline(6_000, signal => request<Record<string, never>>("/users/logout", {
      method: "POST",
      body: { refresh, renewal_id: renewalId },
      signal,
    }));
  },

  getChats(signal?: AbortSignal, purpose: "normal" | "submission" = "normal", role?: "author" | "reviewer") {
    const observeFrames = beginAvatarFrameUpdate();
    const viewer = authConfig.getSession();
    const publish = viewer && purpose === "normal" ? beginChatActivities(viewer.user.space_id, viewer.user.user_id) : null;
    return request<ChatDTO[] | CompactChatList>("/chats/", {
      auth: true, cache: "no-store", signal,
      query: { format: "compact-v1", ...(purpose === "submission" ? { purpose, ...(role ? { role } : {}) } : { self_activities: 1 }) },
    }).then(payload => {
      const rows = decodeChatList(payload);
      const active = authConfig.getSession();
      if (!signal?.aborted && viewer && active && sameSessionAccount(viewer, active)) {
        publish?.(rows, Array.isArray(payload) ? undefined : payload.self_activities);
      }
      return observeFrames(rows);
    });
  },

  getSubmissionRecipients(signal?: AbortSignal) {
    return request<import("../types").SubmissionRecipientDTO[]>("/chats/submissions/recipients", { auth: true, signal });
  },

  startSubmission(payload: { peer_user_id: number; title: string; client_draft_id: string; content: string; client_message_id: string }) {
    return request<{ chat: ChatDTO; message: ChatMessageDTO }>("/chats/submissions/start", {
      method: "POST",
      auth: true,
      body: { ...payload, type: 0, resource_id: null },
    });
  },

  submitSubmission(chat_id: number) {
    return request<ChatDTO>("/chats/submissions/submit", { method: "POST", auth: true, query: { chat_id } });
  },

  reviewSubmission(chat_id: number, action: "revision" | "terminate" | "ready") {
    return request<ChatDTO>("/chats/submissions/status", { method: "POST", auth: true, query: { chat_id }, body: { action } });
  },

  withdrawSubmission(chat_id: number) {
    return request<ChatDTO>("/chats/submissions/withdraw", { method: "POST", auth: true, query: { chat_id } });
  },

  deleteSubmission(chat_id: number) {
    return request<void>("/chats/submissions/delete", { method: "DELETE", auth: true, query: { chat_id } });
  },

  getSubmissionInvites(chat_id: number, signal?: AbortSignal) {
    return request<import("../types").SubmissionInviteDTO[]>("/chats/submissions/invites", { auth: true, query: { chat_id }, signal });
  },

  inviteSubmissionMember(chat_id: number, user_id: number, role: "author" | "reviewer") {
    return request<import("../types").SubmissionInviteSendDTO>("/chats/submissions/invites", { method: "POST", auth: true, query: { chat_id }, body: { user_id, role } });
  },

  getSubmissionInvite(invite_id: number, signal?: AbortSignal) {
    return request<import("../types").SubmissionInviteDTO>("/chats/submissions/invite", { auth: true, query: { invite_id }, signal });
  },

  acceptSubmissionInvite(invite_id: number) {
    return request<import("../types").SubmissionInviteAcceptDTO>("/chats/submissions/invite", { method: "POST", auth: true, query: { invite_id } });
  },

  createDirectChat(peer_user_id: number, expectedScope?: string) {
    return request<ChatDTO>("/chats/direct", {
      expectedScope,
      method: "POST",
      auth: true,
      body: { peer_user_id },
    });
  },

  createGroupChat(users: number[], title?: string) {
    return request<ChatDTO>("/chats/group", {
      method: "POST",
      auth: true,
      body: { users, title: title?.trim() || undefined },
    });
  },

  renameGroupChat(chat_id: number, title: string) {
    return request<ChatDTO>("/chats/group/name", {
      method: "POST",
      auth: true,
      query: { chat_id },
      body: { title },
    });
  },

  updateGroupBackground(chat_id: number, background_theme: Exclude<import("../types").ChatBackgroundTheme, "custom"> | "") {
    return request<ChatDTO>("/chats/group/background", {
      method: "POST",
      auth: true,
      query: { chat_id },
      body: { background_theme },
    });
  },

  addGroupMembers(chat_id: number, users: number[]) {
    return request<ChatDTO>("/chats/group/members", {
      method: "POST",
      auth: true,
      query: { chat_id },
      body: { users },
    });
  },

  removeGroupMembers(chat_id: number, users: number[]) {
    return request<ChatDTO>("/chats/group/members", {
      method: "DELETE",
      auth: true,
      query: { chat_id },
      body: { users },
    });
  },

  transferGroupOwner(chat_id: number, user_id: number) {
    return request<ChatDTO>("/chats/group/owner", {
      method: "POST",
      auth: true,
      query: { chat_id },
      body: { user_id },
    });
  },

  muteGroupMember(chat_id: number, user_id: number, duration: import("../types").ChatMuteDuration) {
    return request<ChatDTO>("/chats/group/mutes", {
      method: "POST",
      auth: true,
      query: { chat_id },
      body: { user_id, duration },
    });
  },

  unmuteGroupMember(chat_id: number, user_id: number) {
    return request<ChatDTO>("/chats/group/mutes", {
      method: "DELETE",
      auth: true,
      query: { chat_id, user_id },
    });
  },

  deleteGroupChat(chat_id: number) {
    return request<Record<string, never>>("/chats/group", {
      method: "DELETE",
      auth: true,
      query: { chat_id },
    });
  },

  leaveGroupChat(chat_id: number) {
    return request<Record<string, never>>("/chats/group/leave", {
      method: "POST",
      auth: true,
      query: { chat_id },
    });
  },

  organize(scope:string,ids:number[],action:string,value:unknown,through:Record<number,number>){
    return request<{items:Array<ChatSyncStateDTO & {organizer?:import('../types').Organization;pinned?:boolean}>}>(
      '/chats/organizer',{method:'POST',auth:true,expectedScope:scope,body:{ids,action,value,through}});
  },
  markChatRead(chat_id: number, through: number, signal?: AbortSignal, expectedScope?: string) {
    return request<ChatSyncStateDTO>("/chats/read", {
      method: "POST",
      auth: true,
      query: { chat_id, through },
      expectedScope,
      signal,
    });
  },

  updateChatPreference(chat_id: number, payload: { pinned?: 0 | 1; online_reminder_enabled?: 0 | 1; statement_reminder_enabled?: 0 | 1; notifications_muted?: 0 | 1; unread_badge_muted?: 0 | 1; use_personal_background?: 0 | 1 }) {
    return request<ChatPreferenceDTO>("/chats/preference", {
      method: "POST",
      auth: true,
      query: { chat_id },
      body: payload,
    });
  },

  getMessages(params: { chat_id: number; limit: number; before?: number; after?: number }, signal?: AbortSignal) {
    return request<ChatMessageDTO[] | CompactPayload>("/messages/", {
      auth: true,
      query: { ...params, format: "compact-v1" },
      signal,
    }).then((payload) => rememberAvatarFrames(decodeCompact<ChatMessageDTO[]>(payload, "messages")));
  },

  getCopySuggestions(chat_id: number, signal?: AbortSignal) {
    return request<{items: import("./groupCopy").CopySuggestion[]}>("/messages/copies", {auth:true, query:{chat_id}, signal});
  },

  recordMessageCopies(chat_id: number, message_ids: number[]) {
    return request<{message_ids:number[]}>("/messages/copies", {method:"POST",auth:true,query:{chat_id},body:{message_ids}});
  },

  searchMessages(params: { chat_id: number; limit: number; keyword?: string; type?: number; before?: number }, signal?: AbortSignal) {
    return request<MessageSearchResponseDTO>("/messages/search", {
      auth: true,
      query: params,
      signal,
    });
  },

  getManagedHistory(params: import("./historyManagement").HistoryFilters & { before?: number }, signal?: AbortSignal) {
    return request<import("../types").HistoryManagementPageDTO>("/messages/history", { auth: true, query: { ...params }, signal });
  },

  manageHistory(filters: import("./historyManagement").HistoryFilters, action: "preview" | "delete" | "retain" | "release", message_ids: number[] = []) {
    return request<import("../types").HistoryManagementResultDTO>("/messages/history", { method: "POST", auth: true, body: { ...filters, action, message_ids } });
  },

  getMessageSearchCalendar(chat_id: number, year: number, month: number, signal?: AbortSignal) {
    return request<import("../types").MessageSearchCalendarDTO>("/messages/search/calendar", {
      auth: true,
      query: { chat_id, year, month },
      signal,
    });
  },

  getPinnedMessages(chat_id: number, signal?: AbortSignal) {
    return request<PinnedMessageDTO[]>("/messages/pins", {
      auth: true,
      query: { chat_id },
      signal,
    });
  },

  pinMessage(message_id: number) {
    return request<PinnedMessageDTO>("/messages/pins", {
      method: "POST",
      auth: true,
      query: { message_id },
    });
  },

  unpinMessage(message_id: number) {
    return request<Record<string, never>>("/messages/pins", {
      method: "DELETE",
      auth: true,
      query: { message_id },
    });
  },

  getMessageEventsSync(params: { after: number; limit: number }, signal?: AbortSignal) {
    return request<MessageEventSyncResponseDTO>("/messages/sync-v2", {
      auth: true,
      query: params,
      signal,
    });
  },

  getMessageEventsSyncBaseline(signal?: AbortSignal) {
    return request<MessageEventSyncBaselineDTO>("/messages/sync-v2/baseline", {
      auth: true,
      signal,
    });
  },

  getUserStateEventsSync(params: { after: number; limit: number }, signal?: AbortSignal) {
    return request<UserStateEventSyncResponseDTO>("/users/me/state-events", {
      auth: true,
      query: params,
      signal,
    });
  },

  getUserStateEventsSyncBaseline(signal?: AbortSignal) {
    return request<UserStateEventSyncBaselineDTO>("/users/me/state-events/baseline", {
      auth: true,
      signal,
    });
  },

  getChatQuickActions(scope: string) {
    return request<import('./chatQuickActionSync').ShortcutSnapshot>('/users/me/chat-quick-actions', {auth:true, expectedScope:scope});
  },
  friendActivities(userId: number, expectedScope: string, signal: AbortSignal) {
    return withRequestDeadline(8_000, deadline => request<import("../types").FriendActivities>(
      `/users/${userId}/presence/activities`, {auth: true, expectedScope, signal: deadline, cache: "no-store"},
    ), signal);
  },

  setListening(expectedScope: string, playback_id: string, track: Pick<import("../types").MusicProviderDataDTO,
    "provider" | "song_id" | "title" | "artists" | "canonical_url" | "share_url" | "cover_url"> | null) {
    return withRequestDeadline(8_000, signal => request("/users/me/presence/music", {
      auth: true, expectedScope, method: "POST", body: {playback_id, track}, signal, cache: "no-store",
    }));
  },

  getInterfacePreferences(scope: string, signal?: AbortSignal) {
    return request<import('./interfacePreferences').InterfacePreferencesSnapshot>('/users/me/interface-preferences', {
      auth: true, expectedScope: scope, cache: 'no-store', signal,
    });
  },
  refreshAutomaticPresence(scope: string, signal?: AbortSignal) {
    return request<{
      presence_status: import('../types').PublicPresence;
      preferences?: import('./interfacePreferences').InterfacePreferencesSnapshot;
    }>('/users/me/presence/refresh', {
      auth: true, expectedScope: scope, method: 'POST', signal,
    });
  },
  saveInterfacePreferences(scope: string, body: {patch: import('./interfacePreferences').InterfacePreferences} | {migrate: import('./interfacePreferences').InterfacePreferences}, signal?: AbortSignal) {
    return request<import('./interfacePreferences').InterfacePreferencesSnapshot>('/users/me/interface-preferences', {
      auth: true, expectedScope: scope, method: 'POST', body, signal,
    });
  },
  saveChatQuickActions(scope: string, body: unknown) {
    return request<import('./chatQuickActionSync').ShortcutSnapshot>('/users/me/chat-quick-actions', {auth:true, expectedScope:scope, method:'POST', body});
  },

  createMessageUpload(kind: MessageMediaKind, file_name: string, content_type?: string, file_size?: number, content_hash?: string, expectedScope?: string, client_message_id?: string) {
    return request<MessageUploadDTO>("/messages/upload", {
      method: "POST",
      auth: true,
      expectedScope,
      body: { kind, file_name, content_type, file_size, content_hash, client_message_id },
    });
  },

  getCloudResources(kind?: "image" | "video" | "file", pagination?: { offset?: number; limit?: number; keyword?: string }, signal?: AbortSignal) {
    return request<CloudResourceListDTO>("/messages/resources", {
      auth: true,
      query: { kind, offset: pagination?.offset, limit: pagination?.limit, keyword: pagination?.keyword },
      signal,
    });
  },

  finalizeCloudResource(kind: MessageMediaKind, key: string, file_name: string, content_type: string, file_size: number, content_hash: string, duration_seconds?: number, expectedScope?: string) {
    return request<{ resource: CloudResourceDTO; instant: boolean; quota: CloudResourceListDTO["quota"] }>("/messages/resources/finalize", {
      method: "POST", auth: true, expectedScope, body: { kind, content: key, file_name, content_type, file_size, content_hash, duration_seconds },
    });
  },

  deleteCloudResource(resource_id: number) {
    return request<{ quota: CloudResourceListDTO["quota"] }>("/messages/resources", {
      method: "DELETE", auth: true, query: { resource_id },
    });
  },

  getSquareStatements(params: { before?: number; date?: string; date_from?: string; date_to?: string; keyword?: string; limit?: number; scope?: "all" | "friends" | "mine"; user_id?: number }, signal?: AbortSignal) {
    return request<SquareStatementDTO[]>("/square/statements", {
      auth: true,
      query: params,
      signal,
    });
  },

  syncSquareStatements(statement_ids:number[],signal?:AbortSignal,known_revisions?:Record<string,number>){
    return request<SquareSyncResult>('/square/statements/sync',{auth:true,method:'POST',body:{statement_ids,known_revisions},signal});
  },

  editSquareStatement(id: number, text: string | undefined, revision: number, content: import("../types").SquareStatementEditContent) {
    return request<SquareStatementDTO>(`/square/statements/${id}`, { method: "PATCH", auth: true, body: { text, revision, content } });
  },

  getSquareStatementHistory(id: number, before?: number, signal?: AbortSignal) {
    return request<{ items: SquareStatementRevision[]; next_before: number | null }>(`/square/statements/${id}/history`, { auth: true, query: { before }, signal });
  },

  getSquareCalendar(params: { month: number; scope?: "all" | "friends" | "mine"; user_id?: number; year: number }, signal?: AbortSignal) {
    return request<import("../types").SquareCalendarDTO>("/square/statements/calendar", {
      auth: true,
      query: params,
      signal,
    });
  },

  getSquareQuota(signal?: AbortSignal) {
    return request<SquareQuotaDTO>("/square/quota", { auth: true, signal });
  },

  getSquareStatus(signal?: AbortSignal) {
    return request<SquareStatusDTO>("/square/status", { auth: true, signal });
  },

  getSquareMedals(signal?: AbortSignal) {
    return request<import("../types").SquareMedalDTO[]>("/square/medals", { auth: true, signal });
  },

  markSquareFeedRead(scope: "all" | "friends", signal?: AbortSignal) {
    return request<SquareStatusDTO>("/square/status", { method: "POST", auth: true, body: { scope }, signal });
  },

  getActiveActivities(signal?: AbortSignal, expectedScope?: string) {
    return request<ActivityCatalogItem[]>("/activities/active", { auth: true, signal, expectedScope, cache: "no-store", query: { view: "catalog" } });
  },

  getActivity(key: string, signal?: AbortSignal, expectedScope?: string) {
    return request<ActivityCampaignDTO>(`/activities/${encodeURIComponent(key)}`, { auth: true, signal, expectedScope, cache: "no-store" });
  },

  recordShopStart(key: string, body: {surface:'chat'|'square';source_id:number;provider:string;song_id:number|string}) {
    return request<{receipt:string|null}>(`/activities/${key}/record-shop/listen-start`, { auth:true, method:'POST', body });
  },

  recordShopFinish(key: string, body: {receipt:string;duration_ms:number;played:number[][];ended:true}) {
    return request<{points:number}>(`/activities/${key}/record-shop/listen-finish`, { auth:true, method:'POST', body });
  },

  claimRecordShopSinger(key:string, singer:string) {
    return request<NonNullable<ActivityCampaignDTO['record_shop']>>(`/activities/${key}/record-shop/claim`, { auth:true, method:'POST', body:{singer} });
  },

  claimExplorerReward(key: string, tier: number) {
    return request<ActivityCampaignDTO>(`/activities/${key}/explorer/rewards/${tier}/claim`, { method: "POST", auth: true });
  },

  getNumberDuel(key: string, matchId?: string, signal?: AbortSignal, roomCode?: string) {
    return request<DuelLobby>(`/activities/${key}/duel`, { auth: true, signal, cache: "no-store", query: roomCode ? { room_code: roomCode } : matchId ? { match_id: matchId } : undefined });
  },
  sendGameQuickVoice(key: string, code: string, content: RoomMessageContent, signal: AbortSignal) {
    return requestCore<RoomVoiceSnapshot>(`/activities/${key}/quick-voice`, {
      method: 'POST', auth: true, body: {code, ...content}, signal,
    });
  },
  getLandlordLobby(key: string, code?: string, signal?: AbortSignal) {
    return request<LandlordLobby>(`/activities/${key}/landlord`, { auth: true, query: { code }, signal, cache: "no-store" });
  },
  landlordAction(key: string, body: LandlordAction, signal: AbortSignal) {
    return request<{ table: LandlordTableView | null; changed?: boolean }>(`/activities/${key}/landlord`, {
      auth: true, method: "POST", body, signal, cache: "no-store",
    });
  },
  getGameLeaderboard(key: string, year: number | undefined, metric: GameRankingMetric, signal: AbortSignal) {
    return request<GameRanking>(`/activities/${key}/leaderboard`, {auth:true, query:{year,metric}, signal, cache:'no-store'});
  },
  getFourPlayerLobby(key: string, code?: string, signal?: AbortSignal) {
    return request<FourPlayerLobby>(`/activities/${key}/table`, {auth:true, query:{code}, signal, cache:'no-store'});
  },
  fourPlayerAction(key: string, body: FourPlayerAction, signal: AbortSignal) {
    return request<{table: FourPlayerTable | null; changed?: boolean}>(`/activities/${key}/table`, {auth:true, method:'POST', body, signal, cache:'no-store'});
  },
  numberDuelAction(key: string, body: Record<string, unknown>) {
    return request<DuelMatch>(`/activities/${key}/duel`, { method: "POST", auth: true, body });
  },
  previewNumberDuel(key: string, code: string) {
    return request<DuelInvitation>(`/activities/${key}/duel`, { method: "POST", auth: true, body: { action: "preview", code } });
  },

  configureBgm(key: string, style: "blue" | "pink", slots?: string[], preferences?: { mode?: "off" | "auto" | "manual"; track?: string; receive_audio?: boolean }) {
    return request<ActivityCampaignDTO>(`/activities/${key}/bgm`, {
      method: "POST", auth: true, body: { style, ...(slots ? { slots } : {}), ...preferences },
    });
  },

  getMyBgm(signal?: AbortSignal, chatId?: number) {
    return request<ActivityCampaignDTO | null>(`/activities/bgm/me${chatId === undefined ? "" : `?chat_id=${chatId}`}`, { auth: true, signal });
  },

  enterWithBgm(key: string, chatId: number, requestId: string, track?: string) {
    return request<{ sent: boolean; reason?: string; retry_after_seconds?: number; system_message_id?: number; audio_message_id?: number | null; uri?: string; title?: string; duration?: number }>(`/activities/${key}/bgm/enter`, {
      method: "POST", auth: true, body: { chat_id: chatId, request_id: requestId, ...(track ? { track } : {}) },
    });
  },

  markActivitySeen(key: string, expectedScope?: string) {
    return request<ActivityCampaignDTO>(`/activities/${key}/seen`, { method: "POST", auth: true, expectedScope });
  },

  claimActivityForce(key: string, expectedScope?: string) {
    return request<ActivityCampaignDTO>(`/activities/${key}/claim`, { method: "POST", auth: true, expectedScope });
  },

  claimActivityPersonalReward(key: string, expectedScope?: string) {
    return request<ActivityCampaignDTO>(`/activities/${key}/personal-reward/claim`, { method: "POST", auth: true, expectedScope });
  },

  claimActivityMilestoneReward(key: string, rewardKey: string) {
    return request<ActivityCampaignDTO>(`/activities/${key}/rewards/${rewardKey}/claim`, { method: "POST", auth: true });
  },

  claimStarryNightReward(key: string) {
    return request<ActivityCampaignDTO>(`/activities/${key}/starry-reward/claim`, { method: "POST", auth: true });
  },

  claimActivitySpaceReward(key: string, expectedScope?: string) {
    return request<ActivityCampaignDTO>(`/activities/${key}/space-reward/claim`, { method: "POST", auth: true, expectedScope });
  },

  contributeActivity(key: string, expectedScope?: string) {
    return request<ActivityCampaignDTO>(`/activities/${key}/contribute`, { method: "POST", auth: true, expectedScope });
  },

  getSquareStatement(statementId: number, signal?: AbortSignal) {
    return request<SquareStatementDTO>(`/square/statements/${statementId}`, { auth: true, signal });
  },

  createSquareStatement(payload: {
    text: string;
    visibility: "public" | "friends";
    media: SquareStatementDraftMedia[];
    external_media_url?: string | null;
    location?: { latitude: number; longitude: number; address?: string; geocoding_provider?: string } | null;
    pin?: 0 | 1;
    anonymous?: 0 | 1;
  }) {
    return request<SquareStatementDTO>("/square/statements", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  createSquareChatRecordStatement(payload: {
    message_ids: number[];
    text?: string;
    visibility?: "public" | "friends";
    location?: { latitude: number; longitude: number; address?: string; geocoding_provider?: string } | null;
    pin?: 0 | 1;
    redact_chat_record?: 0 | 1;
  }) {
    return request<SquareStatementDTO>("/square/statements/chat-record", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  resolveSquareLocation(latitude: number, longitude: number, signal?: AbortSignal) {
    return request<{ latitude: number; longitude: number; address: string; geocoding_provider?: string }>("/square/location", {
      method: "POST",
      auth: true,
      body: { location: { latitude, longitude } }, signal,
    });
  },

  searchNearbySquareLocations(center: { latitude: number; longitude: number; radius: number } | null, keyword: string, signal: AbortSignal) {
    return request<{ places: import("../types").NearbyPlaceDTO[]; sort: "distance" | "relevance"; radius: number | null }>("/square/location/nearby", {
      method: "POST",
      auth: true, signal,
      body: center ? { location: { latitude: center.latitude, longitude: center.longitude }, keyword, radius: center.radius } : { keyword },
    });
  },

  getPinnedSquareStatement(signal?: AbortSignal) {
    return request<SquareStatementDTO | null>("/square/statements/pinned", { auth: true, signal });
  },

  setSquareStatementPinned(statementId: number, pin: boolean) {
    return request<SquareStatementDTO>(`/square/statements/${statementId}/pin`, {
      method: "POST",
      auth: true,
      body: { pin: pin ? 1 : 0 },
    });
  },

  muteSquareStatementAuthor(statementId: number, duration: string, reason: string) {
    return request<SquareMuteDTO>(`/square/statements/${statementId}/mute-author`, {
      method: "POST",
      auth: true,
      body: { duration, reason },
    });
  },

  getSquareStatementComments(statementId: number, params: { offset?: number; limit?: number; sort?: "hot" | "latest" }, signal?: AbortSignal) {
    return request<SquareStatementCommentDTO[]>(`/square/statements/${statementId}/comments`, {
      auth: true,
      query: params,
      signal,
    });
  },

  createSquareStatementComment(statementId: number, text: string, parentId?: number | null, options: {
    mention_user_ids?: number[];
    sticker_asset_id?: number;
  } = {}) {
    return request<SquareStatementCommentDTO>(`/square/statements/${statementId}/comments`, {
      method: "POST",
      auth: true,
      body: { text, parent_id: parentId ?? null, ...options },
    });
  },

  setSquareStatementLike(statementId: number, liked: boolean) {
    return request<{ liked: boolean; like_count: number }>(`/square/statements/${statementId}/like`, {
      method: liked ? "POST" : "DELETE",
      auth: true,
    });
  },

  setSquareCommentLike(commentId: number, liked: boolean) {
    return request<{ liked: boolean; like_count: number }>(`/square/comments/${commentId}/like`, {
      method: liked ? "POST" : "DELETE",
      auth: true,
    });
  },

  editSquareComment(commentId: number, revision: number, content: { text: string; sticker_asset_id?: number; mention_user_ids?: number[] }) {
    return request<SquareStatementCommentDTO>(`/square/comments/${commentId}`, {
      method: "PATCH",
      auth: true,
      body: { revision, ...content },
    });
  },

  deleteSquareComment(commentId: number) {
    return request<{ comment_id: number; statement_id: number; deleted_count: number; deleted_ids?: number[]; root_deleted: boolean }>(`/square/comments/${commentId}`, {
      method: "DELETE",
      auth: true,
    });
  },

  deleteSquareStatement(statementId: number) {
    return request<{ statement_id: number; deleted: boolean }>(`/square/statements/${statementId}`, {
      method: "DELETE",
      auth: true,
    });
  },

  createSquareUpload(kind: "image" | "audio" | "video", file_name: string, content_type?: string) {
    return request<MessageUploadDTO>("/square/upload", {
      method: "POST",
      auth: true,
      body: { kind, file_name, content_type },
    });
  },

  sendMessage(chat_id: number, type: number, content: string, reply_to_message_id?: number, client_message_id?: string, mention_user_ids: number[] = [], resource_id?: number, live_transcript_receipt?:string, expectedScope?: string, anonymous?: boolean, anonymousToken?: string, excerpt?: MessageExcerpt) {
    return request<ChatMessageDTO>("/messages/", {
      method: "POST",
      auth: true,
      expectedScope,
      query: { chat_id },
      body: { content, type, excerpt, reply_to_message_id: reply_to_message_id ?? null, client_message_id: client_message_id ?? null, mention_user_ids, resource_id: resource_id ?? null, live_transcript_receipt, ...(anonymous ? { anonymous: 1, anonymous_token: anonymousToken } : {}) },
    }).then(message=>{
      if(!isRecordShopReferenceArtist(message.record_shop?.artist) && message.record_shop?.first && message.record_shop.album && typeof window!=='undefined') {
        window.dispatchEvent(new CustomEvent('frienden:record-shop-discovery',{detail:{messageId:message.message_id,album:message.record_shop.album}}));
      }
      return message;
    });
  },

  sendFlashImage(chatId: number, file: File, clientId: string, scope: string) {
    const body = new FormData();
    body.set("image", file);
    body.set("client_message_id", clientId);
    return request<ChatMessageDTO>("/messages/flash-image", {
      method: "POST", query: {chat_id: chatId}, body, auth: true, expectedScope: scope, cache: "no-store",
    });
  },

  revealFlashImage(messageId: number, signal: AbortSignal, position?: number) {
    return request<Blob>("/messages/flash-image/reveal", {
      method: "POST", query: {message_id: messageId, position}, auth: true, signal, responseFormat: "image", cache: "no-store",
    });
  },

  getMyTravelMap(signal?: AbortSignal) {
    return request<MyTravelMapDTO>("/maps/me", { auth: true, signal });
  },
  getTravelMapHistory(params:{chat_id?:number;user_id?:number;selected_ids?:string},signal?:AbortSignal){
    return request<{items:import('../types').TravelMapHistoryDTO[]}>('/maps/history',{auth:true,query:params,signal});
  },

  checkInTravelMap(payload: {
    latitude: number;
    longitude: number;
    accuracy_meters: number;
    region_code: string;
    region_name: string;
    country_code: string;
    country_name: string;
  }) {
    return request<TravelMapCheckInDTO>("/maps/me/check-in", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  getTravelMap(user_id: number, signal?: AbortSignal) {
    return request<TravelMapComparisonDTO>("/maps/users", {
      auth: true,
      query: { user_id },
      signal,
    });
  },

  getTravelMapAccessOverview(signal?: AbortSignal) {
    return request<TravelMapAccessOverviewDTO>("/maps/access/overview", {
      auth: true,
      signal,
    });
  },

  reciprocateTravelMapAccess(user_id: number) {
    return request<TravelMapAccessDTO>("/maps/access/reciprocate", {
      method: "POST",
      auth: true,
      query: { user_id },
    });
  },

  revokeTravelMapAccess(user_id: number) {
    return request<Record<string, never>>("/maps/access", {
      method: "DELETE",
      auth: true,
      query: { user_id },
    });
  },

  getChatTravelMapAccess(chat_id: number, signal?: AbortSignal) {
    return request<ChatTravelMapAccessDTO>("/maps/chats/access", {
      auth: true,
      query: { chat_id },
      signal,
    });
  },

  grantChatTravelMapAccess(chat_id: number) {
    return request<ChatTravelMapAccessDTO>("/maps/chats/access", {
      method: "POST",
      auth: true,
      query: { chat_id },
    });
  },

  revokeChatTravelMapAccess(chat_id: number) {
    return request<ChatTravelMapAccessDTO>("/maps/chats/access", {
      method: "DELETE",
      auth: true,
      query: { chat_id },
    });
  },

  getChatTravelMaps(chat_id: number, signal?: AbortSignal) {
    return request<ChatTravelMapDTO>("/maps/chats/maps", {
      auth: true,
      query: { chat_id },
      signal,
    });
  },

  deleteMessage(message_id: number, scope: "me" | "everyone" = "everyone") {
    return request<Record<string, never>>("/messages/", {
      method: "DELETE",
      auth: true,
      query: { message_id, scope },
    });
  },

  deleteMessages(message_ids: number[]) {
    return request<{ deleted_message_ids: number[] }>("/messages/batch", {
      method: "DELETE",
      auth: true,
      body: { message_ids },
    });
  },

  forwardMessages(message_ids: number[], target_chat_ids: number[], mode: "individual" | "bundle", excerpt?: MessageExcerpt) {
    return request<ForwardMessagesResultDTO>("/messages/forward", {
      method: "POST",
      auth: true,
      // Older servers reject this mode instead of forwarding the entire source.
      body: { message_ids, target_chat_ids, mode: excerpt ? "excerpt" : mode, excerpt },
    });
  },

  clearChatMessages(chat_id: number) {
    return request<{ deleted_count: number; retained_count?: number }>("/messages/clear", {
      method: "DELETE",
      auth: true,
      body: { chat_id },
    });
  },

  getChatHistoryRecoveryStatus(chat_id: number, signal?: AbortSignal) {
    return request<ChatHistoryRecoveryStatusDTO>("/messages/restore", {
      auth: true,
      query: { chat_id },
      signal,
    });
  },

  restoreChatHistory(chat_id: number, password: string) {
    return request<ChatHistoryRecoveryStatusDTO>("/messages/restore", {
      method: "POST",
      auth: true,
      body: { chat_id, password },
    });
  },

  reconcileMessages(chat_id: number, message_ids: number[]) {
    return request<{ deleted_message_ids: number[] }>("/messages/reconcile", {
      method: "POST",
      auth: true,
      body: { chat_id, message_ids },
    });
  },

  getMessageLinkPreview(message_id: number, expectedScope?: string) {
    return request<LinkPreviewDTO>("/messages/link-preview", {
      auth: true,
      query: { message_id },
      expectedScope,
    });
  },

  getPagoraSharePreview(url: string, signal?: AbortSignal, expectedScope?: string) {
    return request<import("./pagoraShare").PagoraSharePreview>("/messages/pagora-preview", {
      method: "POST", auth: true, body: { text: url }, signal, expectedScope,
    });
  },

  resolveExternalMedia(text: string, expectedScope?: string) {
    return request<LinkPreviewDTO & { supported?: boolean }>("/messages/external-media-preview", {
      method: "POST",
      auth: true,
      body: { text },
      expectedScope,
    });
  },

  refreshExternalMedia(preview_id: number, force = false, confirmed=false, expectedScope?: string,
                       options?: {background: true; parse_revision?: string}) {
    return request<LinkPreviewDTO & { supported?: boolean; refreshed?: boolean }>("/messages/external-media-preview/refresh", {
      method: "POST",
      auth: true,
      body: { preview_id, force, confirmed, ...options },
      expectedScope,
    });
  },

  getMessageAudioTranscript(message_id: number, signal?: AbortSignal) {
    return request<AudioTranscriptDTO>("/messages/audio-transcript", {
      auth: true,
      query: { message_id },
      signal,
    });
  },

  transcribeMessageAudio(message_id: number, signal?: AbortSignal) {
    return request<AudioTranscriptDTO>("/messages/audio-transcript", {
      method: "POST",
      auth: true,
      query: { message_id },
      signal,
    });
  },

  getFriends(signal?: AbortSignal) {
    return request<UserDTO[]>("/friends/", { auth: true, cache: "no-store", signal });
  },

  getFriendRequests(signal?: AbortSignal) {
    return request<{ incoming: FriendshipRequestDTO[]; outgoing: FriendshipRequestDTO[] }>("/friends/requests", {
      auth: true,
      signal,
    });
  },

  getFriendStatus(user_id: number, signal?: AbortSignal) {
    return request<FriendshipStatusDTO>("/friends/status", {
      auth: true,
      query: { user_id },
      signal,
    });
  },

  respondFriendRequest(user_id: number, accept: boolean) {
    return request<FriendshipRequestDTO>("/friends/requests/respond", {
      method: "POST",
      auth: true,
      query: { user_id },
      body: { accept: accept ? 1 : 0 },
    });
  },

  removeFriendRequest(user_id: number) {
    return request<Record<string, never>>("/friends/requests/remove", {
      method: "DELETE",
      auth: true,
      query: { user_id },
    });
  },

  createFriendRequest(to_user_id: number, source: "direct" | "square" | "search" = "direct") {
    return request<FriendshipRequestDTO>("/friends/requests", {
      method: "POST",
      auth: true,
      body: { to_user_id, source },
    });
  },

  searchFriendExact(name: string) {
    return request<{ user: UserDTO | null; relationship: "none" | "pending" | "friend" }>("/friends/search", {
      auth: true,
      query: { name },
    });
  },

  getFriendOperators(signal?: AbortSignal) {
    return request<import("../types").FriendOperatorDTO[]>("/friends/operators", { auth: true, signal });
  },

  createOperatorFriendRequest(to_user_id: number) {
    return request<FriendshipRequestDTO>("/friends/operators", { method: "POST", auth: true, body: { to_user_id } });
  },

  createFriendInviteToken(permanent = false) {
    return request<{ token: string; expire: number | null; permanent: boolean }>("/friends/invites/token", {
      method: "POST",
      auth: true,
      body: { permanent: permanent ? 1 : 0 },
    });
  },

  getFriendInvitePreview(token: string, signal?: AbortSignal) {
    return request<FriendInvitePreviewDTO>("/friends/invites/preview", {
      query: { token },
      signal,
    });
  },

  redeemFriendInviteToken(token: string) {
    return request<FriendshipRequestDTO>("/friends/invites/redeem", {
      method: "POST",
      auth: true,
      body: { token },
    });
  },

  getNotificationPrefs(signal?: AbortSignal) {
    return request<NotificationPreferenceDTO[]>("/users/me/notification-prefs", {
      auth: true,
      signal,
    });
  },

  getInstantNotificationEndpoints(signal?: AbortSignal) {
    return request<import("../types").InstantNotificationEndpointDTO[]>("/users/me/instant-endpoints", {
      auth: true,
      signal,
    });
  },

  sendInstantNotificationCode(payload: {
    provider: import("../types").InstantNotificationProvider;
    target: string;
    secret?: string;
  }) {
    return request<{ verification_id: number; expires_in: number }>("/users/me/instant-endpoints/code", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  bindInstantNotificationEndpoint(payload: { verification_id: number; code: string }) {
    return request<import("../types").InstantNotificationEndpointDTO>("/users/me/instant-endpoints", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  updateInstantNotificationEndpoint(endpointId: number, enabled: boolean) {
    return request<import("../types").InstantNotificationEndpointDTO>(`/users/me/instant-endpoints/${endpointId}`, {
      method: "POST",
      auth: true,
      body: { enabled: enabled ? 1 : 0 },
    });
  },

  deleteInstantNotificationEndpoint(endpointId: number) {
    return request<void>(`/users/me/instant-endpoints/${endpointId}`, {
      method: "DELETE",
      auth: true,
    });
  },

  getNotificationTopics(signal?: AbortSignal) {
    return request<NotificationTopicPreferenceDTO[]>("/users/me/notification-topics", {
      auth: true,
      signal,
    });
  },

  updateNotificationTopic(payload: NotificationTopicPreferenceDTO) {
    return request<NotificationTopicPreferenceDTO>("/users/me/notification-topics", {
      method: "POST",
      auth: true,
      body: { ...payload, enabled: payload.enabled ? 1 : 0 },
    });
  },

  getNotificationEvents(category = "square", signal?: AbortSignal, options?: { unreadOnly?: boolean; before?: number; limit?: number }) {
    return request<NotificationEventListDTO>("/users/me/notification-events", {
      auth: true,
      query: { category, limit: options?.limit ?? 30, unread_only: options?.unreadOnly ? 1 : undefined, before: options?.before },
      signal,
    });
  },

  markSquareNotificationsRead(statement_id?: number) {
    return request<{ updated: number; unread_count: number }>("/users/me/notification-events", {
      method: "POST",
      auth: true,
      body: statement_id === undefined ? {} : { statement_id },
    });
  },

  getUserMe(signal?: AbortSignal) {
    const observeFrames = beginAvatarFrameUpdate();
    return request<UserMeDTO | CompactPayload>("/users/me", {
      auth: true,
      query: { format: "compact-v1" },
      signal,
    }).then(payload => observeFrames(decodeCompact<UserMeDTO>(payload, "user-me")));
  },

  getPersonalPermissionQuotas(signal: AbortSignal, expectedScope: string) {
    return request<import("./permissionQuotas").PersonalPermissionQuotaSnapshot>("/users/me/permissions-quotas", {
      auth: true, signal, expectedScope, cache: "no-store",
    });
  },

  getWechatMiniProgramBinding(signal?: AbortSignal) {
    return request<{ bound: boolean }>("/users/me/wechat-miniprogram", {
      auth: true,
      signal,
    });
  },

  unbindWechatMiniProgram(password: string) {
    return request<{ bound: boolean }>("/users/me/wechat-miniprogram", {
      method: "DELETE",
      auth: true,
      body: { password },
    });
  },

  getGrowth(signal?: AbortSignal) {
    return request<UserGrowthDTO | CompactPayload>("/users/me/growth", {
      auth: true,
      query: { format: "compact-v1" },
      signal,
    }).then((payload) => decodeCompact<UserGrowthDTO>(payload, "growth"));
  },
  getGrowthReport(signal?: AbortSignal) {
    return request<import("../types").GrowthReportDTO | CompactPayload>("/users/me/growth-report", {
      auth: true, query: { format: "compact-v1" }, signal,
    }).then(payload => decodeCompact<import("../types").GrowthReportDTO>(payload, "growth-report"));
  },

  acknowledgeGrowthLevel(level: number) {
    return request<UserGrowthDTO | CompactPayload>("/users/me/growth", {
      method: "POST",
      auth: true,
      query: { format: "compact-v1" },
      body: { level },
    }).then((growth) => {
      window.dispatchEvent(new CustomEvent("sermo:feature-discoveries-refresh"));
      return decodeCompact<UserGrowthDTO>(growth, "growth");
    });
  },
  acknowledgeFounderMedal(year: number) {
    return request<UserGrowthDTO | CompactPayload>("/users/me/founder-medal-ack", {
      method: "POST", auth: true, query: { format: "compact-v1" }, body: { year },
    }).then(payload => decodeCompact<UserGrowthDTO>(payload, "growth"));
  },

  getFeatureDiscoveries(signal?: AbortSignal) {
    return request<FeatureDiscoveryStatusDTO>("/users/me/feature-discoveries", { auth: true, signal });
  },

  discoverFeature(reward_id: string) {
    return request<FeatureDiscoveryStatusDTO>("/users/me/feature-discoveries", {
      method: "POST",
      auth: true,
      body: { reward_id },
    });
  },

  getPermanentVipActivity(signal: AbortSignal) {
    return request<PermanentVipActivityDTO>("/users/me/permanent-vip", {auth: true, signal});
  },

  claimPermanentVip() {
    return request<PermanentVipActivityDTO>("/users/me/permanent-vip", {
      method: "POST",
      auth: true,
    });
  },

  getEmojiUsage(signal?: AbortSignal) {
    return request<EmojiUsageDTO[]>("/users/me/emoji-usage", {
      auth: true,
      signal,
    });
  },

  getStickerSeries() { return request<Array<import('./stickerSeries').StickerSeriesDTO>>('/stickers/series',{auth:true}); },
  getStickerPacks() { return request<Array<{series_id:number;name:string;count:number}>>('/stickers/packs',{auth:true}); },
  getStickerPack(id:number) { return request<{name:string;assets:StickerAssetDTO[]}>(`/stickers/packs/${id}`,{auth:true}); },
  collectStickerPack(id:number) { return request(`/stickers/packs/${id}`,{auth:true,method:'POST'}); },
  submitStickerSeries(id:number) { return request(`/stickers/series/${id}`,{auth:true,method:'POST',body:{action:'submit'}}); },
  saveStickerDescriptions(id:number,descriptions:Record<string,string>) { return request(`/stickers/series/${id}`,{auth:true,method:'POST',body:{descriptions}}); },
  removeStickerSeriesAsset(id:number,assetId:number) { return request(`/stickers/series/${id}`,{auth:true,method:'POST',body:{remove_asset_id:assetId}}); },
  getStickerPackReviews() { return request<Array<import('./stickerSeries').StickerSeriesDTO>>('/platform-admin/sticker-packs',{platformAdminAuth:true}); },
  reviewStickerPack(id:number,approved:boolean,note:string) { return request(`/platform-admin/sticker-packs/${id}`,{platformAdminAuth:true,method:'POST',body:{approved,note}}); },
  saveStickerSeries(name:string,id?:number) { return request<{series_id:number;name:string;count:number}>(`/stickers/series${id?`/${id}`:''}`,{auth:true,method:'POST',body:{name}}); },
  deleteStickerSeries(id:number) { return request(`/stickers/series/${id}`,{auth:true,method:'DELETE'}); },
  assignStickerSeries(sticker_ids:number[],series_id:number|null) { return request('/stickers/series/assign',{auth:true,method:'POST',body:{sticker_ids,series_id}}); },
  getStickers(offset = 0, limit = 30, signal?: AbortSignal, seriesId?:number) {
    return request<StickerListDTO>("/stickers/", {
      auth: true,
      query: { offset, limit, ...(seriesId===undefined?{}:{series_id:seriesId}) },
      signal,
    });
  },

  getAdminStickers(explore = false, offset = 0, limit = 30, signal?: AbortSignal) {
    return request<StickerListDTO<StickerAssetDTO | StickerDTO>>(`/spaces/admin/stickers${explore ? "/explore" : ""}`, {
      adminAuth:true, query:{offset,limit}, signal,
    });
  },

  exploreStickers(offset = 0, limit = 30, signal?: AbortSignal) {
    return request<StickerListDTO<StickerAssetDTO>>("/stickers/explore", {
      auth: true,
      query: { offset, limit },
      signal,
    });
  },

  collectStickerAsset(asset_id: number) {
    return request<StickerDTO>("/stickers/collect", { method: "POST", auth: true, body: { asset_id } });
  },

  prepareSticker(payload: { content_hash: string; file_name: string; content_type?: string; file_size: number; series_id?:number }) {
    return request<StickerPrepareDTO>("/stickers/prepare", { method: "POST", auth: true, body: payload });
  },

  completeSticker(payload: { content_hash: string; key: string; content_type?: string; file_size: number; series_id?:number }) {
    return request<StickerDTO>("/stickers/complete", { method: "POST", auth: true, body: payload });
  },

  collectMessageSticker(message_id: number) {
    return request<StickerDTO>("/stickers/", { method: "POST", auth: true, body: { message_id } });
  },

  deleteSticker(sticker_id: number) {
    return request<Record<string, never>>("/stickers/", { method: "DELETE", auth: true, query: { sticker_id } });
  },

  getPasswordChangeOptions(signal?: AbortSignal) {
    return request<PasswordChangeOptionsDTO>("/users/me/password", { auth: true, signal });
  },

  sendPasswordChangeCode(channel: number) {
    return request<{ challenge_id: number; expires_in: number }>("/users/me/password/code", {
      method: "POST", auth: true, body: { channel },
    });
  },

  verifyPasswordChange(payload: { method: "password" | "email" | "sms"; old_password?: string; challenge_id?: number; code?: string }) {
    return request<{ verified?: boolean; reset_token?: string }>("/users/me/password/verify", {
      method: "POST", auth: true, body: payload,
    });
  },

  updatePassword(payload: { new_password: string; old_password?: string; method?: "password" | "email" | "sms"; challenge_id?: number; code?: string; reset_token?: string }) {
    return request<PasswordChangeResultDTO>("/users/me/password", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  updateNotificationPref(payload: {
    channel: number;
    enabled?: 0 | 1;
    offline_threshold_minutes?: number;
    hide_message_content?: 0 | 1;
    open_chat_on_tap?: 0 | 1;
    bark_icon_mode?: 0 | 1 | 2;
  }) {
    return request<NotificationPreferenceDTO>("/users/me/notification-prefs", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  getWebReminderPrefs(signal?: AbortSignal) {
    return request<WebReminderPreferenceDTO>("/users/me/web-reminder-prefs", {
      auth: true,
      signal,
    });
  },

  updateWebReminderPrefs(payload: { sound_enabled?: 0 | 1; title_enabled?: 0 | 1 }) {
    return request<WebReminderPreferenceDTO>("/users/me/web-reminder-prefs", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  getVideoQuality(target: VideoQualityTarget, expectedScope: string, signal: AbortSignal) {
    const {path, query} = videoQualityRequest(target);
    return request<import('./chatVideoQuality').ChatVideoQuality>(path, {
      auth: true, query, expectedScope, signal,
    });
  },

  openOriginalVideo(target: VideoQualityTarget, sessionId: string, expectedScope: string, signal: AbortSignal) {
    const {path, query} = videoQualityRequest(target);
    return request<import('./chatVideoQuality').OriginalVideoResponse>(path, {
      auth: true, method: 'POST', query, body: {session_id: sessionId}, expectedScope, signal,
    });
  },

  getMediaMetadata<T extends ImageMetadataDTO | VideoMetadataDTO>(messageId: number, signal?: AbortSignal) {
    return request<T>("/messages/media-metadata", {
      auth: true,
      query: { message_id: messageId },
      signal,
    });
  },

  getWebPushInfo(signal?: AbortSignal) {
    return request<WebPushInfoDTO>("/users/me/web-push", {
      auth: true,
      retryOn401: false,
      signal,
    });
  },

  registerWebPush(payload: { endpoint: string; p256dh: string; auth: string; origin: string; restore_only?:boolean; previous_endpoint?:string }) {
    return request<WebPushSubscriptionDTO|null>("/users/me/web-push", {
      method: "POST",
      auth: true,
      retryOn401: false,
      body: payload,
    });
  },

  deleteWebPush(endpoint: string, previous_endpoint = '') {
    return request<null>("/users/me/web-push", {
      method: "DELETE",
      auth: true,
      retryOn401: false,
      body: { endpoint, previous_endpoint },
    });
  },

  getGestureLockPrefs(signal?: AbortSignal) {
    return request<GestureLockPreferenceDTO>("/users/me/gesture-lock", {
      auth: true,
      signal,
    });
  },

  updateGestureLockPrefs(payload: {
    enabled: 0 | 1;
    pattern_hash?: string;
    salt?: string;
  }) {
    return request<GestureLockPreferenceDTO>("/users/me/gesture-lock", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  sendContactCode(payload: { channel: number; target: string }) {
    return request<{ expires_in: number }>("/users/me/contact-code", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  bindContact(payload: { channel: number; target: string; code: string }) {
    return request<UserMeDTO>("/users/me/bind-contact", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  getQQIdentity(signal?: AbortSignal) {
    return request<import("../types").QQIdentityDTO>("/users/me/qq-identity", { auth: true, signal });
  },

  sendQQIdentityCode(payload: { qq: string }) {
    return request<{ expires_in: number; target: string }>("/users/me/qq-identity/code", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  bindQQIdentity(payload: { qq: string; code: string }) {
    return request<import("../types").QQIdentityDTO>("/users/me/qq-identity", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  bindQQIdentityFromVerifiedEmail() {
    return request<import("../types").QQIdentityDTO>("/users/me/qq-identity/from-verified-email", {
      method: "POST",
      auth: true,
      body: {},
    });
  },

  unbindContact(payload: { channel: number; code?: string }) {
    return request<UserMeDTO>("/users/me/unbind-contact", {
      method: "DELETE",
      auth: true,
      body: payload,
    });
  },

  getSwitchAccounts(signal?: AbortSignal) {
    return request<SwitchAccountDTO[]>("/users/me/switch-accounts", { auth: true, signal });
  },

  createAccountSwitchTicket(user_id: number) {
    return request<AccountSwitchTicketDTO>("/users/me/switch-account", {
      method: "POST",
      auth: true,
      body: { user_id },
    });
  },

  exchangeAccountSwitchTicket(ticket: string) {
    return request<JoinResponseDTO>("/users/switch-account/exchange", {
      method: "POST",
      body: { ticket },
    });
  },

  updatePrivateAccount(enabled: boolean) {
    return request<UserMeDTO>("/users/me/private-account", {
      method: "POST",
      auth: true,
      body: { enabled: enabled ? 1 : 0 },
    });
  },

  updateSquareCommentMode(mode: SquareCommentMode) {
    return request<{ square_comment_mode: SquareCommentMode }>("/users/me/square-comment-mode", {
      method: "POST",
      auth: true,
      retryOn401: false,
      body: { mode },
    });
  },

  getWelcomeMessages(signal?: AbortSignal) {
    return request<WelcomeTemplateDTO>("/users/me/welcome-message", {
      auth: true,
      signal,
    });
  },

  updateWelcomeMessages(messages: Array<Pick<WelcomeTemplateMessageDTO, "type" | "content"> & Partial<Pick<WelcomeTemplateMessageDTO, "template_message_id" | "resource_id">>>) {
    return request<WelcomeTemplateDTO>("/users/me/welcome-message", {
      method: "POST",
      auth: true,
      body: { messages },
    });
  },

  setPresetAvatar(avatar_preset_id: number) {
    return request<{ avatar_type: "preset" | "custom"; avatar_uri: string; avatar_cache_key: string }>("/users/me/avatar/preset", {
      method: "POST",
      auth: true,
      body: { avatar_preset_id },
    });
  },

  createCustomAvatarUpload(file_name: string, content_type?: string) {
    return request<AvatarUploadDTO>("/users/me/avatar/custom/upload", {
      method: "POST",
      auth: true,
      body: { file_name, content_type },
    });
  },

  setCustomAvatar(key: string) {
    return request<{ avatar_type: "preset" | "custom"; avatar_uri: string; avatar_cache_key: string }>("/users/me/avatar/custom", {
      method: "POST",
      auth: true,
      body: { key },
    });
  },

  createChatBackgroundUpload(file_name: string, content_type?: string) {
    return request<{
      upload_token: string;
      upload_url: string;
      key: string;
      resource_uri: string;
      expires_in: number;
      max_file_size: number;
    }>("/users/me/chat-background/upload", {
      method: "POST",
      auth: true,
      body: { file_name, content_type },
    });
  },

  setChatBackground(theme: import("../types").ChatBackgroundTheme, key = "") {
    return request<UserMeDTO>("/users/me/chat-background", {
      method: "POST",
      auth: true,
      body: { theme, key },
    });
  },

  findHomeCities(query: string, signal?: AbortSignal) {
    return request<HomeCity[]>(`/users/me/home-city?${new URLSearchParams({ q: query })}`, { auth: true, signal });
  },

  locateHomeCity(latitude: number, longitude: number, signal?: AbortSignal) {
    return request<HomeCity | null>("/users/me/home-city/location", { method: "POST", auth: true, signal, body: { latitude, longitude } });
  },

  setHomeCity(id: string) {
    return request<UserMeDTO>("/users/me/home-city", { method: "POST", auth: true, body: { id } });
  },

  clearHomeCity() {
    return request<UserMeDTO>("/users/me/home-city", { method: "DELETE", auth: true });
  },

  getHomeWeather(userId: number, signal?: AbortSignal) {
    const current = authConfig.getSession();
    if (!current || current.user.user_id !== userId) throw new DOMException("Account changed", "AbortError");
    return request<WeatherCondition | null>("/users/me/home-city/weather", {
      auth: true, signal, cache: "no-store", expectedScope: `${current.user.space_id}:${userId}`,
    });
  },

  scheduledMessages(chatId: number, expectedScope: string, signal: AbortSignal) {
    return request<ScheduleReport>(`/chats/${chatId}/scheduled`, { auth: true, expectedScope, signal, cache: "no-store" });
  },

  changeScheduledMessages(chatId: number, expectedScope: string, body: ScheduleAction) {
    return request<ScheduleReport>(`/chats/${chatId}/scheduled`, { method: "POST", auth: true, expectedScope, body });
  },

  getChatWeatherCity(chatId: number, live: boolean, expectedScope: string, signal: AbortSignal) {
    return request<ChatWeatherCity>(`/chats/${chatId}/weather-city`, { auth: true, query: live ? { live: 1 } : undefined, signal, cache: "no-store", expectedScope });
  },

  setChatWeatherCity(chatId: number, selection: { source: ChatWeatherCity["source"]; city_id?: string }, expectedScope: string) {
    return request<ChatWeatherCity>(`/chats/${chatId}/weather-city`, { method: "POST", auth: true, body: selection, expectedScope });
  },

  requestChatWeatherCity(chatId: number, expectedScope: string) {
    return request<{ message: import("../types").ChatMessageDTO }>(`/chats/${chatId}/weather-city/request`, { method: "POST", auth: true, expectedScope });
  },

  respondToChatWeatherCity(chatId: number, messageId: number, body: ChatWeatherReply, expectedScope: string) {
    return request<{ message: import("../types").ChatMessageDTO; response_message?: import("../types").ChatMessageDTO }>(`/chats/${chatId}/weather-city/request/${messageId}`, { method: "POST", auth: true, body, expectedScope });
  },

  setPersonalization(payload: PersonalizationDTO) {
    return request<UserMeDTO>("/users/me/personalization", {
      method: "POST",
      auth: true,
      body: payload,
    });
  },

  setLanguagePreference(language_preference: "system" | SupportedLanguage, system_language: SupportedLanguage) {
    return request<UserMeDTO>("/users/me/language", {
      method: "POST",
      auth: true,
      body: { language_preference, system_language },
    });
  },

  sendPlatformAdminCode(email: string) {
    return request<{ expires_in: number; masked_email: string; password_setup_required?: boolean }>("/platform-admin/email-code", {
      method: "POST", body: { email },
    });
  },
  uploadDebugReport(report: { generatedAt: string; entries: unknown[] }) {
    return request<{ report_id: number }>("/platform-admin/debug-reports/upload", { method: "POST", auth: true, body: report });
  },
  getPlatformDebugReports() {
    return request<{ items: Array<{ report_id: number; user_id: number; user_name: string; space: string; created_at: number; entry_count: number; kind?: "update" | "layout" }> }>("/platform-admin/debug-reports", { platformAdminAuth: true });
  },
  reportFault(body:ClientFault){
    const user=authConfig.getSession()?.user;
    if(!user)return;
    const expectedScope=user.space_id+":"+user.user_id;
    if(allowed(expectedScope,'faults'))return request<void>('/platform-admin/operations/fault',{auth:true,method:'POST',body,expectedScope});
  },
  getOperations(hours:number){
    return request<Operations>('/platform-admin/operations',{platformAdminAuth:true,query:{hours}});
  },
  saveSwitch(key:SwitchKey,rule:SwitchRule){
    return request<SwitchRule>('/platform-admin/operations/switches',{method:'POST',platformAdminAuth:true,body:{key,...rule}});
  },
  getPlatformDebugReport(reportId: number) {
    return request<{ report_id: number; report: { generatedAt: string; entries: unknown[] } }>(`/platform-admin/debug-reports/${reportId}`, { platformAdminAuth: true });
  },
  deletePlatformDebugReport(reportId: number) {
    return request<{ deleted: boolean }>(`/platform-admin/debug-reports/${reportId}`, { method: "DELETE", platformAdminAuth: true });
  },
  loginPlatformAdmin(payload: { email: string; method: "password" | "enroll" | "totp" | "recovery"; password?: string; email_code?: string; code?: string; factor_method?: "totp" | "recovery"; challenge?: string }) {
    return request<{ auth: string; mfa_enabled: boolean } | { mfa_required: true; challenge: string }>("/platform-admin/login", {
      method: "POST", body: payload,
    });
  },
  getPlatformDashboard(signal?: AbortSignal) {
    return request<PlatformDashboardDTO>("/platform-admin/dashboard", { platformAdminAuth: true, signal });
  },
  getActivityRerunRequests(signal?: AbortSignal) {
    return request<import("../types").PlatformActivityRerunDTO[]>("/platform-admin/activity-reruns", { platformAdminAuth: true, signal });
  },
  reviewActivityRerun(id: number, approved: boolean, revision: string) {
    return request<import("../types").PlatformActivityRerunDTO[]>(`/platform-admin/activity-reruns/${id}`, {
      platformAdminAuth: true, method: "POST", body: { approved, revision },
    });
  },
  getPlatformSpaces(query = "", signal?: AbortSignal) {
    return request<PlatformAdminSpaceDTO[]>("/platform-admin/spaces", { platformAdminAuth: true, query: { q: query }, signal });
  },
  getPlatformMembers(spaceId: number, signal?: AbortSignal) {
    return request<PlatformAdminMemberDTO[]>(`/platform-admin/spaces/${spaceId}/members`, { platformAdminAuth: true, signal });
  },
  setPlatformSpaceFeature(spaceId: number, featureKey: SpaceFeatureKey, enabled: boolean) {
    return request<PlatformAdminSpaceDTO>(`/platform-admin/spaces/${spaceId}/features/${featureKey}`, {
      method: "POST", platformAdminAuth: true, body: { enabled },
    });
  },
  getPlatformMemberChats(userId: number, signal?: AbortSignal) {
    return request<ChatDTO[]>(`/platform-admin/members/${userId}/chats`, { platformAdminAuth: true, signal });
  },
  grantChatDateMagic(spaceId: number, userId: number, date: string) {
    return request<{ date: string; created: boolean }>(`/platform-admin/spaces/${spaceId}/members/${userId}/chat-date-magic`, {
      method: "POST", platformAdminAuth: true, body: { date },
    });
  },
  setFounderMedal(userId: number, year: number, enabled: boolean) {
    return request<{ founder_medal_years: number[] }>(`/platform-admin/members/${userId}/founder-medal`, {
      method: "POST", platformAdminAuth: true, body: { year, enabled },
    });
  },
  getPlatformChatMessages(chatId: number, reason: string, before?: number, perspectiveUserId?: number | null, signal?: AbortSignal) {
    return request<{ chat: ChatDTO; messages: ChatMessageDTO[]; has_more: boolean; next_before: number | null; first_person_user_id: number | null }>(`/platform-admin/chats/${chatId}/messages`, {
      platformAdminAuth: true, query: { reason, before, perspective_user_id: perspectiveUserId, limit: 50 }, signal,
    });
  },
  getPlatformMessageDeliveries(messageId: number, reason: string, signal?: AbortSignal) {
    return request<PlatformMessageDeliveryAuditDTO>(`/platform-admin/messages/${messageId}/deliveries`, {
      platformAdminAuth: true, query: { reason }, signal,
    });
  },
  getPlatformFlashImage(chatId: number, messageId: number, reason: string, position: number, signal: AbortSignal) {
    return request<Blob>(`/platform-admin/chats/${chatId}/messages/${messageId}/flash-image`, {
      method: "POST", platformAdminAuth: true, body: { reason, position }, signal,
      responseFormat: "image", cache: "no-store",
    });
  },
  getPlatformIdentityDocument(spaceId: number) {
    return request<{ uri: string }>(`/platform-admin/identity/${spaceId}/document`, { platformAdminAuth: true });
  },
  reviewPlatformIdentity(spaceId: number, approved: boolean, note: string) {
    return request<PlatformAdminSpaceDTO>(`/platform-admin/identity/${spaceId}/review`, {
      method: "POST", platformAdminAuth: true, body: { approved, note },
    });
  },
  getPlatformAudit(signal?: AbortSignal) {
    return request<PlatformAuditDTO[]>("/platform-admin/audit", { platformAdminAuth: true, signal });
  },
  getPlatformEmailDeliveries(before?: number, limit = 40, signal?: AbortSignal) {
    return request<import("../types").PlatformEmailDeliveryPageDTO>("/platform-admin/email-deliveries", {
      platformAdminAuth: true, query: { before, limit }, signal,
    });
  },
  getPlatformEmailReview(signal?: AbortSignal) {
    return request<import("../types").PlatformEmailReviewStateDTO>("/platform-admin/email-review", {
      platformAdminAuth: true, signal,
    });
  },
  setPlatformEmailReview(enabled: boolean) {
    return request<import("../types").PlatformEmailReviewStateDTO>("/platform-admin/email-review", {
      method: "POST", platformAdminAuth: true, body: { enabled },
    });
  },
  getPlatformEmailReviewDetail(recordId: number, signal?: AbortSignal) {
    return request<import("../types").PlatformEmailReviewDetailDTO>(`/platform-admin/email-review/${recordId}`, {
      platformAdminAuth: true, signal,
    });
  },
  beginPlatformMfa() {
    return request<{ secret: string; otpauth_uri: string }>("/platform-admin/mfa/setup", { method: "POST", platformAdminAuth: true });
  },
  verifyPlatformMfa(code: string) {
    return request<{ recovery_codes: string[]; auth: string }>("/platform-admin/mfa/verify", { method: "POST", platformAdminAuth: true, body: { code } });
  },
  disablePlatformMfa(code: string) {
    return request<Record<string, never>>("/platform-admin/mfa/disable", { method: "POST", platformAdminAuth: true, body: { code } });
  },

  getPlatformPermissions(signal?: AbortSignal) {
    return request<import("../types").CapabilityCatalogDTO>("/platform-admin/permissions", { platformAdminAuth: true, signal });
  },
  savePlatformPermission(capabilityKey: string, policy: import("../types").CapabilityDraftDTO) {
    return request<import("../types").CapabilityPolicyDTO>(`/platform-admin/permissions/${capabilityKey}`, {
      method: "POST", platformAdminAuth: true, body: policy,
    });
  },
  resetPlatformPermission(capabilityKey: string) {
    return request<Record<string, never>>(`/platform-admin/permissions/${capabilityKey}`, { method: "DELETE", platformAdminAuth: true });
  },
  simulatePlatformPermission(capabilityKey: string, policy: import("../types").CapabilityDraftDTO, context: import("../types").CapabilityPreviewOptions, signal?: AbortSignal) {
    return request<import("../types").CapabilitySimulationDTO>("/platform-admin/permissions/simulate", {
      method: "POST", platformAdminAuth: true, body: { capability_key: capabilityKey, policy, ...context }, signal,
    });
  },
  getSpacePermissions(signal?: AbortSignal) {
    return request<import("../types").CapabilityCatalogDTO>("/spaces/admin/permissions", { adminAuth: true, signal });
  },
  saveSpacePermission(capabilityKey: string, policy: import("../types").CapabilityDraftDTO) {
    return request<import("../types").CapabilityPolicyDTO>(`/spaces/admin/permissions/${capabilityKey}`, {
      method: "POST", adminAuth: true, body: policy,
    });
  },
  resetSpacePermission(capabilityKey: string) {
    return request<Record<string, never>>(`/spaces/admin/permissions/${capabilityKey}`, { method: "DELETE", adminAuth: true });
  },
  simulateSpacePermission(capabilityKey: string, policy: import("../types").CapabilityDraftDTO, context: import("../types").CapabilityPreviewOptions, signal?: AbortSignal) {
    return request<import("../types").CapabilitySimulationDTO>("/spaces/admin/permissions/simulate", {
      method: "POST", adminAuth: true, body: { capability_key: capabilityKey, policy, ...context }, signal,
    });
  },
  saveUnverifiedGroupPolicy(mode: 0 | 1 | 2) {
    return request<{ unverified_group_policy: 0 | 1 | 2 }>("/spaces/admin/permissions/group-participation", {
      method: "POST", adminAuth: true, body: { unverified_group_policy: mode },
    });
  },
  getCapability(key: string, expectedScope: string, signal?: AbortSignal) {
    return request<{ capabilities: Record<string, { allowed: boolean }> }>("/capabilities/me", {
      auth: true, query: { keys: key }, expectedScope, cache: "no-store", signal,
    });
  },
};
