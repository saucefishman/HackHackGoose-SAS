"use client";

interface GooseSVGProps {
  className?: string;
  size?: number;
  bodyColor?: string;
  beakColor?: string;
}

export default function GooseSVG({
  className = "",
  size = 120,
  bodyColor = "#fdfdf5",
  beakColor = "#ff7a00",
}: GooseSVGProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Goose"
    >
      {/* Body */}
      <ellipse cx="60" cy="78" rx="32" ry="26" fill={bodyColor} stroke="#2c2c1e" strokeWidth="2.5" />
      {/* Wing */}
      <ellipse cx="52" cy="80" rx="18" ry="12" fill="#e8e8d8" stroke="#2c2c1e" strokeWidth="1.5" transform="rotate(-10 52 80)" />
      {/* Neck */}
      <path d="M60 55 Q72 48 74 34 Q76 22 68 18" stroke={bodyColor} strokeWidth="14" strokeLinecap="round" fill="none" />
      <path d="M60 55 Q72 48 74 34 Q76 22 68 18" stroke="#2c2c1e" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      {/* Head */}
      <ellipse cx="65" cy="15" rx="13" ry="11" fill={bodyColor} stroke="#2c2c1e" strokeWidth="2.5" />
      {/* Eye */}
      <circle cx="70" cy="12" r="3" fill="#2c2c1e" />
      <circle cx="71" cy="11" r="1" fill="white" />
      {/* Beak */}
      <path d="M76 14 L88 13 L76 18 Z" fill={beakColor} stroke="#2c2c1e" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Feet */}
      <line x1="50" y1="102" x2="46" y2="112" stroke={beakColor} strokeWidth="3" strokeLinecap="round" />
      <line x1="46" y1="112" x2="40" y2="114" stroke={beakColor} strokeWidth="2.5" strokeLinecap="round" />
      <line x1="46" y1="112" x2="44" y2="116" stroke={beakColor} strokeWidth="2.5" strokeLinecap="round" />
      <line x1="46" y1="112" x2="50" y2="116" stroke={beakColor} strokeWidth="2.5" strokeLinecap="round" />
      <line x1="68" y1="102" x2="72" y2="112" stroke={beakColor} strokeWidth="3" strokeLinecap="round" />
      <line x1="72" y1="112" x2="78" y2="114" stroke={beakColor} strokeWidth="2.5" strokeLinecap="round" />
      <line x1="72" y1="112" x2="74" y2="116" stroke={beakColor} strokeWidth="2.5" strokeLinecap="round" />
      <line x1="72" y1="112" x2="68" y2="116" stroke={beakColor} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
