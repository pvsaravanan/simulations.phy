import { Link } from 'react-router-dom'
import FamilyArt from '../components/FamilyArt'
import { BTN_BASE_LG, BTN_OUTLINE, cx } from '../components/ui'
import type { Family } from '../lib/types'

const FEATURED: { id: string; family: Family; title: string; blurb: string; hover: string }[] = [
  {
    id: 'projectile-range',
    family: 'projectile',
    title: 'Projectile Motion',
    blurb: 'Kick a ball and watch its arc, range and peak height, checked twice.',
    hover: 'hover-panel-purple',
  },
  {
    id: 'incline-frictionless',
    family: 'incline',
    title: 'Block on an Incline',
    blurb: 'See the forces along the slope and how friction changes the slide.',
    hover: 'hover-panel-green',
  },
  {
    id: 'atwood-accel',
    family: 'atwood',
    title: 'Atwood Machine',
    blurb: 'Two masses, one pulley: tension and acceleration from a real rope model.',
    hover: 'hover-panel-purple',
  },
]

export default function Home() {
  return (
    <div className="container mx-auto px-4 py-12">
      {/* Hero */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-20">
        <div className="comic-panel p-8 bg-white relative overflow-hidden">
          <div className="action-lines" />
          <div className="relative z-10">
            <div className="speech-bubble mb-8 transform rotate-2 hover-bubble-purple">
              <h1 className="text-4xl md:text-5xl font-bold mb-0 text-black">Watch Your Physics Problems Move</h1>
            </div>
            <p className="text-lg mb-8 text-gray-800 font-comic">
              Type a mechanics or circuits problem and see it play out. Every number is traced back to your words, the
              answer is cross-checked by an independent simulator, and when we can't check it, we say so.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link to="/solve" tabIndex={-1}>
                <button
                  className={cx(
                    BTN_BASE_LG,
                    'bg-black text-white hover:bg-gray-800 text-lg px-6 py-6 h-auto font-jetbrains hover-pop',
                  )}
                >
                  Solve a Problem
                </button>
              </Link>
              <Link to="/simulations" tabIndex={-1}>
                <button
                  className={cx(
                    BTN_BASE_LG,
                    BTN_OUTLINE,
                    'border-black text-black hover:bg-gray-100 text-lg px-6 py-6 h-auto font-jetbrains hover-pop',
                  )}
                >
                  Browse Examples
                </button>
              </Link>
            </div>
          </div>
          <div className="comic-diamond" style={{ top: 20, right: 40 }} />
          <div className="comic-diamond" style={{ bottom: 60, left: 30 }} />
        </div>
        <div className="comic-panel bg-white relative overflow-hidden">
          <div className="action-lines" />
          <div className="relative p-4">
            <div className="comic-text-box absolute top-4 right-4 transform rotate-3 z-10 hover-box-green">
              <h2 className="text-xl font-bold m-0 font-comic">STUCK ON A PHYSICS PROBLEM?</h2>
            </div>
            <img
              alt="A student stuck at a desk piled with papers"
              loading="eager"
              width={600}
              height={600}
              decoding="async"
              className="w-full h-auto "
              src="/img/hero.png"
            />
          </div>
        </div>
      </section>

      {/* Featured */}
      <section className="mb-20">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-3xl font-bold text-black font-comic hover-text-blue">Featured Simulations</h2>
          <Link className="text-black underline font-jetbrains hover-pop" to="/simulations">
            View All
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {FEATURED.map((f) => (
            <Link key={f.id} to={`/simulations/${f.id}`}>
              <div className="border-2 border-black overflow-hidden hover-pop transition-all">
                <div className={cx('comic-panel', f.hover)}>
                  <FamilyArt family={f.family} title={f.title} className="w-full h-48 object-cover " />
                </div>
                <div className="p-4">
                  <h3 className="text-xl font-bold mb-2 text-black font-comic hover-text-blue">{f.title}</h3>
                  <p className="text-gray-800 font-comic">{f.blurb}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mb-20">
        <h2 className="text-3xl font-bold mb-8 text-center text-black font-comic">How It Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6 comic-panel hover-panel-blue bg-gray-100 relative">
            <div className="comic-text-box absolute top-0 left-0 bg-black text-white z-10 hover-box-blue">
              <h3 className="text-lg font-bold m-0 text-black font-comic hover-text-white">PHYSGATE CHECKS EVERY READING</h3>
            </div>
            <div className="comic-text-box absolute bottom-4 right-4 max-w-[80%] z-10">
              <p className="m-0 font-comic text-m">
                EVERY NUMBER MUST COME FROM YOUR WORDS. THE LAWS MUST PIN DOWN ONE ANSWER. A SEPARATE SIMULATOR MUST
                AGREE. OTHERWISE WE TELL YOU.
              </p>
            </div>
            <img
              alt="A delighted student holding a checked answer"
              loading="lazy"
              width={400}
              height={200}
              decoding="async"
              className="w-full h-48 object-cover"
              src="/img/gates.png"
            />
          </div>
          <div className="md:col-span-6 comic-panel hover-panel-purple bg-gray-100 relative">
            <div className="comic-text-box absolute bottom-4 left-4 max-w-[80%] z-10">
              <h2 className="text-lg font-bold m-0 font-comic">WHAT IF?</h2>
              <p className="m-0 font-comic text-sm">Drag a slider: the solver and simulator re-run.</p>
            </div>
            <img
              alt="A hero sprinting through the sky"
              loading="lazy"
              width={400}
              height={200}
              decoding="async"
              className="w-full h-65 object-cover"
              src="/img/whatif.png"
            />
          </div>
        </div>
        <div className="relative h-20">
          <div className="comic-triangle" style={{ bottom: 0, left: '10%' }} />
          <div className="comic-diamond" style={{ top: 0, right: '10%', background: '#d1d5db' }} />
        </div>
      </section>

      {/* CTA */}
      <section className="text-center border-2 border-black p-8 comic-panel hover-panel-purple bg-gray-50">
        <h2 className="text-3xl font-bold mb-4 text-black font-comic hover-text-purple">Ready to Test It?</h2>
        <p className="text-lg mb-8 max-w-2xl mx-auto text-gray-800 font-comic">
          Pick one of the curated problems or paste your own. You get a cross-checked simulation, an honest amber
          label, or a clear refusal. Never an unchecked guess dressed up as checked.
        </p>
        <div className="flex justify-center gap-4 flex-wrap">
          <Link to="/simulations" tabIndex={-1}>
            <button
              className={cx(
                BTN_BASE_LG,
                'bg-black text-white hover:bg-gray-800 text-lg px-6 py-6 h-auto font-jetbrains hover-pop hover-blue',
              )}
            >
              Browse Simulations
            </button>
          </Link>
          <Link to="/laws" tabIndex={-1}>
            <button
              className={cx(
                BTN_BASE_LG,
                BTN_OUTLINE,
                'border-black text-black hover:bg-gray-100 text-lg px-6 py-6 h-auto font-jetbrains hover-pop hover-green',
              )}
            >
              Law Library
            </button>
          </Link>
        </div>
      </section>
    </div>
  )
}
