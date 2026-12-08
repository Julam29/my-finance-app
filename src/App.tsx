import { BrowserRouter, Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import ReportAnalyzer from './pages/ReportAnalyzer';
// import DetailPage from './pages/DetailPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/analyze" element={<ReportAnalyzer />} />
        {/* <Route path="/detail" element={<DetailPage />} /> */}
      </Routes>
    </BrowserRouter>
  );
}