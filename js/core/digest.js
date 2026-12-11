// Prüfsumme über einen Wert (Paket „Replays“): reines JavaScript ohne node:crypto, damit Browser und Node dieselbe Zahl rechnen.
// Zahlen gehen exakt ein (als Text), Typed Arrays als Bytes, Objekte mit sortierten Schlüsseln, Maps und Sets als Listen, Funktionen nicht.
// Dieselbe Zuführung wie die SHA-1-Prüfsummen in test/golden.test.js, aber mit einem schnellen 2 × 32-Bit-Hash (cyrb53-Art), 12 Hex-Zeichen.
// Kein DOM. Export: digest.

/** Laufender Hash aus zwei 32-Bit-Hälften. */
function hasher() {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const byte = (b) => {
    h1 = Math.imul(h1 ^ b, 2654435761);
    h2 = Math.imul(h2 ^ b, 1597334677);
  };
  return {
    text(s) {
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        byte(c & 0xff);
        if (c > 0xff) byte(c >>> 8);
      }
    },
    bytes(u8) {
      for (let i = 0; i < u8.length; i++) byte(u8[i]);
    },
    /** 12 Hex-Zeichen (48 Bit) aus beiden Hälften, nach einer Durchmischung. */
    hex() {
      let a = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      let b = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      a >>>= 0;
      b >>>= 0;
      return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).slice(0, 12);
    },
  };
}

/** Prüfsumme (12 Hex-Zeichen) über einen Wert (siehe Kopf). Zyklen gehen als „@“ ein. */
export function digest(value) {
  const h = hasher();
  const seen = new WeakSet();
  const feed = (v) => {
    if (v === null || v === undefined) return h.text(`${v};`);
    const t = typeof v;
    if (t === 'number' || t === 'boolean' || t === 'bigint') return h.text(`${Object.is(v, -0) ? '-0' : String(v)};`);
    if (t === 'string') return h.text(`s${v.length}:${v};`);
    if (t === 'function' || t === 'symbol') return;
    if (seen.has(v)) return h.text('@;');
    seen.add(v);
    if (ArrayBuffer.isView(v)) {
      h.text(`${v.constructor.name}${v.length}:`);
      return h.bytes(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    }
    if (Array.isArray(v)) {
      h.text(`[${v.length}`);
      v.forEach(feed);
      return h.text(']');
    }
    if (v instanceof Map) return feed([...v.entries()]);
    if (v instanceof Set) return feed([...v]);
    h.text('{');
    for (const k of Object.keys(v).sort()) {
      h.text(`${k}=`);
      feed(v[k]);
    }
    return h.text('}');
  };
  feed(value);
  return h.hex();
}
