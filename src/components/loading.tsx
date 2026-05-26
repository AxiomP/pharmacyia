import { Spinner } from '@/components/ui/spinner'

// Re-export Spinner for convenience
export { Spinner }

export function Loading() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-gray-50">
      <div className="text-center">
        <Spinner size="lg" />
        <p className="mt-4 text-sm text-gray-600">Carregando...</p>
      </div>
    </div>
  )
}
