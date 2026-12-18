// Save codes: the whole save turned into a short text code that can be copied to another device.
// Format: CMZ1.<base64url(deflate(json))>.<checksum> (compressed), or CM1.<base64url(json)>.<checksum>
// when the browser has no CompressionStream.
const b64url = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};
const checksum = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36).slice(0, 5).toUpperCase();
};
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function encodeSave(data) {
  const json = new TextEncoder().encode(JSON.stringify(data));
  let body, prefix;
  if (typeof CompressionStream !== 'undefined') {
    body = b64url(await pipe(json, new CompressionStream('deflate-raw')));
    prefix = 'CMZ1';
  } else {
    body = b64url(json);
    prefix = 'CM1';
  }
  return `${prefix}.${body}.${checksum(body)}`;
}

// Returns the save object, or throws an Error with a short player-facing message.
export async function decodeSave(code) {
  const clean = String(code || '').replace(/\s+/g, '');
  const parts = clean.split('.');
  if (parts.length !== 3 || !/^CMZ?1$/.test(parts[0])) throw new Error('THAT IS NOT A CURSED MAZE SAVE CODE');
  const [prefix, body, sum] = parts;
  if (checksum(body) !== sum.toUpperCase()) throw new Error('THE CODE IS INCOMPLETE OR MISTYPED');
  let bytes;
  try {
    bytes = unb64url(body);
    if (prefix === 'CMZ1') {
      if (typeof DecompressionStream === 'undefined') throw new Error('THIS BROWSER CANNOT READ THAT CODE');
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    }
  } catch (e) {
    throw new Error(e.message?.startsWith('THIS') ? e.message : 'THE CODE IS DAMAGED');
  }
  let data;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('THE CODE IS DAMAGED'); }
  const ok = data && typeof data === 'object' && Number.isFinite(data.unlocked) && Number.isFinite(data.coins) && data.upgrades && typeof data.upgrades === 'object';
  if (!ok) throw new Error('THE CODE HAS NO SAVE DATA IN IT');
  return data;
}
