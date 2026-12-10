import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Script from 'next/script';

type TurnstileApi = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
};

export type TurnstileHandle = {
  reset: () => void;
};

type TurnstileFieldProps = {
  language: 'pl' | 'en';
  onToken: (token: string) => void;
};

function turnstileApi(): TurnstileApi | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & { turnstile?: TurnstileApi }).turnstile;
}

const TurnstileField = forwardRef<TurnstileHandle, TurnstileFieldProps>(({ language, onToken }, ref) => {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef('');
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const [scriptReady, setScriptReady] = useState(false);

  useImperativeHandle(ref, () => ({
    reset: () => {
      const api = turnstileApi();
      if (widgetIdRef.current && api) api.reset(widgetIdRef.current);
      onTokenRef.current('');
    },
  }), []);

  useEffect(() => {
    if (turnstileApi()) setScriptReady(true);
  }, []);

  useEffect(() => {
    if (!scriptReady || !siteKey || !containerRef.current || widgetIdRef.current) return undefined;
    const api = turnstileApi();
    if (!api) return undefined;

    widgetIdRef.current = api.render(containerRef.current, {
      sitekey: siteKey,
      theme: 'light',
      language,
      callback: (token: string) => onTokenRef.current(token),
      'expired-callback': () => onTokenRef.current(''),
      'error-callback': () => onTokenRef.current(''),
    });

    return () => {
      const current = turnstileApi();
      if (widgetIdRef.current && current) current.remove(widgetIdRef.current);
      widgetIdRef.current = '';
    };
  }, [language, scriptReady, siteKey]);

  if (!siteKey) return null;

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
      />
      <div ref={containerRef} className="mt-6 min-h-[65px]" />
    </>
  );
});

TurnstileField.displayName = 'TurnstileField';

export default TurnstileField;
