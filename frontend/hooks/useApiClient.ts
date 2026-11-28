"use client";

import { useMemo } from "react";
import { apiClient } from "../lib/apiClient";
import { useAuth } from "../context/AuthContext";

/**
 * Client-side apiClient bound to the token from useAuth() (design §4.2, §8.6).
 * The browser base URL is chosen inside lib/apiClient.ts.
 */

export interface BoundRequestOptions {
  signal?: AbortSignal;
}

export interface BoundApiClient {
  get: <T>(path: string, options?: BoundRequestOptions) => Promise<T>;
  post: <T>(path: string, body?: unknown, options?: BoundRequestOptions) => Promise<T>;
  patch: <T>(path: string, body?: unknown, options?: BoundRequestOptions) => Promise<T>;
  delete: <T>(path: string, options?: BoundRequestOptions) => Promise<T>;
}

export function useApiClient(): BoundApiClient {
  const { token } = useAuth();

  return useMemo<BoundApiClient>(
    () => ({
      get: (path, options = {}) => apiClient.get(path, { ...options, token }),
      post: (path, body, options = {}) => apiClient.post(path, body, { ...options, token }),
      patch: (path, body, options = {}) => apiClient.patch(path, body, { ...options, token }),
      delete: (path, options = {}) => apiClient.delete(path, { ...options, token }),
    }),
    [token],
  );
}
