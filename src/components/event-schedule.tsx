import { formatEventDate, formatEventTime, money, type ShootEvent } from "@/lib/platform";

/** Read-only list of a shoot's events, used in the quotation preview and on the client's page. */
export function EventSchedule({ events }: { events: ShootEvent[] }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-white">
      {events.map((e) => (
        <li key={e.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
          <div className="min-w-0">
            <strong>{e.name}</strong>
            {(e.location || e.services) && (
              <p className="mt-0.5 break-words text-xs text-muted-foreground">
                {[e.location, e.services].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
          <div className="text-right">
            <span className={e.date ? "font-medium" : "text-amber-700"}>{formatEventDate(e)}</span>
            {formatEventTime(e) && (
              <span className="mt-0.5 block text-xs text-muted-foreground">{formatEventTime(e)}</span>
            )}
            {e.price > 0 && <strong className="mt-0.5 block">{money(e.price)}</strong>}
          </div>
        </li>
      ))}
    </ul>
  );
}
