import { MosqueIcon } from "./icons";

export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className={`${className} inline-flex items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-sm ring-1 ring-emerald-900/10`}
      >
        <MosqueIcon className="h-4 w-4" />
      </span>
      <span className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
        Tarjiha
      </span>
    </span>
  );
}
