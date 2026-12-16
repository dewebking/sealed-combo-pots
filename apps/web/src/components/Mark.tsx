export function Mark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#ff5c39" />
      <circle cx="24" cy="24" r="16" fill="none" stroke="#1a0c08" strokeWidth="1.4" />
      <path d="M24 10c2 6 2 8 0 14 6-2 10-1 14 3-6 1-8 3-10 8-2-6-4-8-10-8 5-3 8-4 14-3-2-6-2-8-0-14z" fill="#ffc857" />
      <path d="M16 38c4 3 12 3 16 0" fill="none" stroke="#1a0c08" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
