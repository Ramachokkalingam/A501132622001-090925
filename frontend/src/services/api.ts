import axios from "axios";
import { logApiCall, logError } from "../lib/logger";

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_BASE || "http://localhost:4000";

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

export interface CreateUrlRequest {
  url: string;
  validity?: number;
  shortcode?: string;
}

export interface CreateUrlResponse {
  shortLink: string;
  shortcode: string;
  originalUrl: string;
  expiry: string;
  createdAt: string;
}

export interface UrlStats {
  shortcode: string;
  originalURL: string;
  createdAt: string;
  expiry: string;
  isExpired: boolean;
  totalClicks: number;
  clicks: Array<{
    id: string;
    timestamp: string;
    referrer: string;
    location: string;
    userAgent: string;
  }>;
}

/**
 * Create a new short URL
 */
export async function createShortUrl(data: CreateUrlRequest): Promise<CreateUrlResponse> {
  try {
    await logApiCall("/shorturls", "POST");
    
    const response = await api.post<CreateUrlResponse>("/shorturls", data);
    
    await logApiCall("/shorturls", "POST", response.status);
    return response.data;
  } catch (error: any) {
    await logError(`Failed to create short URL: ${error.message}`, "createShortUrl");
    throw error;
  }
}

/**
 * Get statistics for a short URL
 */
export async function getUrlStats(shortcode: string): Promise<UrlStats> {
  try {
    await logApiCall(`/shorturls/${shortcode}`, "GET");
    
    const response = await api.get<UrlStats>(`/shorturls/${shortcode}`);
    
    await logApiCall(`/shorturls/${shortcode}`, "GET", response.status);
    return response.data;
  } catch (error: any) {
    await logError(`Failed to get stats for ${shortcode}: ${error.message}`, "getUrlStats");
    throw error;
  }
}

/**
 * Test backend connectivity
 */
export async function healthCheck(): Promise<boolean> {
  try {
    await logApiCall("/health", "GET");
    
    const response = await api.get("/health");
    
    await logApiCall("/health", "GET", response.status);
    return response.data.ok || false;
  } catch (error: any) {
    await logError(`Health check failed: ${error.message}`, "healthCheck");
    return false;
  }
}
