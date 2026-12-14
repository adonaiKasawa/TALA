"use client";
import { profileError } from "./contracts";
import { useCallback, useEffect, useState } from "react";
import type { Send } from "../types";
import type { ProfileOverview } from "./contracts";
export function useProfileOverview(username: string, send: Send) {
  const [overview, setOverview] = useState<ProfileOverview | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  const path =
    "/api/community/profiles/" + encodeURIComponent(username) + "/overview";
  useEffect(() => {
    if (!username) return;
    let active = true;
    void send(path)
      .then((value) => {
        if (active) {
          setOverview(value as ProfileOverview);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(profileError(failure));
      });
    return () => {
      active = false;
    };
  }, [username, path, send, attempt]);
  const refresh = useCallback(async () => {
    try {
      const next = (await send(path)) as ProfileOverview;
      setOverview(next);
      setError("");
      return next;
    } catch (failure) {
      setOverview(null);
      setError(profileError(failure));
      throw failure;
    }
  }, [send, path]);
  return {
    overview,
    error,
    refresh,
    retry: () => {
      setOverview(null);
      setError("");
      setAttempt((value) => value + 1);
    },
  };
}
