import type { TrailStoryTemplateId } from '@/lib/trailStory/settings'

const PANEL = 'fill-(--mantine-color-dark-8)'
const WHITE = 'fill-(--mantine-color-white)'
const ACCENT = 'fill-(--mantine-color-yellow-5)'
const WHITE_LINE = 'fill-none stroke-(--mantine-color-white)'
const ACCENT_LINE = 'fill-none stroke-(--mantine-color-yellow-5)'

/** Text too small to read at this size is drawn as bars. */
const TITLE = (
  <>
    <path
      d="M8 9h32v5H8Z"
      className={WHITE}
    />
    <path
      d="M8 17.5h22v2.5H8Z"
      fillOpacity={0.7}
      className={WHITE}
    />
  </>
)

/** What each template draws over the map. */
export const TEMPLATE_OVERLAYS: Record<TrailStoryTemplateId, React.ReactNode> = {
  flyover: null,
  flyoverStats: (
    <>
      <path
        d="M0 98H108V135H0Z"
        fillOpacity={0.6}
        className={PANEL}
      />
      {TITLE}
      <path
        d="M8 107h12v2.5H8ZM42 107h12v2.5H42ZM76 107h12v2.5H76Z"
        fillOpacity={0.7}
        className={WHITE}
      />
      <g
        fontSize={12}
        fontWeight={700}
        className={WHITE}
      >
        <text
          x={8}
          y={124}
        >
          8.4
        </text>
        <text
          x={42}
          y={124}
        >
          920
        </text>
        <text
          x={76}
          y={124}
        >
          3:15
        </text>
      </g>
    </>
  ),
  flyoverElevation: (
    <>
      {TITLE}
      <rect
        x={6}
        y={93}
        width={96}
        height={36}
        rx={4}
        fillOpacity={0.85}
        className={PANEL}
      />
      <path
        d="M11 123L22 119L32 114L44 112L54 105V125H11Z"
        fillOpacity={0.45}
        className={ACCENT}
      />
      <path
        d="M54 105L67 98L78 106L97 115V125H54Z"
        fillOpacity={0.16}
        className={WHITE}
      />
      <path
        d="M54 105L67 98L78 106L97 115"
        strokeWidth={1.5}
        strokeOpacity={0.6}
        className={WHITE_LINE}
      />
      <path
        d="M11 123L22 119L32 114L44 112L54 105"
        strokeWidth={2}
        className={ACCENT_LINE}
      />
      <circle
        cx={54}
        cy={105}
        r={2.8}
        className={WHITE}
      />
    </>
  ),
  flyoverHud: (
    <>
      <path
        d="M24 13H84M30 9v4M42 9v4M54 6v7M66 9v4M78 9v4"
        strokeWidth={1.3}
        className={WHITE_LINE}
      />
      <path
        d="M54 15.5L57.5 21H50.5Z"
        className={ACCENT}
      />
      <path
        d="M6 36H20V108H6ZM98 36H102V108H98Z"
        fillOpacity={0.7}
        className={PANEL}
      />
      <path
        d="M15 42h5M12 50h8M15 58h5M12 66h8M15 90h5M12 98h8"
        strokeWidth={1.2}
        strokeOpacity={0.8}
        className={WHITE_LINE}
      />
      <path
        d="M6 72H20L25 78L20 84H6Z"
        className={ACCENT}
      />
      <path
        d="M98 66H102V108H98Z"
        className={ACCENT}
      />
      <path
        d="M46 76V71H51M63 71H68V76M68 88V93H63M51 93H46V88"
        strokeWidth={1.8}
        className={ACCENT_LINE}
      />
      <rect
        x={6}
        y={114}
        width={96}
        height={15}
        fillOpacity={0.85}
        className={PANEL}
      />
      <path
        d="M11 118h10v2H11ZM43 118h10v2H43ZM75 118h10v2H75Z"
        className={ACCENT}
      />
      <path
        d="M11 122.5h18v3H11ZM43 122.5h18v3H43ZM75 122.5h14v3H75Z"
        className={WHITE}
      />
    </>
  ),
  flyoverPulse: (
    <>
      {TITLE}
      <path
        d="M0 88H108V135H0Z"
        fillOpacity={0.72}
        className={PANEL}
      />
      <path
        d="M14 106C9 102 8 100 8 97.5C8 94.5 12 94 14 97C16 94 20 94.5 20 97.5C20 100 19 102 14 106Z"
        className="fill-(--mantine-color-red-5)"
      />
      <text
        x={24}
        y={107}
        fontSize={17}
        fontWeight={800}
        className={WHITE}
      >
        142
      </text>
      <path
        d="M8 111.5h16v2.5H8Z"
        className="fill-(--mantine-color-gray-5)"
      />
      <path
        d="M27 111.5h16v2.5H27Z"
        className="fill-(--mantine-color-blue-5)"
      />
      <path
        d="M46 110.5h16v3.5H46Z"
        className="fill-(--mantine-color-green-5)"
      />
      <path
        d="M65 111.5h16v2.5H65Z"
        className="fill-(--mantine-color-orange-5)"
      />
      <path
        d="M84 111.5h16v2.5H84Z"
        className="fill-(--mantine-color-red-5)"
      />
      <path
        d="M8 125H25L28 119L32 130L35 125H55L58 119L62 130L65 125H84L87 119L91 130L94 125H100"
        strokeWidth={1.6}
        strokeLinejoin="round"
        className="fill-none stroke-(--mantine-color-red-4)"
      />
    </>
  ),
  flyoverBroadcast: (
    <>
      <path
        d="M18 8H42V18H18Z"
        className={PANEL}
      />
      <path
        d="M6 8H18V18H6Z"
        className={ACCENT}
      />
      <path
        d="M10 10.5L15 13L10 15.5Z"
        className={PANEL}
      />
      <path
        d="M22 11.5h16v3H22Z"
        className={WHITE}
      />
      <rect
        x={76}
        y={8}
        width={26}
        height={28}
        rx={3}
        fillOpacity={0.85}
        className={PANEL}
      />
      <path
        d="M82 31C84 24 91 25 90 19S95 14 96 12"
        strokeWidth={1.6}
        strokeLinecap="round"
        className={ACCENT_LINE}
      />
      <circle
        cx={90}
        cy={21}
        r={2.2}
        className={WHITE}
      />
      <path
        d="M0 98H46L41 113H0Z"
        className={ACCENT}
      />
      <path
        d="M7 103h26v5H7Z"
        className={PANEL}
      />
      <path
        d="M0 113H99L95 126H0Z"
        fillOpacity={0.92}
        className={PANEL}
      />
      <path
        d="M7 118h18v3H7ZM33 118h18v3H33ZM59 118h18v3H59Z"
        className={WHITE}
      />
    </>
  ),
}
