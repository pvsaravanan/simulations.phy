import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { BTN_BASE, BTN_OUTLINE, cx } from './ui'

const NAV_LINK =
  'text-black hover:text-gray-700 font-jetbrains border-b-2 border-transparent hover:border-black transition-colors hover-pop'

export function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="border-b-4 border-black bg-white">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <Link className="text-2xl font-bold text-black font-comic" to="/">
            Simulations.phy
          </Link>
          <div className="md:hidden">
            <button
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className={cx(BTN_BASE, 'hover:bg-accent hover:text-accent-foreground h-10 w-10 text-black')}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
          <nav className="hidden md:flex items-center justify-center absolute left-1/2 transform -translate-x-1/2">
            <ul className="flex space-x-8">
              <li>
                <NavLink className={cx(NAV_LINK, 'hover-text-blue')} to="/" end>
                  Home
                </NavLink>
              </li>
              <li>
                <NavLink className={cx(NAV_LINK, 'hover-text-green')} to="/simulations">
                  Simulations
                </NavLink>
              </li>
            </ul>
          </nav>
          <div className="hidden md:flex items-center space-x-4">
            <Link to="/laws" tabIndex={-1}>
              <button
                className={cx(
                  BTN_BASE,
                  BTN_OUTLINE,
                  'h-10 px-4 py-2 border-black text-black hover:bg-gray-100 font-jetbrains hover-pop hover-purple',
                )}
              >
                Laws
              </button>
            </Link>
            <Link to="/solve" tabIndex={-1}>
              <button
                className={cx(
                  BTN_BASE,
                  'h-10 px-4 py-2 bg-black text-white hover:bg-gray-800 font-jetbrains hover-pop hover-blue',
                )}
              >
                Solve
              </button>
            </Link>
          </div>
        </div>
        {open && (
          <nav className="md:hidden border-t-2 border-black py-4" onClick={() => setOpen(false)}>
            <ul className="flex flex-col space-y-3 font-jetbrains">
              <li><Link className="text-black underline" to="/">Home</Link></li>
              <li><Link className="text-black underline" to="/simulations">Simulations</Link></li>
              <li><Link className="text-black underline" to="/laws">Laws</Link></li>
              <li><Link className="text-black underline" to="/solve">Solve a Problem</Link></li>
            </ul>
          </nav>
        )}
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="border-t border-black py-6">
      <div className="container mx-auto px-4 text-center">
        <p className="text-black font-code">© 2026 Simulations.phy. All rights reserved.</p>
      </div>
    </footer>
  )
}

export default function Layout() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
