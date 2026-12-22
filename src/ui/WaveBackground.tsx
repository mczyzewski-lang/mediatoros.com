/** The approved line motif. Geometry, stroke and per-path opacity are fixed; do not put opacity on a group. */
export function WaveBackground() {
  return (
    <svg className="wave-background" viewBox="0 0 500 500" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {Array.from({ length: 34 }, (_, i) => (
        <path
          key={i}
          d={`M-10 ${220 + i * 9} Q210 ${-220 + i * 11} 510 ${160 - i * 6} M-10 ${560 - i * 6} Q280 ${620 - i * 11} 510 ${150 + i * 9}`}
          stroke="#81AB89"
          strokeWidth={1}
          opacity={0.53}
          fill="none"
        />
      ))}
    </svg>
  );
}
