// The browser on the D2 in this page: its pages, by the real browser's own fetch. No server of ours is in between.
//
// The module asks for an address and reads the answer's bytes (sim_d2.cpp, PageNet). It GETs, and nothing else: no
// cookies, no referrer, nothing of the visitor. Two things a D2 can do a web page cannot:
//
//   Read any site. A site has to allow it (CORS); most do not. The page then says so.
//   Follow a redirect without seeing where to. So none is followed: it could lead to a machine in the visitor's own
//   network, which no page shown here may reach. For the same reason only https is asked for (a router or a
//   printer has no certificate for a name on the net), and no local name or number (far(), and before it wb_addr.cpp).
//
// WHAT IS LEFT. A name on the net may turn into a local number, and only the browser itself sees that.
// `targetAddressSpace` tells it to refuse: Chromium 148 then shakes hands with the machine and sends it nothing (tried
// with a certificate that was good). A browser that does not know the word sends the bare GET, if the machine has a good
// certificate for that name. Without
// scripts somebody has to press a link for that; what loads by itself are only small pictures of the very site the page
// came from. With JavaScript turned on (it is off at first) script files of that same site load by themselves too, no
// others (JsHost::own_site), and a script may go on to another page, up to three times until somebody presses something.

export const WHY = { REFUSED: -2, CLOSED: -3, SENT_ON: -4, OFFLINE: -5, LATE: -6 };        // below 0, -1 is the end. The words: sim_d2.cpp
const MOST = 1 << 20, SECONDS = 25;                      // the browser on the D2 reads no more of a page either (wb_base.h)

// A name or a number out on the net, after the browser's own reading of the address.
export function far(u) {
  const h = u.hostname.toLowerCase().replace(/\.$/, '');
  if (u.protocol !== 'https:' || u.username || u.password || !h.includes('.') || h.startsWith('[')) return false;
  if (/(^|\.)(localhost|local|lan|home|localdomain|internal|intranet|corp|private|arpa|test|invalid|onion)$/.test(h) || h.endsWith('.ts.net')) return false;
  if (/^[\d.]+$/.test(h)) {
    const [a, b, c] = h.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32)
      || (a === 192 && (b === 168 || (b === 0 && c < 3))) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113));
  }
  return true;
}

// Wikipedia lets other pages read its articles at a second address of its own (REST). They are asked for there.
export function readable(u) {
  const m = /^\/wiki\/([^?]+)$/.exec(u.pathname);
  if (!/^[a-z-]+\.wikipedia\.org$/.test(u.hostname) || !m || u.search) return u.href;
  return `https://${u.hostname}/w/rest.php/v1/page/${m[1].replace(/\//g, '%2F')}/html?redirect=no`;
}
// An article that only leads to another one has the way in its head. The engine then goes there as it follows any redirect.
const LEADS = /<link rel="mw:PageProp\/redirect" href="\.\/([^"<>\s]{1,300})"/, HEAD = 16384;

export function sites({ fetch, onLine = () => true, setTimeout = globalThis.setTimeout, clearTimeout = globalThis.clearTimeout }) {
  let now = null;                                        // the one answer on its way
  const enc = new TextEncoder();
  function close() { if (now) { now.over = true; now.stop.abort(); now = null; } }
  async function get(me, url, wiki) {
    const late = setTimeout(() => { if (me.over) return; me.end = WHY.LATE; me.over = true; me.stop.abort(); }, SECONDS * 1000);
    try {
      const how = { method: 'GET', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'manual', cache: 'no-cache', signal: me.stop.signal };
      const r = await fetch(url, { ...how, targetAddressSpace: 'public' });
      if (me.over) return;
      if (r.type === 'opaqueredirect' || (r.status >= 300 && r.status < 400)) { me.end = WHY.SENT_ON; me.stop.abort(); return; }
      const type = (r.headers.get('content-type') || 'text/html').replace(/[^\x20-\x7e]/g, '').slice(0, 200);
      const head = enc.encode(`HTTP/1.1 ${r.status} -\r\nContent-Type: ${type}\r\nConnection: close\r\n\r\n`);
      if (!wiki) me.parts.push(head);
      let got = 0, first = [], at = 0;                         // of an article the beginning is read before any of it goes on
      const look = () => {
        const b = new Uint8Array(at); let i = 0; for (const p of first) { b.set(p, i); i += p.length; }
        const to = LEADS.exec(new TextDecoder().decode(b));
        if (to) { me.parts.push(enc.encode(`HTTP/1.1 302 -\r\nLocation: /wiki/${to[1].replace(/&amp;/g, '&')}\r\nContent-Length: 0\r\n\r\n`)); return true; }
        me.parts.push(head, ...first); first = null; return false;
      };
      if (r.body) for (const from = r.body.getReader(); ;) {
        const { done, value } = await from.read();
        if (me.over) return;
        if (done) break;
        got += value.length;
        if (wiki && first) { first.push(value); at += value.length; if (at >= HEAD && look()) { me.stop.abort(); break; } } else me.parts.push(value);
        if (got > MOST) { me.stop.abort(); break; }
      }
      if (wiki && first && !me.parts.length) look();
      me.end = -1;
    } catch {
      if (!me.over) me.end = me.parts.length ? -1 : onLine() ? WHY.CLOSED : WHY.OFFLINE;
    } finally { clearTimeout(late); }
  }
  return {
    close,
    open(address) {
      close();
      const me = now = { parts: [], end: 0, over: false, stop: new AbortController() };
      let u; try { u = new URL(address); } catch { me.end = WHY.REFUSED; return; }
      if (!far(u)) { me.end = WHY.REFUSED; return; }
      const real = readable(u); get(me, real, real !== u.href);
    },
    // Into `to`: how many bytes; 0: none yet; -1: that was all; below: why there is nothing (WHY)
    read(to) {
      if (!now) return -1;
      const b = now.parts[0];
      if (!b) return now.end;
      const n = Math.min(to.length, b.length);
      to.set(b.subarray(0, n));
      if (n === b.length) now.parts.shift(); else now.parts[0] = b.subarray(n);
      return n || this.read(to);
    },
  };
}
