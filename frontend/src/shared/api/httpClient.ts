import "client-only";
import axios, { AxiosError, AxiosInstance, AxiosRequestConfig, InternalAxiosRequestConfig } from "axios";
import { jwtDecode, JwtPayload } from "jwt-decode";
import { API_ROUTES } from "@/src/shared/config/routes.config";
import { syncBus } from "@/src/shared/storage/broadcastChannel";

export type Role = "patient" | "doctor";
export interface Session {
  accessToken: string;
  userId: string;
  role: Role;
  name?: string;
  email?: string;
  avatar?: string;
}
interface RefreshResponse {
  accessToken?: string;
  userId?: string;
  role?: unknown;
  name?: string;
  email?: string;
  avatar?: string;
}
declare module "axios" {
  interface AxiosRequestConfig {
    skipAuth?: boolean;
    _retry?: boolean;
  }
}

const REFRESH_REUSE_WINDOW_MS = 5_000;
const REFRESH_FAIL_COOLDOWN_MS = 3_000;
const EXPIRY_SKEW_MS = 30_000;
const REFRESH_LOCK_NAME = "telehealth_auth_refresh_lock_v1";
const HMR_KEY = "__telehealthHttpUnsub__";

export function decodeJwt(token: string): JwtPayload | null {
  try {
    return jwtDecode(token);
  } catch {
    return null;
  }
}

export const decodeJwtSub = (token: string): string | undefined => decodeJwt(token)?.sub;
const isRole = (v: unknown): v is Role => v === "patient" || v === "doctor";
const isExpiringSoon = (token: string) => {
  const exp = decodeJwt(token)?.exp;
  return typeof exp === "number" && exp * 1000 - Date.now() < EXPIRY_SKEW_MS;
};

let inMemoryAccessToken: string | null = null;
let inMemoryRole: Role | null = null;
let lastRefreshedAt = 0;
let lastSession: Session | null = null;

export const getAccessToken = (): string | null => inMemoryAccessToken;
export const setAccessToken = (token: string | null, role?: Role): void => {
  inMemoryAccessToken = token;
  if (token) { lastRefreshedAt = Date.now(); if (role) inMemoryRole = role; }
  else { inMemoryRole = null; lastRefreshedAt = 0; lastSession = null; }
};

function isValidSession(v: unknown): v is Session {
  if (!v || typeof v !== "object") return false;
  const s = v as Partial<Session>;
  return typeof s.accessToken === "string" && !!s.accessToken && typeof s.userId === "string" && isRole(s.role) && decodeJwtSub(s.accessToken) === s.userId;
}

function applySession(session: Session): void {
  setAccessToken(session.accessToken, session.role);
  lastSession = session;
}

function getReusableSession(): Session | null {
  if (!lastSession || !inMemoryAccessToken) return null;
  if (Date.now() - lastRefreshedAt >= REFRESH_REUSE_WINDOW_MS) return null;
  if (decodeJwtSub(inMemoryAccessToken) !== lastSession.userId) return null;
  return { ...lastSession, accessToken: inMemoryAccessToken, role: inMemoryRole ?? lastSession.role };
}

function buildSession(data: RefreshResponse | null | undefined): Session {
  if (!data?.accessToken) throw new Error("Không nhận được access token từ server");
  const userId = data.userId ?? decodeJwtSub(data.accessToken);
  if (!userId) throw new Error("Không giải mã được thông tin phiên đăng nhập");
  if (data.role !== undefined && !isRole(data.role)) throw new Error("Role không hợp lệ từ server");
  return { accessToken: data.accessToken, userId, role: (data.role as Role | undefined) ?? inMemoryRole ?? lastSession?.role ?? "patient", name: data.name, email: data.email, avatar: data.avatar };
}

const createAxios = (timeout: number): AxiosInstance => axios.create({ baseURL: API_ROUTES.BASE_URL, timeout, withCredentials: true, headers: { "Content-Type": "application/json" } });
type UnauthorizedCallback = () => void | Promise<void>;

export class HttpClient {
  public readonly client = createAxios(30_000);
  public readonly rawClient = createAxios(15_000);

  async get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> { return (await this.client.get<T>(url, config)).data; }
  async post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> { return (await this.client.post<T>(url, data, config)).data; }
  async put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> { return (await this.client.put<T>(url, data, config)).data; }
  async patch<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> { return (await this.client.patch<T>(url, data, config)).data; }
  async delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> { return (await this.client.delete<T>(url, config)).data; }
  private onUnauthorized: UnauthorizedCallback | null = null;
  private activeRefreshPromise: Promise<Session | null> | null = null;
  private unauthorizedPromise: Promise<void> | null = null;
  private lastRefreshFailedAt = 0;
  private unsubscribeSync: (() => void) | null = null;

  constructor() {
    this.setupInterceptors();
    this.setupCrossTabSync();
  }

  setUnauthorizedHandler(handler: UnauthorizedCallback | null): void { this.onUnauthorized = handler; }
  dispose(): void { this.unsubscribeSync?.(); this.unsubscribeSync = null; }

  refreshSession(): Promise<Session | null> {
    if (this.activeRefreshPromise) return this.activeRefreshPromise;
    const p = this.runExclusive(() => this.executeRefresh()).finally(() => { this.activeRefreshPromise = null; });
    this.activeRefreshPromise = p;
    return p;
  }

  private async runExclusive<T>(task: () => Promise<T>): Promise<T> {
    if (typeof navigator === "undefined" || !navigator.locks) return task();
    return await navigator.locks.request(REFRESH_LOCK_NAME, task);
  }

  private async executeRefresh(): Promise<Session | null> {
    const reusable = getReusableSession();
    if (reusable) return reusable;
    try {
      const { data } = await this.rawClient.post<RefreshResponse>(API_ROUTES.AUTH.REFRESH);
      const session = buildSession(data);
      if (!session.name && !session.email && !session.avatar) {
        try {
          const profile = await this.rawClient.get<RefreshResponse>(API_ROUTES.AUTH.PROFILE, {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }).then((r) => r.data);
          session.name = profile.name;
          session.email = profile.email;
          session.avatar = profile.avatar;
          if (isRole(profile.role)) session.role = profile.role;
        } catch {
          // Giữ session tối thiểu; UI sẽ hiển thị theo email/avatar nếu có sau này.
        }
      }
      applySession(session);
      this.lastRefreshFailedAt = 0;
      syncBus.broadcast({ type: "AUTH_TOKEN_REFRESHED", payload: { session } });
      return session;
    } catch (err) {
      const status = (err as AxiosError)?.response?.status;
      if (status === 401 || status === 403) {
        setAccessToken(null);
        this.lastRefreshFailedAt = Date.now();
        return null;
      }
      console.warn("[httpClient] refresh failed", err);
      return null;
    }
  }

  private inRefreshCooldown(): boolean { return Date.now() - this.lastRefreshFailedAt < REFRESH_FAIL_COOLDOWN_MS; }

  private handleUnauthorized(): Promise<void> {
    if (!this.unauthorizedPromise) {
      this.unauthorizedPromise = (async () => {
        try { await this.onUnauthorized?.(); } catch (err) { console.error("[httpClient] unauthorized handler lỗi", err); }
        finally { this.unauthorizedPromise = null; }
      })();
    }
    return this.unauthorizedPromise;
  }

  private setupCrossTabSync(): void {
    if (typeof window === "undefined") return;
    const g = globalThis as unknown as Record<string, (() => void) | undefined>;
    g[HMR_KEY]?.();
    this.unsubscribeSync = syncBus.subscribe((event) => {
      if (event.type === "AUTH_TOKEN_REFRESHED") {
        const session = (event.payload as { session?: unknown } | undefined)?.session;
        if (isValidSession(session)) applySession(session);
      } else if (event.type === "AUTH_LOGOUT") {
        setAccessToken(null);
      }
    });
    g[HMR_KEY] = this.unsubscribeSync;
  }

  private setupInterceptors(): void {
    this.client.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
      if (config.skipAuth) return config;
      if (!inMemoryAccessToken && this.inRefreshCooldown()) {
        throw new axios.AxiosError("Phiên đăng nhập không hợp lệ", "ERR_CANCELED", config);
      }
      if (inMemoryAccessToken && isExpiringSoon(inMemoryAccessToken)) {
        try { await this.refreshSession(); } catch { }
      }
      if (inMemoryAccessToken) config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
      return config;
    });

    this.client.interceptors.response.use(
      (res) => res,
      async (error: AxiosError) => {
        const original = error.config as (InternalAxiosRequestConfig & AxiosRequestConfig) | undefined;
        const status = error.response?.status;
        if (!original || original.skipAuth || original._retry || (status !== 401 && status !== 403)) return Promise.reject(error);
        original._retry = true;
        try {
          const session = await this.refreshSession();
          if (!session) { await this.handleUnauthorized(); return Promise.reject(error); }
          original.headers = original.headers ?? {};
          original.headers.Authorization = `Bearer ${session.accessToken}`;
          return this.client(original);
        } catch (refreshErr) {
          return Promise.reject(refreshErr);
        }
      },
    );
  }
}

const hmr = globalThis as unknown as { __telehealthHttpClient__?: HttpClient };
export const http = hmr.__telehealthHttpClient__ ?? new HttpClient();
if (process.env.NODE_ENV !== "production") hmr.__telehealthHttpClient__ = http;