'use client';

import { useEffect, useState } from 'react';

type Props = { href: string; login: string; open: string };

export default function WorkspaceLink({ href, login, open }: Props) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let pending: AbortController | undefined;
    async function refresh() {
      if (document.hidden) return;
      pending?.abort();
      const request = new AbortController();
      pending = request;
      try {
        const response = await fetch(new URL('/api/login-status', href), {
          credentials: 'include',
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(5000)]),
        });
        const status = response.ok ? await response.json() : null;
        if (!request.signal.aborted) {
          setSignedIn(typeof status?.signedIn === 'boolean' ? status.signedIn : null);
        }
      } catch {
        if (!request.signal.aborted) setSignedIn(null);
      }
    }
    const restore = (event: PageTransitionEvent) => { if (event.persisted) refresh(); };
    refresh();
    window.addEventListener('pageshow', restore);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      pending?.abort();
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [href]);

  return (
    <a className="btn workspace-link" href={href} rel="noreferrer">
      {signedIn === false ? login : signedIn ? <><span>{open}</span><span>Workspace ↗</span></> : 'Workspace'}
    </a>
  );
}
