interface AppLogoProps {
  className?: string;
}

export function AppLogo({ className = "h-9 w-9" }: AppLogoProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="app-logo-bg"
          x1="0"
          y1="0"
          x2="40"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="55%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient
          id="app-logo-spark"
          x1="14"
          y1="10"
          x2="26"
          y2="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e0e7ff" />
        </linearGradient>
      </defs>

      <rect width="40" height="40" rx="11" fill="url(#app-logo-bg)" />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke="white"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />

      {/* Open book / knowledge base base */}
      <path
        d="M9.5 24.2C9.5 23.4 10.1 22.8 10.9 22.8H14.5C16.9 22.8 19.1 24 20 25.8C20.9 24 23.1 22.8 25.5 22.8H29.1C29.9 22.8 30.5 23.4 30.5 24.2V28.4C30.5 29.2 29.9 29.8 29.1 29.8H25.2C23.1 29.8 21.1 30.6 20 31.8C18.9 30.6 16.9 29.8 14.8 29.8H10.9C10.1 29.8 9.5 29.2 9.5 28.4V24.2Z"
        fill="white"
        fillOpacity="0.2"
        stroke="white"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M20 25.8V31.8"
        stroke="white"
        strokeOpacity="0.85"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* AI spark star */}
      <path
        d="M20 8C20 12.1 17.1 15 13 15C17.1 15 20 17.9 20 22C20 17.9 22.9 15 27 15C22.9 15 20 12.1 20 8Z"
        fill="url(#app-logo-spark)"
      />

      {/* Accent knowledge node */}
      <circle cx="28.5" cy="10.2" r="1.5" fill="#e0f2fe" />
    </svg>
  );
}
