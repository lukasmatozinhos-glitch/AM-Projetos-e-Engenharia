import React from 'react';

interface CompanyLogoProps {
  className?: string;
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function CompanyLogo({ className = '', showText = true, size = 'md' }: CompanyLogoProps) {
  // Determine dimensions based on size preset
  const dimensions = {
    sm: { width: 'w-16', height: 'h-16' },
    md: { width: 'w-28', height: 'h-28' },
    lg: { width: 'w-44', height: 'h-44' }
  }[size];

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      {/* Golden Gradient Vector Art */}
      <svg
        viewBox="0 0 500 500"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${dimensions.width} ${dimensions.height} transition-transform duration-300 hover:scale-102`}
      >
        <defs>
          {/* Metallic Gold Gradient for a premium luxury finish */}
          <linearGradient id="gold-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF2B2" />
            <stop offset="30%" stopColor="#E5A93B" />
            <stop offset="70%" stopColor="#C3841D" />
            <stop offset="100%" stopColor="#965B0A" />
          </linearGradient>
          
          <linearGradient id="gold-light" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F9D976" />
            <stop offset="50%" stopColor="#E9B646" />
            <stop offset="100%" stopColor="#FFF2B2" />
          </linearGradient>

          <filter id="gold-glow" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* LOGO ARTWORK GROUP */}
        <g id="logo-graphics">
          {/* 1. ENGINEERING GEAR (Right Background) */}
          <g id="gear" fill="url(#gold-gradient)">
            {/* Outer ring with teeth */}
            <path d="M 290 185 C 290 135, 335 90, 385 90 C 435 90, 480 135, 480 185 C 480 235, 435 280, 385 280 C 350 280, 315 260, 298 230" stroke="url(#gold-gradient)" strokeWidth="4" fillOpacity="0.15" />
            
            {/* Gear teeth */}
            <path d="M 385 75 L 395 75 L 398 90 L 382 90 Z" />
            <path d="M 432 92 L 441 96 L 437 111 L 423 105 Z" fill="url(#gold-gradient)" />
            <path d="M 467 124 L 473 131 L 460 142 L 451 133 Z" fill="url(#gold-gradient)" />
            <path d="M 484 168 L 487 178 L 471 182 L 469 171 Z" fill="url(#gold-gradient)" />
            <path d="M 480 216 L 481 226 L 465 224 L 464 213 Z" fill="url(#gold-gradient)" />
            <path d="M 454 257 L 447 265 L 433 252 L 440 245 Z" fill="url(#gold-gradient)" />
            <path d="M 412 284 L 404 290 L 393 277 L 401 270 Z" fill="url(#gold-gradient)" />
            
            {/* Gear inner hub */}
            <circle cx="385" cy="185" r="45" stroke="url(#gold-gradient)" strokeWidth="6" fill="none" />
          </g>

          {/* 2. SKYSCRAPERS / BUILDINGS (Left Background) */}
          <g id="buildings" fill="url(#gold-gradient)">
            {/* Building 1 (Far Left, Small) */}
            <rect x="150" y="150" width="18" height="60" rx="1" transform="rotate(-5 150 150)" />
            {/* Building 2 (Mid Left, Medium) */}
            <rect x="175" y="115" width="26" height="100" rx="1" />
            {/* Building 3 (Main Left, Tall) */}
            <path d="M 205 90 H 230 C 232 90, 233 91, 233 93 V 200 H 205 V 90 Z" />
            <rect x="240" y="130" width="12" height="70" rx="1" />
            <rect x="257" y="150" width="10" height="45" rx="1" />

            {/* Vertical building line accents */}
            <line x1="188" y1="125" x2="188" y2="200" stroke="#12131a" strokeWidth="2" />
            <line x1="214" y1="100" x2="214" y2="190" stroke="#12131a" strokeWidth="2.5" />
            <line x1="223" y1="100" x2="223" y2="190" stroke="#12131a" strokeWidth="2.5" />
          </g>

          {/* 3. RESIDENTIAL ROOF (Center-Foreground) */}
          <g id="roof">
            {/* Main triangular roof slope */}
            <path
              d="M 190 220 L 290 145 L 410 235 M 290 145 L 395 225"
              stroke="url(#gold-light)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              filter="url(#gold-glow)"
            />
            {/* Roof inner shading */}
            <polygon
              points="205,217 290,157 375,220 290,230"
              fill="url(#gold-gradient)"
              fillOpacity="0.25"
            />
            {/* Chimney / small roof detail */}
            <rect x="345" y="145" width="15" height="30" fill="url(#gold-gradient)" />
            {/* Windows in the roof */}
            <g id="window" fill="url(#gold-light)">
              <rect x="282" y="178" width="7" height="7" rx="0.5" />
              <rect x="291" y="178" width="7" height="7" rx="0.5" />
              <rect x="282" y="187" width="7" height="7" rx="0.5" />
              <rect x="291" y="187" width="7" height="7" rx="0.5" />
            </g>
          </g>

          {/* 4. FOUNDATION WAVES / SWOOSHES (Bottom of Graphic) */}
          <g id="waves">
            {/* Thick wave */}
            <path
              d="M 110 230 C 180 190, 310 280, 480 200"
              stroke="url(#gold-gradient)"
              strokeWidth="11"
              strokeLinecap="round"
              fill="none"
            />
            {/* Thin elegant wave below */}
            <path
              d="M 125 248 C 190 215, 310 295, 465 225"
              stroke="url(#gold-light)"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>

        {/* TYPOGRAPHY GROUP */}
        {showText && (
          <g id="logo-text">
            {/* Bold, Elegant Serif "A.M" with Gold Gradient */}
            <text
              x="250"
              y="370"
              fill="url(#gold-light)"
              fontFamily="Georgia, 'Times New Roman', Times, serif"
              fontSize="105"
              fontWeight="bold"
              textAnchor="middle"
              letterSpacing="6"
              filter="url(#gold-glow)"
            >
              A.M
            </text>

            {/* Sharp Horizontal Golden Divider Line */}
            <line
              x1="90"
              y1="395"
              x2="410"
              y2="395"
              stroke="url(#gold-gradient)"
              strokeWidth="3.5"
            />

            {/* "PROJETOS E ENGENHARIA" Subtitle in Gold tracked Sans-Serif */}
            <text
              x="250"
              y="428"
              fill="url(#gold-light)"
              fontFamily="'Calibri', 'Candara', 'Segoe UI', Optima, Arial, sans-serif"
              fontSize="23"
              fontWeight="600"
              textAnchor="middle"
              letterSpacing="9"
            >
              PROJETOS E ENGENHARIA
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
