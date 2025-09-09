import axios from "axios";
import { z } from "zod";
import type { LogInput, AuthConfig, LogResponse, AuthResponse } from "./types/index.js";

const BASE_URL = "http://20.244.56.144/evaluation-service";

const LogSchema = z.object({
  stack: z.enum(["backend", "frontend"]),
  level: z.enum(["debug", "info", "warn", "error", "fatal"]),
  package: z.enum([
    "cache", "controller", "cron_job", "domain", "handler", "repository", "route", "service",
    "api", "component", "hook", "state", "style",
    "auth", "config", "middleware", "utils"
  ]),
  message: z.string().min(1)
});

let cachedToken: { token: string; exp: number } | null = null;

/**
 * Get authentication token with caching
 */
async function getAuthToken(auth: AuthConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  
  // Return cached token if still valid (with 30s buffer)
  if (cachedToken && cachedToken.exp - 30 > now) {
    return cachedToken.token;
  }

  try {
    const response = await axios.post<AuthResponse>(`${BASE_URL}/auth`, auth, {
      timeout: 10000,
      headers: { "Content-Type": "application/json" }
    });

    cachedToken = {
      token: response.data.access_token,
      exp: response.data.expires_in
    };

    return cachedToken.token;
  } catch (error) {
    throw new Error(`Authentication failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Core logging function - sends logs to evaluation service
 */
export async function Log(
  stack: LogInput["stack"],
  level: LogInput["level"], 
  package_: LogInput["package"],
  message: string,
  auth?: AuthConfig
): Promise<string | null> {
  // Validate input according to specification
  const payload = LogSchema.parse({ stack, level, package: package_, message });
  
  // Use provided auth or default credentials
  const authConfig = auth || {
    email: "ramachokkalingam.a@amity.edu",
    name: "Ramachokkalingam S A",
    rollNo: "A501132622001",
    accessCode: "TqFnjH",
    clientID: "2e8d85f8-77ae-4113-a279-837a6a3d8f0d",
    clientSecret: "SJaueZUrwMXbZFJv"
  };

  try {
    const token = await getAuthToken(authConfig);
    
    const response = await axios.post<LogResponse>(`${BASE_URL}/logs`, payload, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      timeout: 10000
    });

    return response.data.logID || null;
  } catch (error) {
    // Production requirement: no console.log, fail silently
    return null;
  }
}

/**
 * Express middleware for request logging
 */
export function requestLogger(auth: AuthConfig) {
  return async (req: any, _res: any, next: any) => {
    const method = req.method || 'UNKNOWN';
    const url = req.originalUrl || req.url || '/';
    await Log("backend", "info", "middleware", `${method} ${url}`, auth);
    next();
  };
}

/**
 * Express middleware for error logging
 */
export function errorLogger(auth: AuthConfig) {
  return async (err: any, _req: any, _res: any, next: any) => {
    const message = err?.message || 'Unknown error occurred';
    await Log("backend", "error", "middleware", `Error: ${message}`, auth);
    next(err);
  };
}

// Export all types for consumers
export type { LogLevel, LogStack, LogPackage, LogInput, AuthConfig } from "./types/index.js";

export default { Log, requestLogger, errorLogger };
