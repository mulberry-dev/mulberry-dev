const GlassFilters = () => (
  <svg className="glass-filters" aria-hidden="true" focusable="false">
    <defs>
      <filter
        id="glass-refract"
        x="-20%"
        y="-20%"
        width="140%"
        height="140%"
        colorInterpolationFilters="sRGB"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.008 0.012"
          numOctaves={1}
          seed={4}
          result="noise"
        />
        <feGaussianBlur in="noise" stdDeviation="1.6" result="map" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="map"
          scale={28}
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </defs>
  </svg>
)

export default GlassFilters
