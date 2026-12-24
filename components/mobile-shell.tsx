import type { ReactNode } from 'react'

type MobileShellProps = {
  children: ReactNode
  footer?: ReactNode
  onboarding?: boolean
  home?: boolean
}

export function MobileShell({ children, footer, onboarding = false, home = false }: MobileShellProps) {
  return (
    <div className={`guest-app-frame w-full max-w-[430px] mx-auto overflow-x-hidden bg-[#fdf6e7] ${onboarding ? 'min-h-dvh onboarding-frame' : ''} ${home ? 'h-dvh overflow-hidden flex flex-col justify-between' : ''}`}>
      {children}
      {footer}
    </div>
  )
}
