export function createTTLCache(ttlMs) {
  let value = null;
  let expiresAt = 0;

  return {
    get() {
      if (Date.now() < expiresAt) return value;
      return null;
    },
    getWithMeta() {
      if (Date.now() < expiresAt) {
        return { value, expiresAt };
      }
      return null;
    },
    
    set(v) {
      value = v;
      expiresAt = Date.now() + ttlMs;
    }
  };
}
