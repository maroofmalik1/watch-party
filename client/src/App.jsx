import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home      from './pages/Home.jsx';
import WatchRoom from './pages/WatchRoom.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"            element={<Home />} />
        <Route path="/room/:roomId" element={<WatchRoom />} />
      </Routes>
    </BrowserRouter>
  );
}
