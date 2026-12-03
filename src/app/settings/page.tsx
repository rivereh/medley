import Link from "next/link";
import { Suspense } from "react";
import { DataTransfer } from "@/components/data-transfer";
import { FeedTypesSetting } from "@/components/feed-types-setting";
import { GlowSetting } from "@/components/glow-setting";
import { MediaTypesSetting } from "@/components/media-types-setting";
import { RatingScaleSetting } from "@/components/rating-scale-setting";
import { TimeZoneCheck } from "@/components/time-zone-check";
import { UpdateStatus } from "@/components/update-notice";
import { parseTypes } from "@/lib/labels";
import { getCurrentUser } from "@/lib/user";

export default function SettingsPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const user = await getCurrentUser();
  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-4">
        <div className="flex items-center gap-3">
          <span
            className="flex size-9 items-center justify-center rounded-full text-sm font-bold text-black"
            style={{ backgroundColor: user.color }}
            aria-hidden
          >
            {user.username.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <h2 className="font-semibold">Profile: {user.username}</h2>
            <p className="text-sm text-muted">
              These settings and your list belong to this profile.
            </p>
          </div>
        </div>
        <Link
          href="/admin"
          className="rounded-lg bg-background px-4 py-2 text-sm font-medium hover:bg-white/10"
        >
          Admin panel
        </Link>
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface p-4">
        <div>
          <h2 className="font-semibold">Media types</h2>
          <p className="text-sm text-muted">
            Turn off what you don’t track. Turned-off types aren’t searched (so their API keys
            aren’t needed) or shown anywhere for this profile.
          </p>
        </div>
        <MediaTypesSetting
          disabled={parseTypes(user.disabledTypes)}
          keepCompleted={user.keepDisabledCompleted}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface p-4">
        <div>
          <h2 className="font-semibold">Rating format</h2>
          <p className="text-sm text-muted">
            How ratings are shown and entered. Switching never changes your existing ratings.
          </p>
        </div>
        <RatingScaleSetting current={user.ratingScale} />
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface p-4">
        <h2 className="font-semibold">Appearance</h2>
        <GlowSetting current={user.achievementGlow} />
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface p-4">
        <div>
          <h2 className="font-semibold">What My list shows</h2>
          <p className="text-sm text-muted">
            Hide types you don’t want in the list or the grid. Picking a type in My list’s Type
            filter still shows it.
          </p>
        </div>
        <FeedTypesSetting
          hiddenList={parseTypes(user.hiddenListTypes)}
          hiddenGrid={parseTypes(user.hiddenGridTypes)}
          disabled={parseTypes(user.disabledTypes)}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface p-4">
        <h2 className="font-semibold">Your data</h2>
        <DataTransfer />
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface p-4">
        <h2 className="font-semibold">Time zone</h2>
        <TimeZoneCheck serverZone={Intl.DateTimeFormat().resolvedOptions().timeZone} />
      </section>

      <section id="updates" className="flex flex-col gap-3 rounded-lg bg-surface p-4">
        <h2 className="font-semibold">Updates</h2>
        <UpdateStatus />
      </section>
    </>
  );
}
