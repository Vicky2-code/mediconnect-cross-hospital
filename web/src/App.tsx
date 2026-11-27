import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { AppLayout } from "./components/AppLayout";
import { PublicLayout } from "./components/PublicLayout";
import { homeForRole, RequireAuth, RequireRole, useAuth } from "./lib/auth";

import { HomePage } from "./pages/Home";
import { LoginPage } from "./pages/auth/Login";
import { RegisterPage } from "./pages/auth/Register";
import { ForgotPasswordPage } from "./pages/auth/ForgotPassword";
import { ResetPasswordPage } from "./pages/auth/ResetPassword";
import { DoctorsPage } from "./pages/public/Doctors";
import { BookPage } from "./pages/public/Book";
import { ContactPage } from "./pages/public/Contact";
import { PrivacyPage } from "./pages/public/Privacy";
import { NotFoundPage } from "./pages/NotFound";

import { PatientOverview } from "./pages/patient/Overview";
import { RecordsPage } from "./pages/patient/Records";
import { PatientAppointments } from "./pages/patient/Appointments";
import { ConsentsPage } from "./pages/patient/Consents";
import { AccessLogPage } from "./pages/patient/AccessLog";
import { ProfilePage } from "./pages/patient/Profile";
import { NotificationsPage } from "./pages/shared/Notifications";
import { SettingsPage } from "./pages/shared/Settings";

import { DoctorToday } from "./pages/doctor/Today";
import { DoctorPatients } from "./pages/doctor/Patients";
import { PatientRecordPage } from "./pages/doctor/PatientRecord";
import { QueuePage } from "./pages/doctor/Queue";
import { NurseToday } from "./pages/nurse/Today";

import { AdminOverview } from "./pages/admin/Overview";
import { StaffPage } from "./pages/admin/Staff";
import { DepartmentsPage } from "./pages/admin/Departments";
import { AdminAppointments } from "./pages/admin/Appointments";
import { AuditPage } from "./pages/admin/Audit";
import { MessagesPage } from "./pages/admin/Messages";
import { NetworkOverview } from "./pages/admin/NetworkOverview";
import { HospitalsPage } from "./pages/admin/Hospitals";

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname, location.hash]);
  return null;
}

function WorkspaceIndex() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homeForRole(user.role)} replace />;
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="doctors" element={<DoctorsPage />} />
          <Route path="book" element={<BookPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
        </Route>

        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />

        <Route
          path="app"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<WorkspaceIndex />} />

          <Route
            path="overview"
            element={
              <RequireRole roles={["patient"]}>
                <PatientOverview />
              </RequireRole>
            }
          />

          <Route
            path="records"
            element={
              <RequireRole roles={["patient"]}>
                <RecordsPage />
              </RequireRole>
            }
          />
          <Route
            path="appointments"
            element={
              <RequireRole roles={["patient"]}>
                <PatientAppointments />
              </RequireRole>
            }
          />
          <Route
            path="consents"
            element={
              <RequireRole roles={["patient"]}>
                <ConsentsPage />
              </RequireRole>
            }
          />
          <Route
            path="access-log"
            element={
              <RequireRole roles={["patient"]}>
                <AccessLogPage />
              </RequireRole>
            }
          />
          <Route
            path="profile"
            element={
              <RequireRole roles={["patient"]}>
                <ProfilePage />
              </RequireRole>
            }
          />

          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="settings" element={<SettingsPage />} />

          <Route
            path="queue"
            element={
              <RequireRole roles={["doctor", "nurse", "hospital_admin", "super_admin"]}>
                <QueuePage />
              </RequireRole>
            }
          />
          <Route
            path="doctor"
            element={
              <RequireRole roles={["doctor"]}>
                <DoctorToday />
              </RequireRole>
            }
          />
          <Route
            path="doctor/patients"
            element={
              <RequireRole roles={["doctor", "nurse"]}>
                <DoctorPatients />
              </RequireRole>
            }
          />
          <Route
            path="doctor/patients/:patientId"
            element={
              <RequireRole roles={["doctor", "nurse"]}>
                <PatientRecordPage />
              </RequireRole>
            }
          />
          <Route
            path="nurse"
            element={
              <RequireRole roles={["nurse"]}>
                <NurseToday />
              </RequireRole>
            }
          />

          <Route
            path="admin"
            element={
              <RequireRole roles={["hospital_admin", "super_admin"]}>
                <AdminOverview />
              </RequireRole>
            }
          />
          <Route
            path="admin/staff"
            element={
              <RequireRole roles={["hospital_admin", "super_admin"]}>
                <StaffPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/departments"
            element={
              <RequireRole roles={["hospital_admin", "super_admin"]}>
                <DepartmentsPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/appointments"
            element={
              <RequireRole roles={["hospital_admin", "super_admin"]}>
                <AdminAppointments />
              </RequireRole>
            }
          />
          <Route
            path="admin/audit"
            element={
              <RequireRole roles={["hospital_admin", "super_admin"]}>
                <AuditPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/messages"
            element={
              <RequireRole roles={["hospital_admin", "super_admin"]}>
                <MessagesPage />
              </RequireRole>
            }
          />

          <Route
            path="network"
            element={
              <RequireRole roles={["super_admin"]}>
                <NetworkOverview />
              </RequireRole>
            }
          />
          <Route
            path="network/hospitals"
            element={
              <RequireRole roles={["super_admin"]}>
                <HospitalsPage />
              </RequireRole>
            }
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
