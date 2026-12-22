"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const ClawdCrab = dynamic(
  () => import("./clawd-crab").then((module) => module.ClawdCrab),
  { ssr: false }
);

export function DeferredClawdCrab({ sign }: { sign: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShow(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  return show ? <ClawdCrab sign={sign} /> : null;
}
