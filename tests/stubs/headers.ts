export const jar = new Map<string, string>();
export const cookies = async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string | { name: string }) => void jar.delete(typeof k === "string" ? k : k.name) });
export const headers = async () => new Headers();
