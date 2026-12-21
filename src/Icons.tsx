export function AngleGlyph({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 4 3 20h18M10 13a10 10 0 0 1 3 7"/>
  </svg>
}
export function PlaneGlyph({ index }: { index: number }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none" aria-hidden="true">
    <path opacity=".8" d="M3.5 7 12 2.3 20.5 7v10L12 21.7 3.5 17ZM3.5 7 12 11.7 20.5 7M12 11.7v10"/>
    <path fill="currentColor" fillOpacity=".32" d={['M1 12 12 6l11 6-11 6Z','M1.5 16 10 3l12.5 5-8.5 13Z','M7 3.5 17 9v12L7 15.5Z'][index]}/>
  </svg>
}

export function Axes({ pitch, yaw }: { pitch: number; yaw: number }) {
  const x = Math.sin(yaw), z = Math.cos(yaw)
  return <svg className="axes" viewBox="-34 -34 68 68" aria-hidden="true">
    {[
      { name: 'X', color: '#ed596e', u: z, v: x * Math.sin(pitch) },
      { name: 'Y', color: '#1ead85', u: 0, v: -Math.cos(pitch) },
      { name: 'Z', color: '#5188ed', u: -x, v: z * Math.sin(pitch) },
    ].map(({name,color,u,v}) =>
      <g key={name} fill={color}>
        <line stroke={color} strokeWidth="2" strokeLinecap="round" x2={u*19} y2={v*19}/>
        <text fontSize="10" fontWeight="700" x={u*28} y={v*28+3} textAnchor="middle">{name}</text>
      </g>)}
    <circle r="3.5" fill="#8e92ac"/>
  </svg>
}
