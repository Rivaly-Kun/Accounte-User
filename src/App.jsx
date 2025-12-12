import { useState, useEffect } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  sendPasswordResetEmail,
} from "firebase/auth";
import { ref, set, get, onValue } from "firebase/database";
import { auth, db } from "./services/firebase.js";
import Dashboard from "./pages/dashboard.jsx";

function Field({
  label,
  type = "text",
  name,
  value,
  onChange,
  autoComplete,
  placeholder,
}) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-[#11302b]">
        {label}
      </label>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        className="w-full rounded-xl border-2 border-[#b0c4b2]/50 bg-white px-4 py-3 text-gray-900 placeholder-gray-400 transition duration-200 focus:border-[#56806d] focus:outline-none focus:ring-4 focus:ring-[#56806d]/20"
      />
    </div>
  );
}

function App() {
  const [mode, setMode] = useState("login");
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [loginFields, setLoginFields] = useState({ email: "", password: "" });
  const [registerFields, setRegisterFields] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        // Check user status in Firebase
        try {
          const userStatusRef = ref(db, `members/${currentUser.uid}/status`);
          const statusSnapshot = await get(userStatusRef);
          const userStatus = statusSnapshot.val() || "active";

          if (userStatus === "suspended" || userStatus === "archived") {
            // Sign out user if account is suspended or archived
            await signOut(auth);
            setAuthError(
              `Your account has been ${userStatus}. Please contact support.`
            );
            setUser(null);
            setLoading(false);
            return;
          }
        } catch (error) {
          console.error("Error checking user status:", error);
        }
      }
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLoginChange = (event) => {
    const { name, value } = event.target;
    setLoginFields((prev) => ({ ...prev, [name]: value }));
  };

  const handleRegisterChange = (event) => {
    const { name, value } = event.target;
    setRegisterFields((prev) => ({ ...prev, [name]: value }));
  };

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    setAuthError("");
    if (!loginFields.email || !loginFields.password) {
      setAuthError("Please fill out both fields.");
      return;
    }

    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        loginFields.email.trim(),
        loginFields.password
      );

      // Check if user account is suspended or archived
      const userStatusRef = ref(
        db,
        `members/${userCredential.user.uid}/status`
      );
      const statusSnapshot = await get(userStatusRef);
      const userStatus = statusSnapshot.val() || "active";

      if (userStatus === "suspended" || userStatus === "archived") {
        await signOut(auth);
        setAuthError(
          `Your account has been ${userStatus}. Please contact support.`
        );
        return;
      }

      setLoginFields({ email: "", password: "" });
    } catch (error) {
      console.error("Login error:", error);
      let errorMessage = "Failed to sign in. Please check your credentials.";

      if (error.code === "auth/invalid-email") {
        errorMessage = "Invalid email address format.";
      } else if (error.code === "auth/user-not-found") {
        errorMessage = "No account found with this email address.";
      } else if (error.code === "auth/wrong-password") {
        errorMessage = "Incorrect password. Please try again.";
      } else if (error.code === "auth/invalid-credential") {
        errorMessage =
          "Invalid email or password. Please check your credentials.";
      } else if (error.code === "auth/too-many-requests") {
        errorMessage =
          "Too many failed login attempts. Please try again later.";
      } else if (error.code === "auth/user-disabled") {
        errorMessage = "This account has been disabled.";
      }

      setAuthError(errorMessage);
    }
  };

  const handleRegisterSubmit = async (event) => {
    event.preventDefault();
    setAuthError("");

    if (registerFields.password !== registerFields.confirmPassword) {
      setAuthError("Passwords do not match.");
      return;
    }

    if (registerFields.password.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        registerFields.email,
        registerFields.password
      );

      console.log("User created:", userCredential.user.uid);

      // Save member data to database (without email - stored only in auth)
      const memberData = {
        firstName: registerFields.firstName,
        lastName: registerFields.lastName,
        createdAt: new Date().toISOString(),
      };

      console.log("Saving to database:", memberData);

      await set(ref(db, `members/${userCredential.user.uid}`), memberData);

      console.log("Data saved successfully");

      setRegisterFields({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
    } catch (error) {
      console.error("Registration error:", error);
      setAuthError(error.message || "Failed to create account.");
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setResetMessage("");
    setAuthError("");

    if (!resetEmail) {
      setAuthError("Please enter your email address.");
      return;
    }

    try {
      await sendPasswordResetEmail(auth, resetEmail);
      setResetMessage(
        "Password reset email sent! Check your inbox to reset your password."
      );
      setResetEmail("");
      setTimeout(() => {
        setShowForgotPassword(false);
        setResetMessage("");
      }, 3000);
    } catch (error) {
      console.error("Password reset error:", error);
      setAuthError(
        error.message || "Failed to send reset email. Please check your email."
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f8faf8] via-white to-[#e8f0e8] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#b0c4b2] border-t-[#11302b]"></div>
          <div className="text-[#11302b] text-lg font-medium">Loading...</div>
        </div>
      </div>
    );
  }

  if (user) {
    return <Dashboard />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f8faf8] via-white to-[#e8f0e8] px-4 py-12">
      <div className="mx-auto max-w-md">
        {/* Logo */}
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl shadow-2xl shadow-[#11302b]/25 overflow-hidden ring-2 ring-[#b0c4b2]/30">
            <img
              src="/imgs/Logo.png"
              alt="Accounte Logo"
              className="h-full w-full object-cover"
            />
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-[#11302b] to-[#56806d] bg-clip-text text-transparent">
            Accounte
          </h1>
          <p className="text-sm text-[#56806d] mt-1">
            Student Book Marketplace
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-3xl border border-[#b0c4b2]/40 bg-white p-8 shadow-2xl shadow-[#11302b]/10">
          {/* Tab Switcher */}
          <div className="mb-8 flex gap-2 rounded-2xl bg-[#b0c4b2]/20 p-1.5">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                mode === "login"
                  ? "bg-gradient-to-r from-[#11302b] to-[#1a4a40] text-white shadow-md"
                  : "text-[#56806d] hover:text-[#11302b]"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                mode === "register"
                  ? "bg-gradient-to-r from-[#11302b] to-[#1a4a40] text-white shadow-md"
                  : "text-[#56806d] hover:text-[#11302b]"
              }`}
            >
              Register
            </button>
          </div>

          {/* Header */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900">
              {mode === "login" ? "Welcome back" : "Create account"}
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              {mode === "login"
                ? "Sign in to access your dashboard"
                : "Join the marketplace today"}
            </p>
          </div>

          {authError && (
            <div className="mb-6 rounded-xl border border-red-300/50 bg-red-50 px-4 py-3.5 text-sm text-red-700 flex items-start gap-3">
              <svg
                className="w-5 h-5 flex-shrink-0 mt-0.5"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{authError}</span>
            </div>
          )}

          {mode === "login" ? (
            <form className="space-y-4" onSubmit={handleLoginSubmit}>
              <Field
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={loginFields.email}
                onChange={handleLoginChange}
              />
              <Field
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={loginFields.password}
                onChange={handleLoginChange}
              />
              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-[#b0c4b2] text-[#56806d] focus:ring-2 focus:ring-[#56806d]/30"
                  />
                  <span>Remember me</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotPassword(true)}
                  className="font-medium text-[#56806d] hover:text-[#11302b] transition"
                >
                  Forgot password?
                </button>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-[#11302b] to-[#1a4a40] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#11302b]/30 transition-all duration-200 hover:shadow-xl hover:shadow-[#11302b]/40 hover:scale-[1.02] active:scale-[0.98]"
              >
                Sign In
              </button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={handleRegisterSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="First name"
                  name="firstName"
                  autoComplete="given-name"
                  placeholder="John"
                  value={registerFields.firstName}
                  onChange={handleRegisterChange}
                />
                <Field
                  label="Last name"
                  name="lastName"
                  autoComplete="family-name"
                  placeholder="Doe"
                  value={registerFields.lastName}
                  onChange={handleRegisterChange}
                />
              </div>
              <Field
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={registerFields.email}
                onChange={handleRegisterChange}
              />
              <Field
                label="Password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Create a password"
                value={registerFields.password}
                onChange={handleRegisterChange}
              />
              <Field
                label="Confirm password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={registerFields.confirmPassword}
                onChange={handleRegisterChange}
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-[#11302b] to-[#1a4a40] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#11302b]/30 transition-all duration-200 hover:shadow-xl hover:shadow-[#11302b]/40 hover:scale-[1.02] active:scale-[0.98]"
              >
                Create Account
              </button>
            </form>
          )}
        </div>

        {/* Footer */}
        <p className="mt-8 text-center text-sm text-[#56806d]">
          🔒 Protected by Firebase Authentication
        </p>
      </div>

      {/* Forgot Password Modal */}
      {showForgotPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-2xl animate-slideUp">
            <h2 className="mb-2 text-2xl font-bold text-gray-900">
              Reset Password
            </h2>
            <p className="mb-8 text-sm text-gray-600">
              Enter your email address and we'll send you a link to reset your
              password.
            </p>

            {resetMessage && (
              <div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3.5 text-sm text-green-700 flex items-start gap-3">
                <svg
                  className="w-5 h-5 flex-shrink-0 mt-0.5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{resetMessage}</span>
              </div>
            )}

            {authError && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700 flex items-start gap-3">
                <svg
                  className="w-5 h-5 flex-shrink-0 mt-0.5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleForgotPassword} className="space-y-5">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-[#11302b]">
                  Email Address
                </label>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full rounded-xl border-2 border-[#b0c4b2]/50 bg-white px-4 py-3 text-gray-900 placeholder-gray-400 transition duration-200 focus:border-[#56806d] focus:outline-none focus:ring-4 focus:ring-[#56806d]/20"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-[#11302b] to-[#1a4a40] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#11302b]/30 transition-all duration-200 hover:shadow-xl hover:shadow-[#11302b]/40 hover:scale-[1.02] active:scale-[0.98]"
              >
                Send Reset Link
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowForgotPassword(false);
                  setResetEmail("");
                  setAuthError("");
                  setResetMessage("");
                }}
                className="w-full rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 hover:border-gray-300"
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
