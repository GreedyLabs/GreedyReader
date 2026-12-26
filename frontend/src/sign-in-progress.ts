export function signInMessage() {
  return /^ko(?:-|$)/i.test(navigator.language)
    ? { lang: 'ko', text: '로그인 중…' }
    : { lang: 'en', text: 'Signing in…' }
}

export function redirectAfterPaint(url: string) {
  let frame = 0
  const cancel = () => {
    window.cancelAnimationFrame(frame)
    window.clearTimeout(timeout)
  }
  const navigate = () => {
    cancel()
    window.location.replace(url)
  }

  // A background tab may suspend animation frames.
  const timeout = window.setTimeout(navigate, 250)
  frame = window.requestAnimationFrame(() => {
    frame = window.requestAnimationFrame(navigate)
  })
  return cancel
}
