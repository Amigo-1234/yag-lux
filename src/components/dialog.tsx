"use client";
import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
/** Native modal dialog: focus trapping, Escape and inert background come from the browser. */
export function Dialog({ open, onClose, className, label, children }: { open: boolean; onClose: () => void; className: string; label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), path = usePathname(), last = useRef(path);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  useEffect(() => { if (last.current !== path) { last.current = path; onClose(); } }, [path, onClose]);
  return <dialog ref={ref} aria-label={label} className={className} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>{open && children}</dialog>;
}
export const CloseButton = ({ onClick, className = "" }: { onClick: () => void; className?: string }) => <button type="button" onClick={onClick} className={`icon-btn ${className}`} aria-label="Close"><X size={26} strokeWidth={2.2} /></button>;
