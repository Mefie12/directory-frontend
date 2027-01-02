"use client";

import { useCallback, useEffect, useState } from "react";
import { getOrganizationIndustries } from "@/lib/api";
import { getAuthToken } from "@/lib/client-auth";
import type { OrganizationIndustry } from "@/types/organization";

// The dashboard header and the settings form both need this list, and the API allows
// only a small number of requests a minute, so they share one request for a while.
const REUSE_MS = 60_000;
let shared: { at: number; request: Promise<OrganizationIndustry[]> } | null = null;

function fetchIndustries(): Promise<OrganizationIndustry[]> {
  if (!shared || Date.now() - shared.at > REUSE_MS) {
    const request = getOrganizationIndustries(getAuthToken() ?? undefined);
    shared = { at: Date.now(), request };
    // A failure is not reused, so "Try again" really tries again.
    request.catch(() => {
      shared = null;
    });
  }
  return shared.request;
}

/** The industries admins currently offer. Pass `enabled: false` to skip the request. */
export function useOrganizationIndustries(enabled = true) {
  const [industries, setIndustries] = useState<OrganizationIndustry[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [failed, setFailed] = useState(false);

  // State is only set in the request's callbacks, never synchronously in the effect.
  const load = useCallback(
    () =>
      fetchIndustries()
        .then((result) => {
          setIndustries(result);
          setFailed(false);
        })
        .catch(() => setFailed(true))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    if (enabled) void load();
  }, [enabled, load]);

  const reload = useCallback(() => {
    setLoading(true);
    setFailed(false);
    return load();
  }, [load]);

  return { industries, loading, failed, reload };
}
