/** The mountains and the route every template sketch shares, drawn like a frame of the video. */
export function TemplateScene() {
  return (
    <>
      <path
        d="M0 46L13 34L22 39L36 23L47 34L60 16L75 33L86 25L97 36L108 30V80H0Z"
        className="fill-(--scene-far)"
      />
      <path
        d="M60 16L53 25.5L58 23.5L61 27L65 23.5L69 26ZM36 23L31 29L36 27.5L41 28.5Z"
        className="fill-(--mantine-color-white)"
        fillOpacity={0.85}
      />
      <path
        d="M0 58L16 45L30 54L46 42L63 55L82 44L108 58V100H0Z"
        className="fill-(--scene-ridge)"
      />
      <path
        d="M0 74C18 60 38 60 58 69S92 73 108 62V135H0Z"
        className="fill-(--scene-hill)"
      />
      <path
        d="M0 91C22 79 40 86 60 90S94 88 108 80V135H0Z"
        className="fill-(--scene-near)"
      />
      <path
        d="M57 82C57 73 65 69 63 60S66 51 66 47"
        fill="none"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeOpacity={0.65}
        className="stroke-(--mantine-color-white)"
      />
      <path
        d="M43 137C42 118 58 114 54 102S48 91 57 82"
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
        className="stroke-(--mantine-color-yellow-5)"
      />
      <circle
        cx={57}
        cy={82}
        r={3.6}
        strokeWidth={2.2}
        className="fill-(--mantine-color-white) stroke-(--mantine-color-yellow-5)"
      />
    </>
  )
}
