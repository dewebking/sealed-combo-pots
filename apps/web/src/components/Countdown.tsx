import { useEffect, useState } from "react";

export function Countdown({ to }: { to: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const left = Math.max(0, to * 1000 - now);
  if (left === 0) return <span>closed</span>;
  const total = Math.floor(left / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
  return <time dateTime={new Date(to * 1000).toISOString()}>{clock}</time>;
}
