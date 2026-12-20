"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type AdminPageActionsContextValue = {
  slot: HTMLElement | null;
  setSlot: (element: HTMLElement | null) => void;
};

const AdminPageActionsContext =
  createContext<AdminPageActionsContextValue | null>(null);

export function AdminPageActionsProvider({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const value = useMemo(() => ({ slot, setSlot }), [slot]);
  return (
    <AdminPageActionsContext.Provider value={value}>
      {children}
    </AdminPageActionsContext.Provider>
  );
}

export function AdminPageActionsSlot({ className }: { className?: string }) {
  const context = useContext(AdminPageActionsContext);
  const setSlot = context?.setSlot;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!setSlot) return;
    setSlot(containerRef.current);
    return () => setSlot(null);
  }, [setSlot]);

  if (!context) return null;
  return <div ref={containerRef} className={className} />;
}

export function AdminPageActions({ children }: { children: ReactNode }) {
  const context = useContext(AdminPageActionsContext);
  if (!context?.slot) return null;
  return createPortal(children, context.slot);
}
