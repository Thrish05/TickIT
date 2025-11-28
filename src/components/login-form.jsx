"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabaseClient";
import { storeUser } from "@/lib/auth";

export function LoginForm({ className, ...props }) {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setStatusMessage("");
    setAuthError("");

    if (!supabase) {
      setAuthError("Supabase client not configured.");
      setIsSubmitting(false);
      return;
    }

    const normalizedEmail = formData.email.trim().toLowerCase();

    try {
      console.log("Submitting login for:", normalizedEmail);
      const { data: userRow, error: fetchError } = await supabase
        .from("users")
        .select(
          `
          *,
          groups:group_id (group_id, group_label)
        `
        )
        .eq("email", normalizedEmail)
        .maybeSingle();
      console.log("Supabase response:", { userRow, fetchError });

      if (fetchError) {
        setAuthError("Unable to verify credentials right now.");
        setIsSubmitting(false);
        return;
      }
      if (!userRow || userRow.password_hash !== formData.password) {
        setAuthError("Invalid email or password.");
        setIsSubmitting(false);
        return;
      }

      // Remove password_hash before storing
      const { password_hash, ...userDataWithoutPassword } = userRow;

      // Extract group_label from the joined groups data and add it to user data
      if (userDataWithoutPassword.groups) {
        // Handle both single object and array responses from Supabase
        const groupData = Array.isArray(userDataWithoutPassword.groups)
          ? userDataWithoutPassword.groups[0]
          : userDataWithoutPassword.groups;

        if (groupData && groupData.group_label) {
          userDataWithoutPassword.group_label = groupData.group_label;
        }
        // Remove the nested groups object as we've extracted what we need
        delete userDataWithoutPassword.groups;
      }

      // Store full user data in localStorage (except password)
      storeUser(userDataWithoutPassword);

      // Determine destination based on role and team assignment
      let destination = "/employee"; // default

      const userRole = (userRow.role || "").toLowerCase();

      if (userRole === "super admin" || userRole === "super_admin") {
        destination = "/super_admin";
      } else if (userRole === "admin") {
        // Admins go to dashboard (not admin)
        destination = "/dashboard";
      } else if (userRole === "support employee" && userRow.team_id) {
        // Support employees with team_id go to support dashboard
        destination = "/support";
      } else {
        // Users without team_id go to employee dashboard
        destination = "/employee";
      }

      setStatusMessage("Authentication succeeded. Redirecting…");
      await new Promise((resolve) => setTimeout(resolve, 400));
      router.push(destination);
    } catch (err) {
      console.error(err);
      setAuthError("Unable to authenticate right now. Please try again later.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>Welcome back</CardTitle>
          <CardDescription>Sign in to your account to continue</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@company.com"
                  required
                  value={formData.email}
                  onChange={handleChange}
                />
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <a
                    href="#"
                    className="ml-auto inline-block text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    Forgot your password?
                  </a>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={formData.password}
                    onChange={handleChange}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    suppressHydrationWarning
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </Field>
              {authError && (
                <Field>
                  <FieldError>{authError}</FieldError>
                </Field>
              )}
              {statusMessage && (
                <Field>
                  <div className="rounded-lg border border-dashed border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
                    {statusMessage}
                  </div>
                </Field>
              )}
              <Field>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? "Securing session…" : "Login"}
                </Button>
              </Field>
              <Field>
                <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    name="rememberMe"
                    checked={formData.rememberMe}
                    onChange={handleChange}
                    className="h-4 w-4 rounded border-input bg-background text-primary focus:ring-ring"
                  />
                  Remember this device
                </label>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
