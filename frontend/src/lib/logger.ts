import axios from "axios";

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_BASE || "http://localhost:4000";

export type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";
export type LogPackage = "api" | "component" | "hook" | "state" | "style" | "auth" | "config" | "middleware" | "utils";

/**
 * Frontend logging utility that proxies through backend
 * This keeps authentication secrets secure on the server
 */
export async function logFrontend(
  level: LogLevel,
  package_: LogPackage,
  message: string
): Promise<boolean> {
  try {
    const response = await axios.post(`${BASE_URL}/proxy/logs`, {
      level,
      package: package_,
      message,
      stack: "frontend"
    }, {
      timeout: 5000
    });

    return response.data.success || false;
  } catch (error) {
    // Silently fail - no console.log allowed in production
    return false;
  }
}

/**
 * Log user interactions
 */
export const logInteraction = (action: string, details?: string) => {
  const message = details ? `${action}: ${details}` : action;
  return logFrontend("info", "component", message);
};

/**
 * Log API calls
 */
export const logApiCall = (endpoint: string, method: string, status?: number) => {
  const message = status 
    ? `${method} ${endpoint} - Status: ${status}`
    : `${method} ${endpoint}`;
  return logFrontend("info", "api", message);
};

/**
 * Log errors
 */
export const logError = (error: string, context?: string) => {
  const message = context ? `${context}: ${error}` : error;
  return logFrontend("error", "component", message);
};
