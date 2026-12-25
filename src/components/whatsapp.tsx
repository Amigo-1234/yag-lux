/** Renders nothing until the owner adds a WhatsApp number in settings. */
export function WhatsAppLink({ number, text, children, className = "link font-semibold" }: { number: string; text: string; children: React.ReactNode; className?: string }) {
  const n = number.replace(/\D/g, ""); return n.length < 8 ? null : <a className={className} href={`https://wa.me/${n}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">{children}</a>;
}
