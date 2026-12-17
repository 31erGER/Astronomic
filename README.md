# Astronomic

Stellt den Equalizer des **Astro MixAmp Pro TR** (USB `9886:0038`, für das A40 TR) unter Windows
und Linux ein. Ersetzt dafür das Astro Command Center.

- **Equalizer:** vier Presets mit je fünf Bändern. Sterne ziehen, Mausrad ändert die Breite, oder
  Werte eintippen. Änderungen sind sofort hörbar.
- **Schnellumschalter:** `Strg + Alt + P` öffnet ihn aus jedem Programm, `1` bis `4` wechselt das
  Preset. Das Tastenkürzel lässt sich in den Einstellungen ändern.
- **Tray-Icon:** Nummer und Farbe zeigen das aktive Preset. Linksklick öffnet den Schnellumschalter,
  Rechtsklick das Menü.
- **Presets als Datei** exportieren und importieren.

Änderungen gelten, bis der MixAmp den Strom verliert. „Im MixAmp speichern“ legt sie dauerhaft im
Gerät ab, dann gelten sie auch an der Konsole.

Nach dem Einstecken startet der MixAmp immer mit Preset 1. Astronomic wechselt dann zurück auf das
zuletzt benutzte Preset (abschaltbar in den Einstellungen).

## Installieren

`npm run dist:win` und `npm run dist:linux` legen die Pakete in `release/` ab.

**Windows:** `.exe` ausführen. Die App ist nicht signiert, SmartScreen kann deshalb warnen.

**Debian und Ubuntu:** `sudo apt install ./Astronomic-….deb`, danach den MixAmp einmal neu
einstecken. Das Paket bringt die udev-Regel für den USB-Zugriff mit.

**Andere Distributionen:** die `.AppImage` starten. Fehlt der USB-Zugriff, zeigt die App den Befehl
an, der die udev-Regel anlegt. Benötigt wird libusb 1.0.

Unter GNOME braucht das Tray-Icon die Erweiterung „AppIndicator“ (bei Ubuntu vorinstalliert).

Falls das globale Tastenkürzel unter Wayland nicht geht, lege in den Systemeinstellungen ein eigenes
auf `astronomic --launcher`.

## Kommandozeile

Läuft Astronomic schon, geht der Befehl an die laufende App.

```sh
astronomic --preset 2   # Preset 1 bis 4 wählen
astronomic --launcher   # Schnellumschalter öffnen
astronomic --hidden     # ohne Fenster starten, nur im Tray
```

## Entwickeln

```sh
npm install
npm run dev         # mit echtem MixAmp
npm run demo        # mit simuliertem MixAmp
npm test
npm run typecheck
npm run probe       # liest alle EQ-Werte aus, ändert nichts
npm run icons       # zeichnet die Icons in resources/ neu
```

| Ordner | Inhalt |
|---|---|
| `src/main` | USB-Protokoll, Geräteverbindung, Tray, Fenster, Tastenkürzel |
| `src/renderer` | Equalizer und Schnellumschalter (React) |
| `src/shared` | Typen und EQ-Berechnung für beide Seiten |

Die gezeichnete Kurve ist eine Näherung, denn wie der MixAmp seine Filter genau rechnet, ist nicht
dokumentiert. Firmware-Updates sind absichtlich nicht eingebaut.

Für das deb-Paket verlangt electron-builder eine Homepage. In `package.json` steht dafür ein
Platzhalter.

## Quellen

Die Befehlsnummern stammen aus der Protokollbeschreibung von
[astro-mixamp](https://github.com/Some1sm/astro-mixamp), der Aufbau der Pakete ist auch bei
[eh-fifty](https://github.com/tdryer/eh-fifty) beschrieben. Beides wurde an einem echten MixAmp Pro TR
nachgeprüft. Der Code hier ist eigenständig.

Kein Produkt von Astro Gaming oder Logitech. Benutzung auf eigene Gefahr.
