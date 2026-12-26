import { redirectAfterPaint, signInMessage } from './sign-in-progress'

const message = document.querySelector('[data-sign-in-message]')
if (message) {
  const { lang, text } = signInMessage()
  document.documentElement.lang = lang
  message.textContent = text
}

redirectAfterPaint('/api/auth/authentik/login')
