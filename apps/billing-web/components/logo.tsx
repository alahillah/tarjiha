import Image from "next/image";

export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src="/brand/tarjiha-mark.svg"
        alt="Tarjiha"
        width={32}
        height={32}
        className={className}
        priority
      />
      <span className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
        Tarjiha
      </span>
    </span>
  );
}
