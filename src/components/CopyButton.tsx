'use client';
// 글 화면 코드 블록의 복사 버튼({ code, copy: true }). 명령을 그대로 붙여 넣게 한다.
// 클립보드 API를 못 쓰는 곳(권한 거부, 오래된 브라우저)에서는 숨긴 글상자를 골라 복사한다.
import { useState } from 'react';

function fallback(text: string) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}

export default function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = fallback(text);
    }
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button type="button" className="btn ghost sm code-copy" aria-label={copied ? done : label} onClick={copy}>
      {copied ? done : label}
    </button>
  );
}
