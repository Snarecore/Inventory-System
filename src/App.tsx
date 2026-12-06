import React, { useRef } from 'react'
import { RouterProvider } from 'react-router-dom'
import { Providers } from '@/providers/Providers'
import { router } from '@/routes'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { useFormKeyboardNavigation } from '@/hooks/useFormKeyboardNavigation'

export const App: React.FC = () => {
  const keyboardNavigationRef = useRef<HTMLDivElement>(null)

  useFormKeyboardNavigation(keyboardNavigationRef, {
    autoFocusFirst: false,
    enableEnterNavigation: true,
    enableArrowNavigation: 'fields',
  })

  return (
    <Providers>
      <div ref={keyboardNavigationRef} className="contents">
        <ErrorBoundary>
          <RouterProvider router={router} />
        </ErrorBoundary>
      </div>
    </Providers>
  )
}

export default App
