import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import SplashScreen from '@/components/public/SplashScreen';
import PublicLayout from '@/layouts/PublicLayout';
import UserLayout from '@/layouts/UserLayout';
import AdminLayout from '@/layouts/AdminLayout';
import ProtectedRoute from '@/routes/ProtectedRoute';
import AdminRoute from '@/routes/AdminRoute';
import GuestRoute from '@/routes/GuestRoute';
import Home from '@/pages/public/Home';
import About from '@/pages/public/About';
import Facilities from '@/pages/public/Facilities';
import Transformations from '@/pages/public/Transformations';
import Membership from '@/pages/public/Membership';
import Contact from '@/pages/public/Contact';
import Store from '@/pages/public/Store';
import GymEquipment from '@/pages/public/GymEquipment';
import GymEquipmentDetails from '@/pages/public/GymEquipmentDetails';
import Franchise from '@/pages/public/Franchise';
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import VerifyEmail from '@/pages/auth/VerifyEmail';
import ForgotPassword from '@/pages/auth/ForgotPassword';
import ResetPassword from '@/pages/auth/ResetPassword';
import TermsAndConditions from '@/pages/auth/TermsAndConditions';
import PrivacyPolicy from '@/pages/public/PrivacyPolicy';
import Dashboard from '@/pages/user/Dashboard';
import Profile from '@/pages/user/Profile';
import MyGym from '@/pages/user/MyGym';
import MembershipPage from '@/pages/user/Membership';
import Payments from '@/pages/user/Payments';
import BodyProgress from '@/pages/user/BodyProgress';
import UserStore from '@/pages/user/Store';
import SupplementDetails from '@/pages/user/SupplementDetails';
import Cart from '@/pages/user/Cart';
import Checkout from '@/pages/user/Checkout';
import Orders from '@/pages/user/Orders';
import Notifications from '@/pages/user/Notifications';
import Settings from '@/pages/user/Settings';
import AdminDashboard from '@/pages/admin/AdminDashboard';
import AdminUsers from '@/pages/admin/AdminUsers';
import AdminAdmissions from '@/pages/admin/AdminAdmissions';
import AdminOfflineAdmissions from '@/pages/admin/AdminOfflineAdmissions';
import AdminOfflineMembershipRenewals from '@/pages/admin/AdminOfflineMembershipRenewals';
import AdminOfflineBodyMeasurements from '@/pages/admin/AdminOfflineBodyMeasurements';
import AdminOfflineReceipts from '@/pages/admin/AdminOfflineReceipts';
import AdminOfflinePt from '@/pages/admin/AdminOfflinePt';
import AdminDietPlans from '@/pages/admin/AdminDietPlans';
import DietPlans from '@/pages/public/DietPlans';
import DietPlanDetails from '@/pages/public/DietPlanDetails';
import AdminMembershipPlans from '@/pages/admin/AdminMembershipPlans';
import AdminMemberships from '@/pages/admin/AdminMemberships';
import AdminPayments from '@/pages/admin/AdminPayments';
import AdminBodyMeasurements from '@/pages/admin/AdminBodyMeasurements';
import AdminMemberMeasurements from '@/pages/admin/AdminMemberMeasurements';
import AdminTransformations from '@/pages/admin/AdminTransformations';
import AdminProducts from '@/pages/admin/AdminProducts';
import AdminOrders from '@/pages/admin/AdminOrders';
import AdminSupplementSelling from '@/pages/admin/AdminSupplementSelling';
import AdminSupplementSellingDetails from '@/pages/admin/AdminSupplementSellingDetails';
import AdminSupplementBill from '@/pages/admin/AdminSupplementBill';
import AdminGymEquipment from '@/pages/admin/AdminGymEquipment';
import AdminNotifications from '@/pages/admin/AdminNotifications';
import AdminSettings from '@/pages/admin/AdminSettings';
import AdminProfile from '@/pages/admin/AdminProfile';
import AdminBadges from '@/pages/admin/AdminBadges';
import AdminBadgeManager from '@/pages/admin/AdminBadgeManager';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  useAuth();

  if (showSplash) return <SplashScreen onComplete={() => setShowSplash(false)} />;

  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages are available only to visitors who are not signed in. */}
        <Route element={<GuestRoute><PublicLayout /></GuestRoute>}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/facilities" element={<Facilities />} />
          <Route path="/transformations" element={<Transformations />} />
          <Route path="/membership" element={<Membership />} />
          <Route path="/diet-plans" element={<DietPlans />} />
          <Route path="/diet-plans/:slug" element={<DietPlanDetails />} />
          <Route path="/store" element={<Store />} />
          <Route path="/supplements" element={<Navigate to="/store" replace />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/gym-equipment" element={<GymEquipment />} />
          <Route path="/equipment" element={<Navigate to="/gym-equipment" replace />} />
          <Route path="/gym-equipment/:slug" element={<GymEquipmentDetails />} />
          <Route path="/franchise" element={<Franchise />} />
        </Route>

        <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
        <Route path="/terms-and-conditions" element={<GuestRoute><TermsAndConditions /></GuestRoute>} />
        <Route path="/privacy-policy" element={<GuestRoute><PrivacyPolicy /></GuestRoute>} />
        <Route path="/verify-email" element={<GuestRoute><VerifyEmail /></GuestRoute>} />
        <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
        <Route path="/reset-password" element={<GuestRoute><ResetPassword /></GuestRoute>} />

        <Route path="/user" element={<ProtectedRoute><UserLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/user/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="profile" element={<Profile />} />
          <Route path="gym" element={<MyGym />} />
          <Route path="membership" element={<MembershipPage />} />
          <Route path="payments" element={<Payments />} />
          <Route path="body-progress" element={<BodyProgress />} />
          <Route path="store" element={<UserStore />} />
          <Route path="store/:id" element={<SupplementDetails />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="orders" element={<Orders />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="profile" element={<AdminProfile />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="admissions" element={<AdminAdmissions />} />
          <Route path="offline-admissions" element={<AdminOfflineAdmissions />} />
          <Route path="offline-membership-renewals" element={<AdminOfflineMembershipRenewals />} />
          <Route path="offline-body-measurements" element={<AdminOfflineBodyMeasurements />} />
          <Route path="offline-receipts" element={<AdminOfflineReceipts />} />
          <Route path="offline-pt-admissions" element={<AdminOfflinePt mode="admission" />} />
          <Route path="offline-pt-renewals" element={<AdminOfflinePt mode="renewal" />} />
          <Route path="diet-plans" element={<AdminDietPlans />} />
          <Route path="membership-plans" element={<AdminMembershipPlans />} />
          <Route path="memberships" element={<AdminMemberships />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="body-measurements" element={<AdminBodyMeasurements />} />
          <Route path="body-measurements/:userId" element={<AdminMemberMeasurements />} />
          <Route path="transformations" element={<AdminTransformations />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="gym-equipment" element={<AdminGymEquipment />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="supplement-selling" element={<AdminSupplementSelling />} />
          <Route path="supplement-selling/:id" element={<AdminSupplementSellingDetails />} />
          <Route path="supplement-selling/bill/:id" element={<AdminSupplementBill />} />
          <Route path="banners" element={<AdminBadges />} />
          <Route path="banners/:section" element={<AdminBadgeManager />} />
          <Route path="notifications" element={<AdminNotifications />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
