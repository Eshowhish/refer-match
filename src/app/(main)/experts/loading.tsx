export default function ExpertsLoading() {
  return (
    <div className="flex flex-1 flex-col gap-4 animate-pulse">
      <div className="h-11 w-full rounded-2xl bg-slate-200/70" />
      <div className="flex gap-2 overflow-hidden">
        <div className="h-8 w-16 rounded-full bg-slate-200/70" />
        <div className="h-8 w-20 rounded-full bg-slate-200/70" />
        <div className="h-8 w-20 rounded-full bg-slate-200/70" />
        <div className="h-8 w-20 rounded-full bg-slate-200/70" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-4"
          >
            <div className="h-11 w-11 shrink-0 rounded-xl bg-slate-200/70" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-32 rounded bg-slate-200/70" />
              <div className="h-3 w-24 rounded bg-slate-200/60" />
              <div className="h-3 w-44 rounded bg-slate-200/50" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
