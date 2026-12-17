'use client';

import { useEffect, useRef, useState } from 'react';

type Props = {
  origin: string;
  locale: string;
  snapshot: () => string;
  labels: { handoff: string; wait: string; failed: string };
};

export default function WorkspaceTransfer({ origin, locale, snapshot, labels }: Props) {
  const cancel = useRef<() => void>(() => {});
  const [status, setStatus] = useState('');
  useEffect(() => () => cancel.current(), []);

  function send() {
    cancel.current();
    const text = snapshot();
    if (new Blob([text]).size > 5 * 1024 * 1024) return setStatus(labels.failed);
    const tab = window.open(origin + '/make/flow?locale=' + locale, '_blank');
    if (!tab) return setStatus(labels.failed);
    setStatus(labels.wait);
    const timeout = window.setTimeout(() => {
      cancel.current();
      setStatus(labels.failed);
    }, 300000);
    function receive(event: MessageEvent) {
      if (event.source !== tab || event.origin !== origin) return;
      if (event.data === 'axioth.flow.ready.v1') {
        tab?.postMessage({ type: 'axioth.flow.draft.v1', text }, origin);
      } else if (event.data === 'axioth.flow.received.v1') {
        cancel.current();
        setStatus('');
      }
    }
    window.addEventListener('message', receive);
    cancel.current = () => {
      clearTimeout(timeout);
      window.removeEventListener('message', receive);
    };
  }

  return <>
    <button className="btn sm" type="button" onClick={send}>{labels.handoff} ↗</button>
    {status && <span className="small muted" role="status">{status}</span>}
  </>;
}
