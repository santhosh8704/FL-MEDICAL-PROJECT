import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login        from './pages/Login';
import Register     from './pages/Register';
import AdminDash    from './pages/AdminDash';
import HospitalDash from './pages/HospitalDash';
import Predict      from './pages/Predict';

function PrivateRoute({ children, role }) {
  const token    = localStorage.getItem('fl_token');
  const userRole = localStorage.getItem('fl_role');
  if (!token) return <Navigate to="/login" />;
  if (role && userRole !== role) return <Navigate to="/login" />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"         element={<Navigate to="/login" />} />
        <Route path="/login"    element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/admin"    element={
          <PrivateRoute role="admin"><AdminDash /></PrivateRoute>
        } />
        <Route path="/hospital" element={
          <PrivateRoute role="hospital"><HospitalDash /></PrivateRoute>
        } />
        <Route path="/predict"  element={
          <PrivateRoute><Predict /></PrivateRoute>
        } />
      </Routes>
    </BrowserRouter>
  );
}
