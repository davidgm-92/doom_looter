import { Backpack, Shield, HardHat, Bandage } from 'lucide-react'
import type { Kind as Item } from './inventory'
export function Art({ id }: { id: Item }) {
  const Icon = (
    {
      cap: HardHat,
      helm: HardHat,
      bag: Backpack,
      large: Backpack,
      vest: Shield,
      coat: Shield,
      bandage: Bandage,
    } as Partial<Record<Item, typeof Shield>>
  )[id]
  if (Icon) return <Icon className="art" aria-hidden />
  if (id === 'shotgun')
    return (
      <svg className="art" viewBox="0 0 120 64" aria-hidden>
        <g transform="rotate(-14 60 32)" stroke="#242924" strokeWidth="2">
          <path fill="#956643" d="M5 22L39 26L56 22L63 35L46 37L43 50L34 48L35 35L5 43Z" />
          <path fill="#777e7a" d="M36 21H115V31H95V36H38Z" />
          <path fill="#be8448" d="M60 28H93V38H60Z" />
          <path stroke="#e0e2d5" d="M39 23H112" />
          <path stroke="#ffb443" d="M46 30H52" />
        </g>
      </svg>
    )
  if (id === 'pistol')
    return (
      <svg className="art" viewBox="0 0 120 64" aria-hidden>
        <path
          fill="#405356"
          stroke="#90b2ad"
          strokeWidth="2"
          d="M15 12H105V30H55L44 55H19L27 29H15Z"
        />
        <path fill="#97aaa5" d="M16 13H104V21H16Z" />
        <path stroke="#ffc275" strokeWidth="4" d="M31 38L42 38M29 45H40" />
      </svg>
    )
  if (id === 'nine' || id === 'shells') id = 'ammo'
  return (
    <svg viewBox="0 0 120 64" className="art" aria-hidden>
      {id === 'guns' ? (
        <g transform="translate(113 3) scale(-1 1) rotate(-8 52 32)">
          <path
            fill="#222729"
            stroke="#828881"
            strokeWidth="2"
            d="M7 12H95L99 19 88 27H84L95 55H70L62 36H50Q43 36 43 26H14V21H7Z"
          />
          <path fill="#777e7a" d="M7 12H95L96 19H7Z" />
          <path fill="#c1c6b7" d="M9 10H91L96 13H7L9 7H13V10M85 10V7H93V12" />
          <path fill="#905f39" d="M68 29L81 27 91 52 76 53Z" />
          <path fill="#151a19" d="M47 25H60Q57 30 61 33H50Z" />
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} stroke="#323635" strokeWidth="2" d={'M' + (74 + i * 3) + ' 13l-2 7'} />
          ))}
          <circle r="1.7" fill="#222" cx="76" cy="33" />
          <circle r="1.7" fill="#222" cx="83" cy="48" />
        </g>
      ) : id === 'knives' ? (
        <g transform="rotate(-17 60 32)">
          <path fill="#959d98" d="M49 22H117Q109 38 81 40H49Z" />
          <path fill="#e1dec9" d="M50 34Q90 35 117 22Q102 42 50 40" />
          <path fill="#444a47" d="M6 24H46V39H6Z" />
          <path stroke="#92938a" strokeWidth="5" d="M46 15V45M5 22V42" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} stroke="#222629" strokeWidth="3" d={'M' + (10 + i * 6) + ' 25l3 13'} />
          ))}
        </g>
      ) : id === 'ammo' ? (
        <g transform="rotate(-8 60 30)">
          <path fill="#78643c" d="M21 21H75V54H21Z" />
          <path fill="#bba16a" d="M21 21L37 12H85L75 21Z" />
          <path fill="#453e33" d="M75 21L85 12V44L75 54Z" />
          <path fill="#37392e" d="M24 27H71V44H24Z" />
          <path stroke="#bbac81" strokeWidth="3" d="M30 33H53M30 39H43" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={'translate(' + (70 + i * 11) + ' ' + (54 - i * 2) + ')'}>
              <path fill="#d2954a" d="M0 0V-26Q5 -37 10 -26V0Z" />
              <path fill="#ebc478" d="M0 -21H9V-2H0Z" />
              <path stroke="#9e7034" strokeWidth="3" d="M7 -21V-2" />
            </g>
          ))}
        </g>
      ) : id === 'meds' ? (
        <g transform="rotate(-8 60 32)">
          <rect
            x="44"
            y="6"
            width="32"
            height="14"
            rx="4"
            fill="none"
            stroke="#656960"
            strokeWidth="5"
          />
          <rect x="24" y="14" width="72" height="43" rx="9" fill="#81382b" />
          <rect x="24" y="14" width="68" height="39" rx="8" fill="#b7543b" />
          <path stroke="#562c24" strokeWidth="5" d="M34 14V54M83 14V54" />
          <path stroke="#f8eaca" strokeWidth="8" d="M58 21V46M46 34H71" />
        </g>
      ) : (
        <g fill="none" stroke="#888e81" strokeWidth="8">
          <circle cx="44" cy="35" r="17" />
          <circle cx="77" cy="24" r="12" />
          <path d="M62 50H93" />
        </g>
      )}
    </svg>
  )
}
