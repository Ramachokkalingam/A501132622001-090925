export type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";
export type LogStack = "backend" | "frontend";
export type LogPackage = 
  | "cache" | "controller" | "cron_job" | "domain" | "handler" | "repository" | "route" | "service"
  | "api" | "component" | "hook" | "state" | "style"
  | "auth" | "config" | "middleware" | "utils";

export interface LogInput {
  stack: LogStack;
  level: LogLevel;
  package: LogPackage;
  message: string;
}

export interface AuthConfig {
  email: string;
  name: string;
  rollNo: string;
  accessCode: string;
  clientID: string;
  clientSecret: string;
}

export interface LogResponse {
  logID: string;
  message: string;
}

export interface AuthResponse {
  token_type: string;
  access_token: string;
  expires_in: number;
}
