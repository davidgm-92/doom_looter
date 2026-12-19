import { Cross, X } from 'lucide-react'
import { useState } from 'react'
import { eligible, healCap, labels, mobility, protection, treat, zones, type Zone } from './health'
import { total } from './inventory'
import type { Raid } from './raid'

export function Aid({ game, close }: { game: Raid; close: () => void }) {
  const { hero, store } = game
  const [message, setMessage] = useState('Choose a treatment for the affected zone.')
  function status(zone: Zone) {
    const part = hero.body[zone]
    if (!part.vitality) return 'Lost for this raid'
    if (part.vitality === 100) return 'Healthy'
    return part.bleeding ? 'Bleeding' : part.vitality >= healCap ? 'Stable · At cap' : 'Stable'
  }
  return (
    <div className="overlay">
      <article role="dialog" aria-label="Field care" className="aid">
        <button className="close" onClick={close} aria-label="Close care">
          <X />
        </button>
        <h2>Field care</h2>
        <div className="sub">
          <Cross size={16} /> Blood {Math.ceil(hero.hp)} / 100{' '}
          <span>Speed {Math.round(100 * mobility(hero))}%</span>
          <span>Paused</span>
        </div>
        {zones.map((z) => {
          const part = hero.body[z]
          const effect =
            z === 'dominant'
              ? 'Aim impaired'
              : z === 'leftLeg' || z === 'rightLeg'
                ? 'Movement slowed'
                : ''
          const defense = protection(store, z)
          return (
            <div key={z} data-zone={z} className={'zone ' + (part.bleeding ? 'bleeding' : '')}>
              <div>
                <strong>{labels[z]}</strong>
                <small>
                  {defense
                    ? defense + (z === 'head' ? '% block' : '% reduction')
                    : part.vitality < 100
                      ? effect
                      : ''}
                </small>
              </div>
              <div>
                {Math.ceil(part.vitality)} / 100
                <div className="hp">
                  <i style={{ width: part.vitality + '%' }} />
                </div>
                <small>{status(z)}</small>
              </div>
              {(['bandage', 'meds'] as const).map((item) => {
                const n = total(store, item)
                const name = item === 'meds' ? 'Medkit' : 'Bandage'
                return (
                  <button
                    key={item}
                    disabled={!n || !eligible(hero, z, item)}
                    onClick={() => {
                      if (treat(hero, store, z, item)) {
                        game.sound(610, 0.19)
                        setMessage(
                          labels[z] +
                            ' · ' +
                            name +
                            ' used · ' +
                            Math.ceil(part.vitality) +
                            ' vitality',
                        )
                      }
                    }}
                  >
                    {name} ×{n}
                  </button>
                )
              })}
            </div>
          )
        })}
        <p>
          Bandage stops bleeding in a living zone. Then a Medkit restores up to 40 vitality, capped
          at {healCap}%. Blood cannot be restored. A zone at zero stays lost.
        </p>
        <div className="readout" role="status">
          {message}
        </div>
      </article>
    </div>
  )
}
