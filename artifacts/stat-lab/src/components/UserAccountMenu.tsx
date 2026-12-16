import { useEffect, useId, useRef, useState } from 'react';
import { ClipboardList, Info, LogOut, UserRound, X } from 'lucide-react';
import { useClerk } from '@clerk/react';
import { Link, useLocation } from 'wouter';
import { useSessionUser } from '@/auth/session';
import { clerkEnabled } from '@/auth/clerk-config';
import { signOutAndClearTokens } from '@/auth/sign-out';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CURRENT_SOFTWARE } from '@/lib/software-versions';

type UserAccountMenuProps = {
  triggerClassName?: string;
  align?: 'start' | 'center' | 'end';
};

function SignOutMenuItem() {
  const { signOut } = useClerk();
  return (
    <DropdownMenuItem
      className="cursor-pointer gap-2 text-[#922f27] focus:bg-[#fdecec] focus:text-[#922f27]"
      onSelect={() => {
        void signOutAndClearTokens(signOut);
      }}
    >
      <LogOut size={14} />
      Sign out
    </DropdownMenuItem>
  );
}

function formatBuildDate(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function UserAccountMenu({
  triggerClassName = 'btn-icon',
  align = 'end',
}: UserAccountMenuProps) {
  const user = useSessionUser();
  const [, setLocation] = useLocation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const aboutTitleId = useId();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [aboutPos, setAboutPos] = useState<{ top: number; right: number } | null>(null);

  const placeAboutCard = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const cardWidth = 272;
    const cardHeight = cardRef.current?.offsetHeight || 240;
    const gap = 8;
    // Keep the card flush with the account menu on the right edge.
    const right = Math.max(12, window.innerWidth - rect.right);
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const top =
      spaceBelow >= cardHeight
        ? rect.bottom + gap
        : Math.max(12, rect.top - cardHeight - gap);
    setAboutPos({ top, right });
  };

  useEffect(() => {
    if (!aboutOpen) return;
    placeAboutCard();
    const frame = requestAnimationFrame(() => placeAboutCard());
    const onReposition = () => placeAboutCard();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAboutOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (cardRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setAboutOpen(false);
    };
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [aboutOpen]);

  if (!user) {
    return (
      <Link href="/sign-in" title="Sign in" aria-label="Sign in" className={triggerClassName}>
        <UserRound size={16} />
      </Link>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            title="Account menu"
            aria-label="Account menu"
            className={triggerClassName}
          >
            <UserRound size={16} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className="min-w-[10.5rem] border-[#d2dfe3] bg-white text-[#142a3d]">
          <DropdownMenuItem
            className="cursor-pointer gap-2 focus:bg-[#f4f8f8] focus:text-[#142a3d]"
            onSelect={() => setLocation('/account')}
          >
            <UserRound size={14} />
            View Account
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer gap-2 focus:bg-[#f4f8f8] focus:text-[#142a3d]"
            onSelect={() => setLocation('/account/audit')}
          >
            <ClipboardList size={14} />
            Audit
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer gap-2 focus:bg-[#f4f8f8] focus:text-[#142a3d]"
            onSelect={() => {
              placeAboutCard();
              setAboutOpen(true);
            }}
          >
            <Info size={14} />
            About
          </DropdownMenuItem>
          {clerkEnabled ? <SignOutMenuItem /> : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {aboutOpen && aboutPos ? (
        <div
          ref={cardRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={aboutTitleId}
          className="fixed z-[60] w-[17rem] rounded-xl border border-[#d2dfe3] bg-white p-4 shadow-lg"
          style={{ top: aboutPos.top, right: aboutPos.right }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">About</p>
              <h2 id={aboutTitleId} className="mt-1 text-sm font-bold text-[#142a3d]">
                {CURRENT_SOFTWARE.product}
              </h2>
            </div>
            <button
              type="button"
              className="rounded-md p-1 text-[#64748b] hover:bg-[#f4f8f8] hover:text-[#142a3d]"
              aria-label="Close about"
              onClick={() => setAboutOpen(false)}
            >
              <X size={14} />
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#52687a]">
            Property of {CURRENT_SOFTWARE.product}.
          </p>
          <dl className="mt-3 grid gap-1.5 text-xs text-[#40596b]">
            <div className="flex justify-between gap-3">
              <dt className="text-[#64748b]">Version</dt>
              <dd className="font-semibold text-[#142a3d]">{CURRENT_SOFTWARE.version}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#64748b]">Build date</dt>
              <dd className="font-semibold text-[#142a3d]">{formatBuildDate(CURRENT_SOFTWARE.buildDate)}</dd>
            </div>
          </dl>
          <button
            type="button"
            className="mt-4 w-full rounded-md bg-[#147b69] px-3 py-2 text-[11px] font-bold uppercase tracking-[.06em] text-white hover:bg-[#0f6556]"
            onClick={() => {
              setAboutOpen(false);
              setLocation('/software_versions');
            }}
          >
            Preview finer details
          </button>
        </div>
      ) : null}
    </>
  );
}
