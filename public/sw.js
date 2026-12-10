// Návrat ke starému vzhledu (docs/NAVRAT-KE-STAREMU-VZHLEDU.md). Tento soubor nahradí service worker redesignu a hned
// se sám odregistruje, takže zařízení skončí bez workeru jako dřív. Nic nemaže (mezipaměť na tastybebe.github.io sdílí
// i jiné weby a hry) a otevřená okna znovu nenačítá, aby nikomu nezmizela rozdělaná práce.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.registration.unregister()));
