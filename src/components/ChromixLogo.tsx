import React from 'react';

interface ChromixLogoProps {
  size?: number;
}

export const ChromixLogo: React.FC<ChromixLogoProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 512 512" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="cxRingA" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="50%" stopColor="#6366F1" />
        <stop offset="100%" stopColor="#06B6D4" />
      </linearGradient>
      <linearGradient id="cxRingB" x1="100%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#22D3EE" />
        <stop offset="100%" stopColor="#2563EB" />
      </linearGradient>
      <linearGradient id="cxCore" x1="20%" y1="10%" x2="80%" y2="90%">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="100%" stopColor="#4F46E5" />
      </linearGradient>
    </defs>
    <rect x="24" y="24" width="464" height="464" rx="116" fill="#0F172A" />
    <circle
      cx="256"
      cy="256"
      r="176"
      stroke="url(#cxRingA)"
      strokeWidth="44"
      strokeDasharray="680 420"
      strokeLinecap="round"
    />
    <path d="M256 80 A176 176 0 0 1 428 220 L342 220 A92 92 0 0 0 256 164 Z" fill="url(#cxRingB)" opacity="0.92" />
    <path d="M402 356 A176 176 0 0 1 116 364 L182 308 A92 92 0 0 0 330 304 Z" fill="#10B981" opacity="0.9" />
    <path d="M104 342 A176 176 0 0 1 232 82 L244 166 A92 92 0 0 0 176 294 Z" fill="#F5980B" opacity="0.92" />
    <circle cx="256" cy="256" r="76" fill="#0F172A" />
    <circle cx="256" cy="256" r="56" fill="url(#cxCore)" />
    <circle cx="236" cy="236" r="16" fill="#FFFFFF" opacity="0.35" />
  </svg>
);
