// Notifica a fine recupero: l'avviso si programma solo se attivata, e si annulla solo se c'è.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let fetchFinto: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  fetchFinto = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  vi.stubGlobal('fetch', fetchFinto);
});
afterEach(() => vi.unstubAllGlobals());

// Un browser che sa fare le notifiche, con il permesso già dato.
function browserConNotifiche(permesso: NotificationPermission = 'granted') {
  vi.stubGlobal('Notification', { permission: permesso, requestPermission: vi.fn(async () => permesso) });
  vi.stubGlobal('PushManager', function PushManager() {});
  Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true });
}

describe('Notifica a fine recupero', () => {
  it('senza averla attivata non chiama il server', async () => {
    browserConNotifiche();
    const { programmaAvviso, annullaAvviso } = await import('../src/notifiche');
    programmaAvviso(90, 'Recupero finito', 'Panca');
    annullaAvviso();
    expect(fetchFinto).not.toHaveBeenCalled();
  });

  it('attivata: programma l\'avviso (anche se l\'app va in sottofondo) e lo annulla al ritorno', async () => {
    browserConNotifiche();
    localStorage.setItem('notificaTimer', 'si');
    const { programmaAvviso, annullaAvviso } = await import('../src/notifiche');
    programmaAvviso(89.6, 'Recupero finito', 'Panca');
    const [url, opzioni] = fetchFinto.mock.calls[0];
    expect(url).toBe('https://api.esempio.test/push/avviso');
    expect(opzioni.method).toBe('PUT');
    expect(opzioni.keepalive).toBe(true);
    expect(JSON.parse(opzioni.body)).toEqual({ traSecondi: 90, titolo: 'Recupero finito', testo: 'Panca' });

    annullaAvviso();
    expect(fetchFinto.mock.calls[1][1].method).toBe('DELETE');
    annullaAvviso(); // già annullato: niente richiesta in più
    expect(fetchFinto).toHaveBeenCalledTimes(2);
  });

  it('con il permesso tolto dal telefono non programma niente', async () => {
    browserConNotifiche('denied');
    localStorage.setItem('notificaTimer', 'si');
    const { programmaAvviso, permessoNegato } = await import('../src/notifiche');
    expect(permessoNegato()).toBe(true);
    programmaAvviso(60, 'Recupero finito', '');
    expect(fetchFinto).not.toHaveBeenCalled();
  });

  it('su iPhone da Safari (non dalla schermata Home) lo riconosce', async () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', platform: 'iPhone', maxTouchPoints: 5 });
    const { iPhoneSenzaHome } = await import('../src/notifiche');
    expect(iPhoneSenzaHome()).toBe(true);
  });
});
