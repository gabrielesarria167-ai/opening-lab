// The Cat, OpeningLab's coach: a black, yellow-eyed cat drawn after the user's reference sheet of
// six charcoal cat faces. One head and pair of paws; only the eyes and mouth change between moods.

/** Which face The Cat shows: it follows the app's own verdict, never Gemini. */
export type Mood =
  | 'thinking' // eyes closed: while Gemini writes or the engine checks
  | 'attentive' // waiting for your move
  | 'impressed' // the best move; a puzzle solved at the first try
  | 'approving' // excellent, good and book moves; a mistake found
  | 'skeptical' // an inaccuracy; "One more try"
  | 'unimpressed' // a mistake; a missed puzzle
  | 'stern' // a blunder; a missed mate

const BASE = (
  <>
    <path
      d="M30 372C18 335 15 295 22 262C28 228 40 195 52 165C46 120 46 60 56 18C58 6 68 2 78 6C112 22 145 42 172 62C200 55 230 55 258 62C285 42 318 22 352 6C362 2 372 6 374 18C384 60 384 120 378 165C390 195 402 228 408 262C415 295 412 335 400 372Z"
      fill="#252527"
      stroke="#121213"
      strokeWidth="7"
      strokeLinejoin="round"
    />
    <path
      d="M74 34L116 80L70 124Z"
      fill="#444449"
      stroke="#444449"
      strokeWidth="8"
      strokeLinejoin="round"
    />
    <path
      d="M356 34L314 80L360 124Z"
      fill="#444449"
      stroke="#444449"
      strokeWidth="8"
      strokeLinejoin="round"
    />
    <g stroke="#707074" strokeWidth="7" strokeLinecap="round">
      <path d="M70 246L118 256" />
      <path d="M70 278L118 274" />
      <path d="M360 246L312 256" />
      <path d="M360 278L312 274" />
    </g>
    <path
      d="M2 372C2 330 25 300 66 300C107 300 130 330 130 372Z"
      fill="#38383c"
      stroke="#121213"
      strokeWidth="7"
      strokeLinejoin="round"
    />
    <g stroke="#121213" strokeWidth="6" strokeLinecap="round" fill="none">
      <path d="M50 336C46 346 46 356 49 366" />
      <path d="M88 336C92 346 92 356 89 366" />
    </g>
    <path
      d="M300 372C300 330 323 300 364 300C405 300 428 330 428 372Z"
      fill="#38383c"
      stroke="#121213"
      strokeWidth="7"
      strokeLinejoin="round"
    />
    <g stroke="#121213" strokeWidth="6" strokeLinecap="round" fill="none">
      <path d="M348 336C344 346 344 356 347 366" />
      <path d="M386 336C390 346 390 356 387 366" />
    </g>
  </>
)
const W = (
  <>
    <path
      d="M206 227L224 227L215 238Z"
      fill="#121213"
      stroke="#121213"
      strokeWidth="6"
      strokeLinejoin="round"
    />
    <path
      d="M215 238V247M193 249C197 259 211 259 215 247C219 259 233 259 237 249"
      fill="none"
      stroke="#121213"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </>
)
const FROWN = (
  <>
    <path
      d="M206 227L224 227L215 238Z"
      fill="#121213"
      stroke="#121213"
      strokeWidth="6"
      strokeLinejoin="round"
    />
    <path
      d="M215 238V246M200 259C205 251 210 246 215 246C220 246 225 251 230 259"
      fill="none"
      stroke="#121213"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </>
)
const O = (
  <>
    <path
      d="M207 229H223"
      fill="none"
      stroke="#121213"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <ellipse cx="215" cy="262" rx="12" ry="16" fill="#121213" />
  </>
)
const SMILE = (
  <>
    <path
      d="M200 244C206 257 224 257 230 244"
      fill="none"
      stroke="#121213"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </>
)
const FACES: Record<Mood, React.JSX.Element> = {
  thinking: (
    <>
      <path d="M94 200C106 236 162 236 174 200C158 222 110 222 94 200Z" fill="#f6c94c" />
      <path
        d="M94 200C106 232 162 232 174 200"
        fill="none"
        stroke="#f6c94c"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path d="M256 200C268 236 324 236 336 200C320 222 272 222 256 200Z" fill="#f6c94c" />
      <path
        d="M256 200C268 232 324 232 336 200"
        fill="none"
        stroke="#f6c94c"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {W}
    </>
  ),
  attentive: (
    <>
      <path
        d="M92 206C92 178 176 178 176 206C176 230 156 242 134 242C112 242 92 230 92 206Z"
        fill="#f6c94c"
      />
      <path d="M134 183C127 200.1 127 222.9 134 240C141 222.9 141 200.1 134 183Z" fill="#121213" />
      <path
        d="M254 206C254 178 338 178 338 206C338 230 318 242 296 242C274 242 254 230 254 206Z"
        fill="#f6c94c"
      />
      <path d="M296 183C289 200.1 289 222.9 296 240C303 222.9 303 200.1 296 183Z" fill="#121213" />
      {W}
    </>
  ),
  impressed: (
    <>
      <circle cx="130" cy="190" r="42" fill="#f6c94c" />
      <ellipse cx="130" cy="190" rx="10" ry="13" fill="#121213" />
      <circle cx="300" cy="190" r="42" fill="#f6c94c" />
      <ellipse cx="300" cy="190" rx="10" ry="13" fill="#121213" />
      {O}
    </>
  ),
  approving: (
    <>
      <path
        d="M100 212C106 176 162 176 168 212"
        fill="none"
        stroke="#f6c94c"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M262 212C268 176 324 176 330 212"
        fill="none"
        stroke="#f6c94c"
        strokeWidth="10"
        strokeLinecap="round"
      />
      {SMILE}
    </>
  ),
  skeptical: (
    <>
      <path d="M90 204L178 204C178 226 158 236 134 236C110 236 90 226 90 204Z" fill="#f6c94c" />
      <path d="M146 204C139 213.3 139 225.7 146 235C153 225.7 153 213.3 146 204Z" fill="#121213" />
      <path d="M252 196L340 186C342 214 324 234 298 234C272 234 252 220 252 196Z" fill="#f6c94c" />
      <path d="M310 189C303 202.2 303 219.8 310 233C317 219.8 317 202.2 310 189Z" fill="#121213" />
      {W}
    </>
  ),
  unimpressed: (
    <>
      <path d="M90 200L178 200C178 226 156 240 134 240C112 240 90 226 90 200Z" fill="#f6c94c" />
      <path d="M134 200C127 211.7 127 227.3 134 239C141 227.3 141 211.7 134 200Z" fill="#121213" />
      <path d="M252 200L340 200C340 226 318 240 296 240C274 240 252 226 252 200Z" fill="#f6c94c" />
      <path d="M296 200C289 211.7 289 227.3 296 239C303 227.3 303 211.7 296 200Z" fill="#121213" />
      {FROWN}
    </>
  ),
  stern: (
    <>
      <path d="M92 186L178 210C174 232 154 242 134 242C110 242 92 222 92 186Z" fill="#f6c94c" />
      <ellipse cx="140" cy="222" rx="8" ry="13" fill="#121213" />
      <path d="M338 186L252 210C256 232 276 242 296 242C320 242 338 222 338 186Z" fill="#f6c94c" />
      <ellipse cx="290" cy="222" rx="8" ry="13" fill="#121213" />
      {FROWN}
    </>
  )
}

/** The Cat peeking over a card's top edge (styles: .has-cat in app.css); decorative, as the card says it all. */
export default function Cat({ mood }: { mood: Mood }): React.JSX.Element {
  return (
    <svg
      className="cat"
      data-mood={mood}
      viewBox="-6 -4 442 382"
      aria-hidden="true"
      focusable="false"
    >
      {BASE}
      {FACES[mood]}
    </svg>
  )
}
