import { useEffect } from 'react';
import { Link } from 'wouter';
import {
  CURRENT_SOFTWARE,
  SOFTWARE_LICENSES,
  SOFTWARE_VERSIONS,
} from '@/lib/software-versions';

function formatReleaseDate(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function SoftwareVersionsPage() {
  useEffect(() => {
    document.title = 'Software versions · IFRS Metrics';
  }, []);

  return (
    <main className="min-h-[100dvh] bg-[#eef4f6] text-[#142a3d]">
      <header className="border-b border-[#d2dfe3] bg-white">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#147b69]">IFRS Metrics</p>
            <h1 className="mt-1 text-xl font-bold tracking-tight">Software versions</h1>
          </div>
          <Link
            href="/workspace"
            className="rounded-md border border-[#d2dfe3] bg-white px-3 py-1.5 text-xs font-semibold text-[#40596b] hover:bg-[#f4f8f8]"
          >
            Back to workspace
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
        <section className="rounded-xl border border-[#d2dfe3] bg-white p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#64748b]">Current build</p>
          <p className="mt-2 text-sm text-[#40596b]">
            Property of <strong className="text-[#142a3d]">{CURRENT_SOFTWARE.product}</strong>
          </p>
          <p className="mt-1 text-sm text-[#40596b]">
            Version <strong className="text-[#142a3d]">{CURRENT_SOFTWARE.version}</strong>
            <span className="mx-2 text-[#cbd5e1]">·</span>
            Build date <strong className="text-[#142a3d]">{formatReleaseDate(CURRENT_SOFTWARE.buildDate)}</strong>
          </p>
        </section>

        <section className="flex min-h-0 flex-1 flex-col">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="text-sm font-bold text-[#142a3d]">Release history</h2>
            <p className="text-[11px] text-[#64748b]">Scroll for earlier builds</p>
          </div>
          <div className="max-h-[min(52vh,28rem)] space-y-3 overflow-y-auto rounded-xl border border-[#d2dfe3] bg-white p-3 shadow-sm">
            {SOFTWARE_VERSIONS.map((release) => (
              <article
                key={release.releaseDate}
                className="rounded-lg border border-[#e4eef1] bg-[#f8fbfb] p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#142a3d]">
                    {formatReleaseDate(release.releaseDate)}
                  </h3>
                  <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[#147b69]">
                    Release
                  </p>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#52687a]">{release.description}</p>
                {release.changes.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {release.changes.map((change) => (
                      <li key={change} className="flex gap-2 text-xs text-[#40596b]">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#147b69]" aria-hidden />
                        <span>{change}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-sm font-bold text-[#142a3d]">Licenses</h2>
          <div className="max-h-[min(36vh,18rem)] space-y-2 overflow-y-auto rounded-xl border border-[#d2dfe3] bg-white p-3 shadow-sm">
            {SOFTWARE_LICENSES.map((entry) => (
              <div
                key={entry.name}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#e4eef1] px-3 py-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-[#142a3d]">{entry.name}</p>
                  {entry.note ? (
                    <p className="mt-0.5 text-[11px] text-[#64748b]">{entry.note}</p>
                  ) : null}
                </div>
                <p className="text-[11px] font-semibold text-[#147b69]">{entry.license}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
