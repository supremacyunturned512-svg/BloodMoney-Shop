import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { apiFetch } from '../lib/api';
import type { PublicConfig } from '../lib/types';

const fallbackConfig: PublicConfig = {
  discordUrl: 'https://discord.gg/A6a7XcfP9P',
  serverIp: '0.0.0.0',
  serverPort: '00000',
  launchDate: 'To be announced',
  status: 'In development',
};

interface SiteContextValue {
  config: PublicConfig;
  ready: boolean;
}

const SiteContext = createContext<SiteContextValue>({ config: fallbackConfig, ready: false });

export function SiteProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<PublicConfig>(fallbackConfig);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch<PublicConfig>('/api/config')
      .then((data) => {
        if (!cancelled && data && typeof data.discordUrl === 'string') {
          setConfig({ ...fallbackConfig, ...data });
        }
      })
      .catch(() => {
        // Keep fallback config if the API is unreachable.
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return <SiteContext.Provider value={{ config, ready }}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteContextValue {
  return useContext(SiteContext);
}
