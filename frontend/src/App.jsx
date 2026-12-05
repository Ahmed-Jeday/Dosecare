import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import NotFound from './pages/NotFound.jsx';
import PatientDashboard from './pages/PatientDashboard.jsx'
import DoctorDashboard from './pages/DoctorDashboard.jsx'
import RequireAuth from './components/RequireAuth.jsx';
import PublicOnly from './components/PublicOnly.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
          <Route path="/p" element={<RequireAuth role="patient"><PatientDashboard /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
          <Route path="/d" element={<RequireAuth role="doctor"><DoctorDashboard /></RequireAuth>} />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
