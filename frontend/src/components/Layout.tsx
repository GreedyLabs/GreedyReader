import { useState } from 'react'
import { NavLink, Outlet, useSearchParams } from 'react-router-dom'
import { UserButton } from '@clerk/react'
import { cn } from '@/lib/utils'
import InstallPrompt from '@/components/InstallPrompt'
import UpdatePrompt from '@/components/UpdatePrompt'
import { IconLibrary, IconStats, IconAI } from '@/components/icons'
import { useReaderAuth } from '@/hooks/useReaderAuth'

const NAV_ITEMS = [
  { to: '/', label: '서재', Icon: IconLibrary, end: true },
  { to: '/stats', label: '통계', Icon: IconStats, end: false },
  { to: '/ai', label: 'AI코치', Icon: IconAI, end: false },
]

function AccountControls() {
  const { authentikEnabled, authentikSession, linked, linkAuthentik, signOutAuthentik } = useReaderAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function run(action: () => Promise<void>) {
    setPending(true)
    setError('')
    try {
      await action()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '계정 요청에 실패했습니다.')
      setPending(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {authentikSession ? (
        <button type="button" className="text-xs text-gray-600" disabled={pending} onClick={() => void run(signOutAuthentik)}>
          로그아웃
        </button>
      ) : (
        <>
          <UserButton />
          {authentikEnabled && (
            <button type="button" className="text-xs text-violet-700 disabled:text-gray-500"
              disabled={pending || linked} onClick={() => void run(linkAuthentik)}>
              {linked ? 'Authentik 연결됨' : 'Authentik 연결'}
            </button>
          )}
          {!authentikEnabled && <span className="hidden text-xs text-gray-500 md:inline">내 계정</span>}
        </>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  )
}

export default function Layout() {
  const [params] = useSearchParams()
  const authentikError = params.get('authentik_error')

  return (
    <div className="flex h-screen bg-gray-50">

      {/* ── 데스크탑 사이드바 (md 이상에서만 표시) ── */}
      <aside className="hidden md:flex w-56 shrink-0 border-r border-gray-200 bg-white flex-col">
        <div className="px-6 py-5 border-b border-gray-100">
          <h1 className="text-lg font-bold gradient-brand-text">GreedyReader</h1>
          <p className="text-xs text-gray-400 mt-0.5">AI 독서노트</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive ? 'gradient-brand-active text-violet-800 font-semibold' : 'text-gray-600 hover:bg-gray-100',
                )
              }
            >
              <item.Icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="m-3 p-3 rounded-lg gradient-brand-subtle border border-violet-200">
          <p className="text-xs font-medium text-violet-700">무료 플랜</p>
          <p className="text-xs text-gray-500 mt-0.5">AI 기능은 Pro에서</p>
          <button className="mt-2 w-full text-xs gradient-brand text-white py-1.5 rounded-md hover:opacity-90 transition-all">
            업그레이드
          </button>
        </div>

        <div className="px-4 py-3 border-t border-gray-100 flex items-center gap-3">
          <AccountControls />
        </div>
      </aside>

      {/* ── 메인 영역 ── */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">

        {/* 모바일 상단 헤더 (md 미만에서만 표시) */}
        <header className="md:hidden flex items-center justify-between px-5 py-4 bg-white border-b border-gray-100">
          <h1 className="text-base font-bold gradient-brand-text">GreedyReader</h1>
          <AccountControls />
        </header>

        {authentikError && (
          <p role="alert" className="border-b border-red-100 bg-red-50 p-3 text-sm text-red-700">
            {authentikError === 'link-conflict'
              ? '이 Authentik 계정 또는 기존 계정에 이미 연결된 로그인이 있습니다.'
              : 'Authentik 연결을 완료할 수 없습니다. 내 계정에서 다시 시도해 주세요.'}
          </p>
        )}

        {/* 스크롤 가능한 콘텐츠 — 모바일은 하단 탭바 높이만큼 여백 */}
        <main className="flex-1 overflow-auto pb-20 md:pb-0">
          <Outlet />
        </main>
      </div>

      <InstallPrompt />
      <UpdatePrompt />

      {/* ── 모바일 하단 탭바 (md 미만에서만 표시) ── */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-gray-100">
        <div className="flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex-1 flex flex-col items-center gap-0.5 py-3 text-xs font-medium transition-colors',
                  isActive ? 'text-violet-700' : 'text-gray-400',
                )
              }
            >
              <item.Icon size={22} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

    </div>
  )
}
