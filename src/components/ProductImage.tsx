"use client";

import { useState } from "react";

export default function ProductImage({ src, size = "h-16 w-16" }: { src?: string | null; size?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className={`${size} flex shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-2xl`}>🛍️</div>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${size} shrink-0 rounded-xl bg-white object-contain`}
    />
  );
}
