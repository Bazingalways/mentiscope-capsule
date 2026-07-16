import React, { useState } from "react";
import { AuthService } from "../services/auth/AuthService";
import { User, UserRole } from "../types";
import mentiscopeBanner from "../assets/images/mentiscope_banner_1784110071848.jpg";
import { 
  Brain, 
  Lock, 
  Mail, 
  User as UserIcon, 
  ChevronRight, 
  CheckSquare, 
  HelpCircle,
  FileText,
  KeyRound,
  ShieldAlert,
  ArrowLeft
} from "lucide-react";

interface AuthPageProps {
  onLoginSuccess: (user: User) => void;
  onNavigate: (page: string) => void;
}

type TabType = "student-login" | "student-register" | "intern-login" | "admin-login" | "forgot-password";

export default function AuthPage({ onLoginSuccess, onNavigate }: AuthPageProps) {
  const [activeTab, setActiveTab] = useState<TabType>("student-login");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Forms state
  const [rememberMe, setRememberMe] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Registration Form State
  const [regForm, setRegForm] = useState({
    name: "",
    email: "",
    age: "",
    gender: "Male",
    state: "Tamil Nadu",
    district: "Chennai",
    education: "Undergraduate",
    course: "B.Tech",
    specialization: "Computer Science",
    previousPercentage: "",
    collegeType: "Private",
    consent: false
  });

  const handleSetDemoCredentials = (role: UserRole) => {
    setError(null);
    setMessage(null);
    if (role === UserRole.STUDENT) {
      setLoginEmail("alex.mercer@candidate.edu");
      setLoginPassword("student123");
      setActiveTab("student-login");
    } else if (role === UserRole.INTERN) {
      setLoginEmail("clara@mentiscope.org");
      setLoginPassword("intern123");
      setActiveTab("intern-login");
    } else if (role === UserRole.SUPER_ADMIN) {
      setLoginEmail("admin@mentiscope.org");
      setLoginPassword("admin123");
      setActiveTab("admin-login");
    }
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginEmail) {
      setError("Email address is required.");
      return;
    }
    setLoading(true);
    try {
      const user = await AuthService.studentLogin(loginEmail, rememberMe);
      onLoginSuccess(user);
      onNavigate("dashboard");
    } catch (e: any) {
      setError(e.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleInternLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginEmail || !loginPassword) {
      setError("Both ID/Email and password are required.");
      return;
    }
    setLoading(true);
    try {
      const user = await AuthService.internLogin(loginEmail, loginPassword);
      onLoginSuccess(user);
      onNavigate("intern");
    } catch (e: any) {
      setError(e.message || "Intern verification failed");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginEmail || !loginPassword) {
      setError("Email and password are required.");
      return;
    }
    setLoading(true);
    try {
      const user = await AuthService.adminLogin(loginEmail, loginPassword);
      onLoginSuccess(user);
      onNavigate("admin");
    } catch (e: any) {
      setError(e.message || "Admin login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!regForm.name || !regForm.email || !regForm.age || !regForm.previousPercentage) {
      setError("Please complete all required demographic fields.");
      return;
    }
    const ageNum = parseInt(regForm.age);
    if (isNaN(ageNum) || ageNum < 15 || ageNum > 90) {
      setError("Please provide a valid participant age (15 to 90 years).");
      return;
    }
    const pctNum = parseFloat(regForm.previousPercentage);
    if (isNaN(pctNum) || pctNum < 0 || pctNum > 100) {
      setError("Please provide a valid previous examination percentage (0 to 100).");
      return;
    }
    if (!regForm.consent) {
      setError("Candidates must read and acknowledge the cognitive evaluation consent form.");
      return;
    }

    setLoading(true);
    try {
      const user = await AuthService.studentRegister({
        name: regForm.name,
        email: regForm.email,
        age: ageNum,
        gender: regForm.gender,
        state: regForm.state,
        district: regForm.district,
        education: regForm.education,
        course: regForm.course,
        specialization: regForm.specialization,
        previousExamPercentage: pctNum,
        collegeType: regForm.collegeType,
        consent: true
      });
      onLoginSuccess(user);
      onNavigate("dashboard");
    } catch (e: any) {
      setError(e.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginEmail) {
      setError("Please type your registered email.");
      return;
    }
    setLoading(true);
    try {
      await AuthService.requestForgotPassword(loginEmail);
      setMessage("A password reset link has been dispatched to your email address.");
      setTimeout(() => setActiveTab("student-login"), 3000);
    } catch (e: any) {
      setError("Failed to transmit forgot password link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xl shadow-slate-100/50">
        
        {/* Left Interactive Form Side */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
          <div>
            {/* Mentiscope Official Branding Banner */}
            <div className="mb-6 rounded-2xl overflow-hidden border border-slate-200/60 bg-slate-50 shadow-sm relative group">
              <img
                src={mentiscopeBanner}
                alt="Mentiscope Cognitive Assessment Banner - Powered by AI"
                className="w-full h-auto object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Brain className="h-3.5 w-3.5" />
              </div>
              <span className="font-sans font-bold tracking-tight text-xs text-slate-800">Mentiscope Gateway</span>
            </div>

            {/* Error alerts */}
            {error && (
              <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-100 text-xs font-semibold text-rose-800 flex items-start gap-2.5">
                <ShieldAlert className="h-4.5 w-4.5 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Success message */}
            {message && (
              <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-100 text-xs font-semibold text-emerald-800">
                {message}
              </div>
            )}

            {/* Tab Selection Row (Except for forgot-password) */}
            {activeTab !== "forgot-password" && (
              <div className="flex flex-wrap border-b border-slate-100 pb-2 mb-6 gap-1 sm:gap-2">
                {[
                  { id: "student-login", label: "Candidate Sign In" },
                  { id: "student-register", label: "Register Participant" },
                  { id: "intern-login", label: "Intern ID" },
                  { id: "admin-login", label: "Super Admin" }
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setActiveTab(t.id as TabType);
                      setError(null);
                      setMessage(null);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                      activeTab === t.id
                        ? "bg-slate-900 text-white"
                        : "text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}

            {/* A. STUDENT LOGIN */}
            {activeTab === "student-login" && (
              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">Candidate Assessment Login</h2>
                  <p className="text-xs text-slate-500">Access your saved evaluation session to start or resume cognitive testing.</p>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Candidate Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="alex.mercer@candidate.edu"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Remember Candidate ID</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setActiveTab("forgot-password")}
                      className="font-bold text-blue-600 hover:underline"
                    >
                      Forgot Credentials?
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700 shadow-sm"
                >
                  {loading ? "Establishing Session..." : "Access Candidate Portal"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* B. INTERN LOGIN */}
            {activeTab === "intern-login" && (
              <form onSubmit={handleInternLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">Psychology Intern Console</h2>
                  <p className="text-xs text-slate-500">Sign in with your assigned Intern ID to review test logs, question banks, and metrics.</p>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Intern Official Email / ID</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="clara@mentiscope.org"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Security Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition-all hover:bg-slate-800 shadow-sm"
                >
                  {loading ? "Authorising Intern ID..." : "Enter Intern Console"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* C. SUPER ADMIN LOGIN */}
            {activeTab === "admin-login" && (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">Super Administrator Login</h2>
                  <p className="text-xs text-slate-500">Sign in with root administrative access to manage modules, students, settings, and logs.</p>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Administrator Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="admin@mentiscope.org"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Security Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700 shadow-sm"
                >
                  {loading ? "Verifying Root Security..." : "Authorise & Enter System"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* D. CANDIDATE REGISTER */}
            {activeTab === "student-register" && (
              <form onSubmit={handleStudentRegister} className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">Candidate Demographics & Registration</h2>
                  <p className="text-xs text-slate-500">Mentiscope requires baseline demographics to score cognitive deviations correctly.</p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 max-h-[40vh] overflow-y-auto pr-2 border-y border-slate-100 py-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={regForm.name}
                      onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                      placeholder="Alex Mercer"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      placeholder="alex@gmail.com"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Age *</label>
                    <input
                      type="number"
                      required
                      value={regForm.age}
                      onChange={(e) => setRegForm({ ...regForm, age: e.target.value })}
                      placeholder="21"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Gender *</label>
                    <select
                      value={regForm.gender}
                      onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      <option>Male</option>
                      <option>Female</option>
                      <option>Other / Non-binary</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">State / Region *</label>
                    <input
                      type="text"
                      required
                      value={regForm.state}
                      onChange={(e) => setRegForm({ ...regForm, state: e.target.value })}
                      placeholder="Tamil Nadu"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">District *</label>
                    <input
                      type="text"
                      required
                      value={regForm.district}
                      onChange={(e) => setRegForm({ ...regForm, district: e.target.value })}
                      placeholder="Chennai"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Current Education *</label>
                    <select
                      value={regForm.education}
                      onChange={(e) => setRegForm({ ...regForm, education: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      <option>High School</option>
                      <option>Undergraduate</option>
                      <option>Postgraduate</option>
                      <option>Doctorate / PHD</option>
                      <option>Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Current Course *</label>
                    <input
                      type="text"
                      required
                      value={regForm.course}
                      onChange={(e) => setRegForm({ ...regForm, course: e.target.value })}
                      placeholder="Bachelor of Science"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Specialization *</label>
                    <input
                      type="text"
                      required
                      value={regForm.specialization}
                      onChange={(e) => setRegForm({ ...regForm, specialization: e.target.value })}
                      placeholder="Cognitive Science"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Previous Exam Score (%) *</label>
                    <input
                      type="number"
                      required
                      value={regForm.previousPercentage}
                      onChange={(e) => setRegForm({ ...regForm, previousPercentage: e.target.value })}
                      placeholder="88.5"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">School / College Type *</label>
                    <select
                      value={regForm.collegeType}
                      onChange={(e) => setRegForm({ ...regForm, collegeType: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      <option>Govt</option>
                      <option>Private</option>
                    </select>
                  </div>
                </div>

                {/* Consent Checkbox */}
                <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100/60 text-[11px] space-y-1.5">
                  <div className="flex gap-2">
                    <input
                      type="checkbox"
                      id="consent-check"
                      checked={regForm.consent}
                      onChange={(e) => setRegForm({ ...regForm, consent: e.target.checked })}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 mt-0.5"
                    />
                    <label htmlFor="consent-check" className="font-semibold text-slate-700 cursor-pointer">
                      I consent to submit my anonymised assessment data for psychometric research profiling.
                    </label>
                  </div>
                  <p className="text-[10px] text-slate-400 pl-6 leading-normal">
                    By submitting, you acknowledge that this study measures cognitive variables and does not constitute a clinical psychiatric diagnosis.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700 shadow-sm"
                >
                  {loading ? "Registering Candidate..." : "Start Assessment Session"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* E. FORGOT PASSWORD */}
            {activeTab === "forgot-password" && (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                <button
                  type="button"
                  onClick={() => setActiveTab("student-login")}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Return to Sign In</span>
                </button>

                <div className="space-y-1">
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">Forgotten Credentials</h2>
                  <p className="text-xs text-slate-500">Provide your registered participant email address and we'll dispatch a link to reset your security keys.</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="alex.mercer@candidate.edu"
                      className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700"
                >
                  {loading ? "Transmitting Reset Link..." : "Request Access Recovery"}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right Info and Quick-Demo Keys Bar */}
        <div className="lg:col-span-5 bg-slate-50 border-t lg:border-t-0 lg:border-l border-slate-100 p-6 sm:p-10 flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-mono font-bold tracking-widest text-blue-600 uppercase mb-1">Evaluation Info</h3>
              <h4 className="text-base font-bold text-slate-900">Psychometric Protocol</h4>
              <p className="text-xs text-slate-500 leading-relaxed mt-1.5">
                Each of the nine sequential capsule testing modules operates under standardized cognitive pressure guidelines. Ensure you take the test in a silent environment without interruptions.
              </p>
            </div>

            {/* Quick Demo Credentials Side Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <KeyRound className="h-4.5 w-4.5 text-blue-600" />
                <span>Sandbox Demo Access Keys</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                Avoid typing complex passwords during validation. Click any sandbox button below to auto-populate credential states instantly:
              </p>

              <div className="space-y-2 pt-1.5">
                <button
                  type="button"
                  onClick={() => handleSetDemoCredentials(UserRole.STUDENT)}
                  className="w-full flex items-center justify-between text-left rounded-xl bg-blue-50/50 hover:bg-blue-50 border border-blue-100 p-2.5 text-xs text-blue-900 transition-colors"
                >
                  <div>
                    <p className="font-bold">1. Mock Candidate Profile</p>
                    <p className="text-[10px] text-blue-700/80">Check student dashboard & active testing</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-blue-600" />
                </button>

                <button
                  type="button"
                  onClick={() => handleSetDemoCredentials(UserRole.INTERN)}
                  className="w-full flex items-center justify-between text-left rounded-xl bg-amber-50/50 hover:bg-amber-50 border border-amber-100 p-2.5 text-xs text-amber-900 transition-colors"
                >
                  <div>
                    <p className="font-bold">2. Psychology Intern</p>
                    <p className="text-[10px] text-amber-700/80">Check assigned parameters & bank logs</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-amber-600" />
                </button>

                <button
                  type="button"
                  onClick={() => handleSetDemoCredentials(UserRole.SUPER_ADMIN)}
                  className="w-full flex items-center justify-between text-left rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 p-2.5 text-xs text-slate-900 transition-colors"
                >
                  <div>
                    <p className="font-bold">3. System Administrator</p>
                    <p className="text-[10px] text-slate-600">Access root system settings, logs & charts</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-700" />
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200/50 text-[10px] text-slate-400 leading-relaxed">
            <span className="font-semibold text-slate-500">Security Note:</span> Mentiscope utilizes secure cookies and localized storage protocols. All communication is encrypted under 256-bit SSL rules.
          </div>
        </div>

      </div>
    </div>
  );
}
