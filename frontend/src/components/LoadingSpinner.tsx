type LoadingSpinnerProps = {
  dark?: boolean
}

export function LoadingSpinner({ dark = false }: LoadingSpinnerProps) {
  return <span className={dark ? 'spinner spinner--dark' : 'spinner'} aria-hidden="true" />
}
