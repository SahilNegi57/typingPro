export function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem("tp:" + key) ?? "null");
  } catch {
    return null;
  }
}

export function save(key: string, data: unknown) {
  try {
    localStorage.setItem("tp:" + key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function list(key: string): unknown[] {
  const data = read(key);
  return Array.isArray(data) ? data : [];
}
