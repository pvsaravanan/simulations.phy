import { Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import LawDetail from './pages/LawDetail'
import Laws from './pages/Laws'
import Logs from './pages/Logs'
import Simulations from './pages/Simulations'
import Workbench from './pages/Workbench'

function NotFound() {
  return (
    <div className="container mx-auto px-4 py-12 text-center">
      <div className="speech-bubble mx-auto">
        <h1 className="text-4xl font-bold text-black">Page not found</h1>
      </div>
      <p className="mt-10 text-lg text-gray-800">
        <Link className="underline text-black" to="/simulations">Back to the simulations</Link>
      </p>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="simulations" element={<Simulations />} />
        <Route path="simulations/:id" element={<Workbench />} />
        <Route path="solve" element={<Workbench />} />
        <Route path="laws" element={<Laws />} />
        <Route path="laws/:id" element={<LawDetail />} />
        <Route path="logs" element={<Logs />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
