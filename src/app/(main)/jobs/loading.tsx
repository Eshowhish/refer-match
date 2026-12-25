export default function JobsLoading() {
  return (
    <div className="flex flex-1 flex-col gap-4 animate-pulse">
      <div className="h-11 w-full rounded-2xl bg-slate-200/70" />
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="space-y-3 rounded-2xl border border-slate-200/70 bg-white p-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-slate-200/70" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-24 rounded bg-slate-200/70" />
                <div className="h-3 w-16 rounded bg-slate-200/50" />
              </div>
            </div>
            <div className="h-4 w-full rounded bg-slate-200/60" />
            <div className="grid grid-cols-2 gap-2">
              <div className="h-11 rounded-xl bg-slate-200/70" />
              <div className="h-11 rounded-xl bg-slate-200/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
