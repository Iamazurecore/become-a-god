import { useEffect, useState } from 'react';
import { Check, MoreVertical, PlusSquare, Share } from 'lucide-react';
import { Button, Card, PageHeader, Section } from '@/components/ui';

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function Install() {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
    };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  return (
    <div>
      <PageHeader back title="Install Become a God" sub="Installed, it opens full-screen from your Home Screen, works offline and keeps your data on the device." />
      <div className="px-5 tab:px-0">
        {standalone ? (
          <Card className="mt-6 flex items-center gap-3 border-accent/30">
            <Check className="text-accent" />
            <div className="text-[15px]">You’re using the installed app.</div>
          </Card>
        ) : deferred ? (
          <Card className="mt-6">
            <p className="text-[14px] text-mute">Your browser supports one-tap install.</p>
            <Button
              className="mt-4"
              block
              onClick={async () => {
                await deferred.prompt();
                await deferred.userChoice;
                setDeferred(null);
              }}
            >
              Install app
            </Button>
          </Card>
        ) : null}

        <Section title={ios ? 'iPhone & iPad (Safari)' : 'iPhone & iPad'}>
          <Card>
            <ol className="space-y-4 text-[15px]">
              <li className="flex gap-3">
                <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ash-2 text-[13px] text-accent">1</span>
                <span>
                  Open this page in <strong>Safari</strong> (on iOS 16.4+ other browsers like Chrome also offer “Add to Home Screen” in their share menu).
                </span>
              </li>
              <li className="flex gap-3">
                <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ash-2 text-[13px] text-accent">2</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  Tap the <Share size={16} className="inline text-accent" /> <strong>Share</strong> button.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ash-2 text-[13px] text-accent">3</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  Scroll and choose <PlusSquare size={16} className="inline text-accent" /> <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ash-2 text-[13px] text-accent">4</span>
                <span>
                  Keep <strong>Open as Web App</strong> on, tap <strong>Add</strong>, then open it from your Home Screen.
                </span>
              </li>
            </ol>
          </Card>
        </Section>

        <Section title="Android & desktop (Chrome, Edge)">
          <Card>
            <p className="flex flex-wrap items-center gap-1.5 text-[15px]">
              Use the install icon in the address bar, or open the browser menu <MoreVertical size={16} className="inline text-accent" /> and choose <strong>Install app</strong>.
            </p>
          </Card>
        </Section>

        <Section title="Good to know">
          <Card>
            <ul className="space-y-2.5 text-[14px] leading-relaxed text-mute">
              <li>• Data lives in the installed app’s storage on this device. The installed app and the Safari tab keep separate data on iPhone — after installing, use the Home Screen app and restore a backup if you trained in Safari first.</li>
              <li>• iOS may clear website data that hasn’t been used for several weeks. Installing to the Home Screen and exporting a backup regularly keeps your history safe.</li>
              <li>• Notifications on iPhone require iOS 16.4 or later and the installed app.</li>
              <li>• The exercise library, workout player, timers and logging all work offline.</li>
            </ul>
          </Card>
        </Section>
      </div>
    </div>
  );
}
