/** Lightweight SVG landscape for devices without WebGL. */
export function FlatDesert({ centerY, height }: { centerY: number; height: number }) {
  return <g aria-hidden="true">
    <rect width="840" height={height} fill="#d5c1a0" />
    <path d={`M0 ${centerY-170} Q150 ${centerY-260} 345 ${centerY-170} T840 ${centerY-230} V0 H0Z`} fill="#c7af8c" />
    <path d={`M0 ${height-35} Q200 ${height-145} 440 ${height-50} T840 ${height-100} V${height} H0Z`} fill="#c4aa83" />
    <path d={`M330 ${centerY+60} L430 ${centerY-160} L570 ${centerY+45} Z`} fill="#b79a70" />
    <path d={`M430 ${centerY-160} L462 ${centerY+48} L570 ${centerY+45} Z`} fill="#d3bb92" />
    {Array.from({length:9},(_,i)=><path key={i} d={`M${420-i*10} ${centerY-135+i*21} L${445+i*11} ${centerY-135+i*21}`} stroke="#8c7455" strokeWidth="1.5" opacity=".4" />)}
    <g transform={`translate(260 ${centerY-65})`} fill="#b69c77" stroke="#907b5e" strokeWidth="2" aria-label="砂岩狮身人面像">
      <ellipse cx="-12" cy="-3" rx="35" ry="66" />
      <rect x="-32" y="10" width="20" height="75" rx="8" /><rect x="5" y="10" width="20" height="75" rx="8" />
      <path d="M-24-54 L-36 15 L-18 28 L0-4 L18 28 L36 15 L24-54Z" fill="#c7af88" />
      <ellipse cy="-27" rx="20" ry="29" fill="#d6bf98" />
      <path d="M-13-32h8m10 0h8M0-27l-3 12h7m-12 8h16" fill="none" />
    </g>
  </g>;
}
