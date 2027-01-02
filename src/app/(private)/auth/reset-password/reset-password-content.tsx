"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { checkResetLink, resetPassword } from "@/lib/password-reset";

const MIN_PASSWORD_LENGTH = 6;
/** The countdown appears once this little time is left. */
const COUNTDOWN_FROM_SECONDS = 10 * 60;
const EXPIRED_MESSAGE = "Reset token has expired. Please request a new one.";

export default function ResetPassword() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [formData, setFormData] = useState({
    password: "",
    password_confirmation: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({
    password: "",
    password_confirmation: "",
  });

  // Extract token and email from URL parameters (from reset email)
  const token = searchParams.get("token");
  const email = searchParams.get("email");

  // `deadline` is on this device's clock, but built from the server's seconds left, so a
  // wrong clock cannot shorten or stretch it.
  const [checked, setChecked] = useState(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [deadMessage, setDeadMessage] = useState("");

  useEffect(() => {
    if (!token || !email) return;
    let cancelled = false;
    void checkResetLink(email, token).then((link) => {
      if (cancelled) return;
      if (link.status === "dead") {
        setDeadMessage(link.message);
      } else if (link.secondsLeft !== null) {
        setDeadline(Date.now() + link.secondsLeft * 1000);
        setSecondsLeft(link.secondsLeft);
      }
      setChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [token, email]);

  useEffect(() => {
    if (deadline === null || success) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) setDeadMessage(EXPIRED_MESSAGE);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline, success]);

  const canSubmit =
    formData.password.length >= MIN_PASSWORD_LENGTH &&
    formData.password === formData.password_confirmation;

  const validateForm = () => {
    const newErrors = {
      password: "",
      password_confirmation: "",
    };
    let isValid = true;

    if (!formData.password) {
      newErrors.password = "Password is required";
      isValid = false;
    } else if (formData.password.length < MIN_PASSWORD_LENGTH) {
      newErrors.password = "Password must be at least 6 characters";
      isValid = false;
    }

    if (!formData.password_confirmation) {
      newErrors.password_confirmation = "Please confirm your password";
      isValid = false;
    } else if (formData.password !== formData.password_confirmation) {
      newErrors.password_confirmation = "Passwords do not match";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Check if token and email are available
    if (!token || !email) {
      setError("Invalid password reset link");
      return;
    }

    setIsLoading(true);
    setError("");
    setSuccess(false);
    setErrors({
      password: "",
      password_confirmation: "",
    });

    if (!validateForm()) {
      setIsLoading(false);
      return;
    }

    try {
      const result = await resetPassword({ token, email, ...formData });

      if (!result.ok) {
        if (result.linkDead) {
          setDeadMessage(result.message);
          return;
        }
        throw new Error(result.message);
      }

      setSuccess(true);

      // Clear form
      setFormData({
        password: "",
        password_confirmation: "",
      });

      // Redirect to login after success
      setTimeout(() => {
        router.push("/auth/login?message=password_reset_success");
      }, 2000);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Failed to reset password. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [id]: value,
    }));

    if (errors[id as keyof typeof errors]) {
      setErrors((prev) => ({
        ...prev,
        [id]: "",
      }));
    }

    if (error) {
      setError("");
    }
  };

  const expired = deadMessage.includes("has expired");

  if (!token || !email || deadMessage) {
    return (
      <div className="relative min-h-[98vh] flex items-center justify-center px-4 py-6 login-bg rounded-2xl">
        <div className="absolute inset-0 bg-black/30 rounded-2xl" />
        <Card className="relative z-10 w-full max-w-md rounded-2xl shadow-sm bg-white/95 backdrop-blur-md border-none">
          <CardHeader className="space-y-1">
            <div className="flex items-center justify-between">
              <Link href="/">
                <Image
                  src="/images/logos/logo-light.png"
                  alt="MeFie Logo"
                  width={110}
                  height={50}
                  className="object-cover"
                />
              </Link>
            </div>
            <div className="space-y-1 mt-0">
              <h2 className="text-4xl font-semibold text-gray-900">
                {expired ? "Link expired" : "Link not valid"}
              </h2>
              <p className="text-gray-500 text-sm">
                {expired
                  ? "Reset links work for 60 minutes"
                  : "This link is incomplete, has been used or was replaced by a newer one"}
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <p role="alert" className="text-sm text-gray-600">
                {email ? (
                  <>
                    We can send a new link to <strong className="break-all">{email}</strong>.
                  </>
                ) : (
                  "Ask for a new link and use the newest email we send you."
                )}
              </p>

              <div className="flex flex-col gap-3">
                <Link href={email ? `/auth/forgot-password?email=${encodeURIComponent(email)}` : "/auth/forgot-password"}>
                  <Button className="w-full text-sm bg-[#93C01F] text-white cursor-pointer hover:bg-[#7da519]">
                    Send me a new link
                  </Button>
                </Link>

                <Link href="/auth/login">
                  <Button variant="outline" className="w-full text-sm">
                    Back to Login
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative min-h-[98vh] flex items-center justify-center px-4 py-6 login-bg rounded-2xl">
      <div className="absolute inset-0 bg-black/30 rounded-2xl" />
      <Card className="relative z-10 w-full max-w-md rounded-2xl shadow-sm bg-white/95 backdrop-blur-md border-none">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-between">
            <Link href="/">
              <Image
                src="/images/logos/logo-light.png"
                alt="MeFie Logo"
                width={110}
                height={50}
                className="object-cover"
              />
            </Link>
          </div>
          <div className="space-y-1 mt-0">
            <h2 className="text-4xl font-semibold text-gray-900">
              Reset your password
            </h2>
            <p className="text-gray-500 text-sm">
              We advise creating a completely different password from your
              previous one.
            </p>
          </div>
        </CardHeader>
        <CardContent>
          {!checked ? (
            <p role="status" className="py-8 text-center text-sm text-gray-500">
              Checking your link…
            </p>
          ) : success ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                <div className="flex items-start gap-3">
                  <div className="shrink-0">
                    <svg
                      className="w-5 h-5 text-green-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-green-800">
                      Password Reset Successfully!
                    </h3>
                    <p className="text-sm text-green-700 mt-1">
                      Your password has been updated. Redirecting to login...
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm">
                    Email
                  </Label>
                  {/* Read only, and named "username" so password managers save against it. */}
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    readOnly
                    className="w-full bg-gray-100 text-gray-500"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm">
                    New Password <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="At least 6 characters"
                      autoComplete="new-password"
                      className="w-full"
                      value={formData.password}
                      onChange={handleInputChange}
                      required
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 hover:text-gray-700"
                      aria-label={showPassword ? "Hide new password" : "Show new password"}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-red-500 text-sm">{errors.password}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password_confirmation" className="text-sm">
                    Confirm New Password <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="password_confirmation"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm your new password"
                      autoComplete="new-password"
                      className="w-full"
                      value={formData.password_confirmation}
                      onChange={handleInputChange}
                      required
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 hover:text-gray-700"
                      aria-label={showConfirmPassword ? "Hide confirmation" : "Show confirmation"}
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                  {formData.password_confirmation.length >= formData.password.length &&
                    formData.password_confirmation !== formData.password &&
                    !errors.password_confirmation && (
                      <p className="text-red-500 text-sm">Passwords do not match</p>
                    )}
                  {errors.password_confirmation && (
                    <p className="text-red-500 text-sm">
                      {errors.password_confirmation}
                    </p>
                  )}
                </div>

                {error && (
                  <div className="p-3 rounded-md bg-red-50 border border-red-200">
                    <p className="text-red-600 text-sm">{error}</p>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={isLoading || !canSubmit}
                  className="w-full text-sm bg-[#93C01F] text-white cursor-pointer hover:bg-[#7da519] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? "Resetting Password..." : "Reset password"}
                </Button>

                {deadline !== null && secondsLeft !== null && (
                  secondsLeft <= COUNTDOWN_FROM_SECONDS ? (
                    <p role="timer" className="text-center text-sm font-medium text-amber-700">
                      This link expires in {Math.floor(secondsLeft / 60)}:
                      {String(secondsLeft % 60).padStart(2, "0")}
                    </p>
                  ) : (
                    <p className="text-center text-xs text-gray-500">
                      This link works until{" "}
                      {new Date(deadline).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  )
                )}

                <div className="flex items-center justify-center">
                  <Link
                    href="/auth/login"
                    className="text-sm text-gray-600 hover:text-[#93C01F] transition-colors flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Login
                  </Link>
                </div>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
