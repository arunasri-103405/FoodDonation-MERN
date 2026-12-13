import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Shell from './components/Shell';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import Discover from './pages/Discover';
import NewDonation from './pages/NewDonation';
import Requests from './pages/Requests';
import MyRequests from './pages/MyRequests';
function RoleRoute({role,children}){const {user}=useAuth();return user?.role===role?children:<Navigate to="/" replace/>;}
export default function App(){return <Routes><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/><Route element={<ProtectedRoute><Shell/></ProtectedRoute>}><Route index element={<Dashboard/>}/><Route path="/discover" element={<Discover/>}/><Route path="/donations/new" element={<RoleRoute role="donor"><NewDonation/></RoleRoute>}/><Route path="/requests" element={<RoleRoute role="donor"><Requests/></RoleRoute>}/><Route path="/my-requests" element={<RoleRoute role="recipient"><MyRequests/></RoleRoute>}/></Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes>;}
