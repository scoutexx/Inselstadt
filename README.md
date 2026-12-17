# Inselstadt (Phase 1)
## Start
1. Node.js ab Version 20.11 installieren.
2. Im Projektordner: `npm install`, dann `npm start`.
3. Browser: http://localhost:3000

Freunde im selben WLAN: http://DEINE-IP:3000 und gleicher Raumcode (Firewall ggf. freigeben).
Über das Internet: auf einen Node-Host deployen oder Tunnel nutzen (z. B. cloudflared).

## Struktur
server.js (autoritativer Server, Speichern), public/sim.js (Welt, Physik), public/client.js (3D, Eingabe), public/index.html (Menü, HUD)

## Mobile und PWA
- Die Touch-Steuerung ist für Smartphone und Tablet integriert: linker Joystick, rechts wischen für die Kamera, Aktionsbuttons für Gas/Sprint, Bremse/Sprung, Ein-/Aussteigen und Reparatur.
- Die Grafik startet auf Touch-Geräten automatisch mit einer angepassten Qualitätsstufe. Die Qualität kann im Spiel geändert werden.
- Das Spiel kann als PWA installiert werden. Für Installation und Service Worker auf iOS/Android muss es über HTTPS ausgeliefert werden (localhost ist für lokale Entwicklung ebenfalls erlaubt).
- Auf dem PC bleiben WASD, Maus und Tastatur verfügbar.

## Start
Für ein Smartphone oder Tablet im selben WLAN: Server auf dem PC starten und die lokale IP-Adresse des PCs im mobilen Browser öffnen. Für den Zugriff außerhalb des WLANs eine HTTPS-Deployment-Umgebung verwenden.

## Grenzen
Kein Login (Spielstand hängt am Browser), Raumcode ist kein Passwort, keine Client-Vorhersage (spürbar bei hohem Ping).
