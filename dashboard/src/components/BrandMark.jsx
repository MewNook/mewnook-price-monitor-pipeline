import React from 'react';

export default function BrandMark({ size = 34 }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      aria-hidden="true"
      className="shrink-0 rounded-xl"
    >
      <rect x="8" y="8" width="240" height="240" rx="52" fill="#16191D" stroke="#313740" strokeWidth="10" />
      <path
        d="M46 164 V104 C46 84 68 84 74 100 C80 78 106 78 112 100 C118 84 140 84 140 104 V164"
        fill="none"
        stroke="#EDEFF2"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M74 150 C74 134 86 126 93 126 C100 126 112 134 112 150 C112 158 102 158 93 155 C84 158 74 158 74 150 Z"
        fill="#EDEFF2"
      />
      <path
        d="M162 162 V116 C162 100 198 100 198 118 V158 C198 174 210 182 204 196 C198 208 180 206 176 194"
        fill="none"
        stroke="#5CC4A9"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
