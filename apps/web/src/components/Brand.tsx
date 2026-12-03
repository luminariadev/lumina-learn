// Brand marks and editorial illustrations aligned with the Lumina Learn palette.

export function Logo({ withText = true, stacked = false }: { withText?: boolean; stacked?: boolean }) {
  return (
    <span className={stacked ? 'flex flex-col items-center gap-2 text-center' : 'flex items-center gap-2.5'}>
      <svg width={stacked ? 40 : 28} height={stacked ? 40 : 28} viewBox="0 0 32 32" fill="none" aria-hidden>
        <path
          d="M6 6C6 4.89543 6.89543 4 8 4H13C14.1046 4 15 4.89543 15 6V20C15 24.4183 11.4183 28 7 28H6V6Z"
          fill="#425a9c"
        />
        <circle cx="21.5" cy="10.5" r="4.5" fill="#f27c8c" />
        <circle cx="21.5" cy="21.5" r="4.5" fill="#7c8cb8" />
      </svg>
      {withText && (
        <span className={stacked ? 'text-xl font-bold tracking-tight text-ink' : 'text-lg font-bold text-ink'}>
          Lumina Learn
        </span>
      )}
    </span>
  )
}

export function WelcomeIllustration() {
  return (
    <svg viewBox="0 0 220 140" fill="none" className="h-auto w-full drop-shadow-sm" aria-hidden>
      <ellipse cx="115" cy="126" rx="75" ry="12" fill="#eceef4" />
      <path d="M40 92L115 55L185 88L110 125L40 92Z" fill="#3a45b0" />
      <path d="M40 92L110 125V113L40 80V92Z" fill="#4f5cd6" />
      <path d="M110 125L185 88V76L110 113V125Z" fill="#ffffff" />
      <path d="M40 80L115 43L185 76L110 113L40 80Z" fill="#6370e8" />
      <path d="M52 68L122 33L182 62L112 97L52 68Z" fill="#e66c7d" />
      <path d="M52 68L112 97V86L52 57V68Z" fill="#f27c8c" />
      <path d="M112 97L182 62V51L112 86V97Z" fill="#fff3f5" />
      <path d="M52 57L122 22L182 51L112 86L52 57Z" fill="#ff9ca9" />
      <path d="M78 44L135 16L180 38L123 66L78 44Z" fill="#7c8cb8" />
      <path d="M84 43L135 18L174 37L123 62L84 43Z" fill="#eef1f8" />
      <circle cx="114" cy="36" r="3" fill="#7c8cb8" />
      <circle cx="128" cy="29" r="3" fill="#7c8cb8" />
      <circle cx="142" cy="22" r="3" fill="#f27c8c" />
      <path d="M108 46L146 28" stroke="#7c8cb8" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M118 51L154 33" stroke="#b9c3de" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

export function LoginIllustration() {
  return (
    <svg viewBox="0 0 700 540" fill="none" className="h-auto w-full max-w-[600px] select-none" aria-hidden>
      <defs>
        <linearGradient id="luminaCloudGrad" x1="350" y1="90" x2="350" y2="430" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9fb1dc" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#7c8cb8" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#eceef4" stopOpacity="0.15" />
        </linearGradient>
        <linearGradient id="luminaHillGrad" x1="250" y1="120" x2="250" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#637cb8" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#9892bd" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id="luminaFloorGrad" x1="350" y1="410" x2="350" y2="510" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#dce2f2" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="luminaPieGrad" x1="80" y1="20" x2="140" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#637cb8" />
          <stop offset="100%" stopColor="#b8c3e0" />
        </linearGradient>
        <linearGradient id="luminaOutfit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#637cb8" />
          <stop offset="100%" stopColor="#425a9c" />
        </linearGradient>
        <filter id="luminaCardShadow" x="200" y="160" width="360" height="250" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="12" stdDeviation="12" floodColor="#425a9c" floodOpacity="0.14" />
        </filter>
        <filter id="luminaMiniShadow" x="120" y="290" width="140" height="115" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#425a9c" floodOpacity="0.15" />
        </filter>
      </defs>

      {/* Floating 3D Pie Coin Top-Left */}
      <g className="animate-float">
        <ellipse cx="106" cy="56" rx="28" ry="18" transform="rotate(32 106 56)" fill="#425a9c" />
        <ellipse cx="109" cy="51" rx="28" ry="18" transform="rotate(32 109 51)" fill="url(#luminaPieGrad)" />
        <path d="M109 51 L133 65 A28 18 32 0 1 92 64 Z" fill="#eceef4" />
        <path d="M109 51 L86 36 A28 18 32 0 1 124 38 Z" fill="#f27c8c" />
      </g>

      {/* Floating Small Sphere Top-Right */}
      <circle cx="545" cy="118" r="11" fill="#f27c8c" opacity="0.85" className="animate-float-delayed" />

      {/* Floor Perspective Plane */}
      <polygon points="150,415 560,415 650,515 50,515" fill="url(#luminaFloorGrad)" />

      {/* Background Organic Shape & Leaves */}
      <g>
        <path d="M225 340 C175 315, 165 255, 185 205 C215 235, 225 290, 225 340 Z" fill="#9892bd" opacity="0.55" />
        <path d="M555 365 C605 335, 620 280, 600 230 C570 265, 555 315, 555 365 Z" fill="#7c8cb8" opacity="0.65" />
        <path
          d="M195 390 C175 300, 195 165, 295 135 C375 110, 425 165, 495 180 C565 195, 585 295, 555 390 Z"
          fill="url(#luminaCloudGrad)"
        />
        <path d="M225 245 C245 145, 295 145, 325 235 Z" fill="url(#luminaHillGrad)" />
        <path d="M295 245 C315 170, 355 170, 380 245 Z" fill="url(#luminaHillGrad)" opacity="0.6" />
      </g>

      {/* Main Analytics & LMS Board */}
      <g filter="url(#luminaCardShadow)">
        <rect x="225" y="172" width="310" height="206" rx="14" fill="#ffffff" stroke="#7c8cb8" strokeWidth="2.5" />
        <path
          d="M225 186 C225 178.268 231.268 172 239 172 H254 V378 H239 C231.268 378 225 371.732 225 364 V186 Z"
          fill="#425a9c"
        />
        <circle cx="239.5" cy="196" r="6.5" fill="#f27c8c" />
        <circle cx="239.5" cy="220" r="6.5" fill="#98a8cf" />
        <circle cx="239.5" cy="244" r="6.5" fill="#98a8cf" />
        <circle cx="239.5" cy="268" r="6.5" fill="#98a8cf" />
        <circle cx="239.5" cy="292" r="6.5" fill="#98a8cf" />

        <rect x="272" y="192" width="46" height="5" rx="2.5" fill="#425a9c" />
        <rect x="324" y="192" width="22" height="5" rx="2.5" fill="#cbd3e6" />
        <rect x="272" y="204" width="66" height="4" rx="2" fill="#cbd3e6" />

        <rect x="272" y="230" width="11" height="11" rx="3" fill="#7c8cb8" />
        <rect x="289" y="230" width="11" height="11" rx="3" fill="#f27c8c" />
        <rect x="306" y="230" width="11" height="11" rx="3" fill="#9892bd" />

        <rect x="272" y="256" width="64" height="11" rx="3" fill="#eceef4" />
        <rect x="272" y="256" width="45" height="11" rx="3" fill="#7c8cb8" />

        <rect x="272" y="276" width="64" height="11" rx="3" fill="#eceef4" />
        <rect x="272" y="276" width="54" height="11" rx="3" fill="#9892bd" />

        <rect x="272" y="296" width="64" height="11" rx="3" fill="#eceef4" />
        <rect x="272" y="296" width="24" height="11" rx="3" fill="#f27c8c" />

        {/* Center Pie Chart */}
        <g transform="translate(415, 250)">
          <circle cx="0" cy="0" r="44" fill="#b4c0de" />
          <path d="M0 0 L0 44 A44 44 0 0 1 -44 0 Z" fill="#7c8cb8" />
          <path d="M0 0 L-44 0 A44 44 0 0 1 28 -33.8 Z" fill="#9892bd" />
          <g transform="translate(5, -3)">
            <path d="M0 0 L26 -32 A42 42 0 0 1 42 2 Z" fill="#f27c8c" />
          </g>
        </g>

        {/* Legend Items */}
        <g transform="translate(476, 206)">
          <rect x="0" y="0" width="9" height="9" rx="2" fill="#425a9c" />
          <rect x="14" y="2" width="22" height="4" rx="2" fill="#cbd3e6" />
          <rect x="0" y="16" width="9" height="9" rx="2" fill="#9892bd" />
          <rect x="14" y="18" width="22" height="4" rx="2" fill="#cbd3e6" />
          <rect x="0" y="32" width="9" height="9" rx="2" fill="#f27c8c" />
          <rect x="14" y="34" width="22" height="4" rx="2" fill="#cbd3e6" />
        </g>

        {/* Bottom 3 Summary Cards */}
        <g transform="translate(272, 334)">
          <rect x="0" y="0" width="76" height="24" rx="5" fill="#f5f6fa" />
          <circle cx="13" cy="12" r="7" fill="#7c8cb8" />
          <rect x="25" y="8" width="38" height="3.5" rx="1.75" fill="#425a9c" />
          <rect x="25" y="14" width="26" height="3" rx="1.5" fill="#cbd3e6" />

          <rect x="88" y="0" width="76" height="24" rx="5" fill="#f5f6fa" />
          <circle cx="101" cy="12" r="7" fill="#9892bd" />
          <rect x="113" y="8" width="38" height="3.5" rx="1.75" fill="#7c8cb8" />
          <rect x="113" y="14" width="26" height="3" rx="1.5" fill="#cbd3e6" />

          <rect x="176" y="0" width="76" height="24" rx="5" fill="#f5f6fa" />
          <circle cx="189" cy="12" r="7" fill="#f27c8c" />
          <rect x="201" y="8" width="38" height="3.5" rx="1.75" fill="#425a9c" />
          <rect x="201" y="14" width="26" height="3" rx="1.5" fill="#cbd3e6" />
        </g>
      </g>

      {/* Left Character (Woman holding Chart Card) */}
      <g>
        <line x1="125" y1="415" x2="235" y2="415" stroke="#98a8cf" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M182 325 L164 405 L182 405 L193 345 L204 405 L222 405 L206 325 Z" fill="url(#luminaOutfit)" />
        <path d="M164 405 L154 414 L182 414 L182 405 Z" fill="#2d3246" />
        <path d="M204 405 L204 414 L230 414 L222 405 Z" fill="#2d3246" />
        <path d="M180 268 C180 262, 206 262, 206 268 L212 326 L176 326 Z" fill="#7c8cb8" />
        <path d="M205 272 L226 306 L218 311 L199 280 Z" fill="#637cb8" />
        <circle cx="223" cy="309" r="4" fill="#FAD2C3" />
        <rect x="190" y="254" width="7" height="10" rx="3" fill="#FAD2C3" />
        <circle cx="193.5" cy="245" r="11" fill="#FAD2C3" />
        <path
          d="M181 246 C181 235, 206 235, 206 246 L207 256 L201 256 L201 245 L186 245 L186 256 L180 256 Z"
          fill="#2d3246"
        />

        <g filter="url(#luminaMiniShadow)">
          <rect x="135" y="302" width="76" height="58" rx="6" fill="#ffffff" stroke="#7c8cb8" strokeWidth="1.8" />
          <circle cx="144" cy="316" r="2" fill="#425a9c" />
          <circle cx="144" cy="324" r="2" fill="#f27c8c" />
          <circle cx="144" cy="332" r="2" fill="#7c8cb8" />
          <circle cx="144" cy="340" r="2" fill="#9892bd" />
          <rect x="153" y="324" width="7" height="26" rx="2" fill="#dce2f2" />
          <rect x="153" y="336" width="7" height="14" rx="2" fill="#7c8cb8" />
          <rect x="165" y="312" width="7" height="38" rx="2" fill="#dce2f2" />
          <rect x="165" y="322" width="7" height="28" rx="2" fill="#425a9c" />
          <rect x="177" y="328" width="7" height="22" rx="2" fill="#dce2f2" />
          <rect x="177" y="338" width="7" height="12" rx="2" fill="#f27c8c" />
          <rect x="189" y="316" width="7" height="34" rx="2" fill="#dce2f2" />
          <rect x="189" y="326" width="7" height="24" rx="2" fill="#9892bd" />
        </g>
        <path d="M181 272 L166 306 L174 310 L187 280 Z" fill="#637cb8" />
        <circle cx="170" cy="308" r="4" fill="#FAD2C3" />
      </g>

      {/* Right Character (Man holding Widget Card) */}
      <g>
        <line x1="510" y1="415" x2="615" y2="415" stroke="#98a8cf" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M542 328 L536 405 L551 405 L556 350 L566 405 L581 405 L568 328 Z" fill="url(#luminaOutfit)" />
        <path d="M536 405 L524 414 L551 414 L551 405 Z" fill="#2d3246" />
        <path d="M566 405 L558 414 L582 414 L581 405 Z" fill="#2d3246" />
        <path d="M542 268 C542 262, 568 262, 568 268 L571 329 L540 329 Z" fill="#9892bd" />
        <rect x="548" y="254" width="7" height="10" rx="3" fill="#FAD2C3" />
        <circle cx="550" cy="245" r="10.5" fill="#FAD2C3" />
        <path
          d="M541 243 C540 233, 558 231, 562 241 C564 246, 560 253, 555 253 C554 247, 549 244, 541 243 Z"
          fill="#2d3246"
        />
        <g>
          <rect x="476" y="294" width="66" height="28" rx="5" fill="#f5f6fa" stroke="#b4c0de" strokeWidth="1.5" />
          <rect x="484" y="302" width="32" height="4" rx="2" fill="#f27c8c" />
          <rect x="484" y="310" width="46" height="4" rx="2" fill="#7c8cb8" />
        </g>
        <path d="M564 274 L554 306 L532 306 L532 299 L548 299 L555 272 Z" fill="#637cb8" />
        <circle cx="531" cy="302.5" r="4" fill="#FAD2C3" />
      </g>

      {/* Foreground 3D Isometric Bar Chart */}
      <g transform="translate(425, 368)">
        <ellipse cx="26" cy="48" rx="28" ry="6" fill="#2d3246" />
        <ellipse cx="64" cy="49" rx="6" ry="2.5" fill="#425a9c" />
        <g transform="translate(6, 22)">
          <polygon points="0,4 10,0 10,26 0,26" fill="#637cb8" />
          <polygon points="10,0 18,4 18,26 10,26" fill="#98a8cf" />
          <polygon points="0,4 10,0 18,4 8,8" fill="#dce2f2" />
        </g>
        <g transform="translate(20, 0)">
          <polygon points="0,4 10,0 10,48 0,48" fill="#425a9c" />
          <polygon points="10,0 18,4 18,48 10,48" fill="#7c8cb8" />
          <polygon points="0,4 10,0 18,4 8,8" fill="#dce2f2" />
        </g>
        <g transform="translate(34, 14)">
          <polygon points="0,4 10,0 10,34 0,34" fill="#f27c8c" />
          <polygon points="10,0 18,4 18,34 10,34" fill="#f89aa7" />
          <polygon points="0,4 10,0 18,4 8,8" fill="#fde3e7" />
        </g>
      </g>
    </svg>
  )
}
