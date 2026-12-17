import { useState } from 'react'
import type { Connection } from '../../shared/types'
import { PlugIcon } from './icons'

const UDEV_COMMAND =
  `echo 'SUBSYSTEM=="hidraw", ATTRS{idVendor}=="9886", ATTRS{idProduct}=="0038", TAG+="uaccess"' ` +
  '| sudo tee /etc/udev/rules.d/70-astronomic.rules ' +
  '&& sudo udevadm control --reload-rules && sudo udevadm trigger --subsystem-match=hidraw'

export function NoDevice({ connection }: { connection: Connection }) {
  if (connection.status === 'no-access') return <NoAccess />
  if (connection.status === 'error') {
    return (
      <section className="no-device">
        <span className="badge">
          <PlugIcon />
        </span>
        <h1>Keine Verbindung zum MixAmp</h1>
        <p>{connection.message}</p>
        <p>
          Astronomic versucht es alle paar Sekunden erneut. Hilft das nicht, schließe andere
          Programme, die auf den MixAmp zugreifen, oder stecke ihn neu ein.
        </p>
      </section>
    )
  }
  return (
    <section className="no-device">
      <span className="badge">
        <PlugIcon />
      </span>
      <h1>Kein MixAmp gefunden</h1>
      <p>
        Verbinde den MixAmp Pro TR per USB mit diesem Rechner und stelle ihn auf PC-Betrieb. Er
        erscheint hier nach ein paar Sekunden.
      </p>
    </section>
  )
}

function NoAccess() {
  const [copied, setCopied] = useState(false)
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(UDEV_COMMAND)
    setCopied(true)
  }
  return (
    <section className="no-device">
      <span className="badge">
        <PlugIcon />
      </span>
      <h1>Linux lässt Astronomic noch nicht an den MixAmp</h1>
      <p>
        Führe diesen Befehl einmal im Terminal aus. Er legt eine udev-Regel an, die angemeldeten
        Benutzern Zugriff auf den MixAmp gibt. Danach verbindet sich Astronomic von selbst.
      </p>
      <code>{UDEV_COMMAND}</code>
      <button className="button primary" onClick={() => void copy()}>
        {copied ? 'Befehl kopiert' : 'Befehl kopieren'}
      </button>
    </section>
  )
}
