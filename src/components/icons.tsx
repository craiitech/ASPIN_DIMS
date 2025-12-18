
import type { SVGProps } from "react";

export function AspinDimsLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 80"
      width="100"
      height="80"
      {...props}
    >
      <style>{`
        .aspin-logo-fill {
            fill: white;
        }
        .aspin-logo-text {
            font-family: 'PT Sans', sans-serif;
            font-weight: 700;
            font-size: 24px;
            fill: white;
        }
      `}</style>
      <g className="aspin-logo-fill">
        <path d="M49.9,15.1c-3.3-3.3-7.9-5.4-12.8-5.4s-9.5,2.1-12.8,5.4c-6,6.2-6,16.2,0,22.4c3.3,3.3,7.9,5.4,12.8,5.4s9.5-2.1,12.8-5.4C55.9,31.3,55.9,21.3,49.9,15.1z" />
        <circle cx="21.1" cy="9.1" r="7.1" />
        <circle cx="58.9" cy="9.1" r="7.1" />
        <circle cx="9.5" cy="27.6" r="7.1" />
        <circle cx="70.5" cy="27.6" r="7.1" />
      </g>
      <text x="14" y="68" className="aspin-logo-text">ASPIN</text>
    </svg>
  );
}
