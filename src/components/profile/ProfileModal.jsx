"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { User, Mail, Phone, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser, storeUser } from "@/lib/auth";

export function ProfileModal({ isOpen, onClose, user }) {
  const [formData, setFormData] = useState({
    email: "",
    phone_number: "",
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Initialize form data when user or modal opens
  useEffect(() => {
    if (user && isOpen) {
      setFormData({
        email: user.email || "",
        phone_number: user.phone_number || "",
      });
      setError("");
      setSuccess(false);
      setHasChanges(false);
    }
  }, [user, isOpen]);

  // Check if form has changes (only phone, email is read-only)
  useEffect(() => {
    if (user) {
      const phoneChanged = formData.phone_number !== (user.phone_number || "");
      setHasChanges(phoneChanged);
    }
  }, [formData, user]);

  const fetchUserData = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data, error: fetchError } = await supabase
        .from("users")
        .select("user_id, email, phone_number, full_name, role, team_id")
        .eq("user_id", user.user_id)
        .single();

      if (fetchError) {
        console.error("Error fetching user data:", fetchError);
        setError("Failed to load user details. Please try again.");
        return;
      }

      if (data) {
        setFormData({
          email: data.email || "",
          phone_number: data.phone_number || "",
        });
        // Update stored user data
        const currentUser = getUser();
        if (currentUser) {
          storeUser({ ...currentUser, ...data });
        }
      }
    } catch (err) {
      console.error("Error in fetchUserData:", err);
      setError("Failed to load user details. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [user?.user_id]);

  // Fetch latest user data from database
  useEffect(() => {
    if (isOpen && user?.user_id) {
      fetchUserData();
    }
  }, [isOpen, user?.user_id, fetchUserData]);

  const handleInputChange = (field, value) => {
    // Email is read-only, don't allow changes
    if (field === "email") {
      return;
    }
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    setError("");
    setSuccess(false);
  };

  const validateForm = () => {
    // Phone validation (optional, but if provided should be valid)
    // Email is read-only, so no validation needed
    if (formData.phone_number && formData.phone_number.trim()) {
      const phoneRegex = /^[0-9]{10}$/;
      const cleanedPhone = formData.phone_number.trim().replace(/\D/g, "");
      if (cleanedPhone.length !== 10) {
        setError("Phone number must be 10 digits.");
        return false;
      }
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess(false);

    try {
      // Clean phone number (remove non-digits)
      // Email is read-only, so don't include it in update
      const cleanedPhone = formData.phone_number
        ? formData.phone_number.trim().replace(/\D/g, "")
        : null;

      const updateData = {
        phone_number: cleanedPhone || null,
      };

      // Call API to update user profile
      const response = await fetch("/api/users/update-profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: user.user_id,
          ...updateData,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to update profile.");
      }

      // Update local storage with new user data (email unchanged, it's read-only)
      const currentUser = getUser();
      if (currentUser) {
        storeUser({
          ...currentUser,
          phone_number: updateData.phone_number,
        });
      }

      setSuccess(true);
      setHasChanges(false);

      // Close modal after a short delay
      setTimeout(() => {
        onClose();
        setSuccess(false);
      }, 1500);
    } catch (err) {
      console.error("Error updating profile:", err);
      setError(err.message || "Failed to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (saving) return; // Prevent closing while saving
    
    // Reset form to original values
    if (user) {
      setFormData({
        email: user.email || "",
        phone_number: user.phone_number || "",
      });
    }
    setError("");
    setSuccess(false);
    setHasChanges(false);
    onClose();
  };

  if (!user) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">Profile Settings</DialogTitle>
          <DialogDescription>
            View and update your profile information. Only phone number can be updated.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            <span className="ml-2 text-muted-foreground">Loading profile...</span>
          </div>
        ) : (
          <div className="space-y-6">
            {/* User Info Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarImage src="" alt={user.full_name || "User"} />
                    <AvatarFallback className="text-lg">
                      {(user.full_name || user.email || "U").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-xl">{user.full_name || "User"}</CardTitle>
                    <CardDescription>
                      {user.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "User"}
                      {user.team_id && ` • Team ${user.team_id}`}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            {/* Success Message */}
            {success && (
              <div className="flex items-center gap-2 p-3 rounded-md bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="text-sm">Profile updated successfully!</span>
              </div>
            )}

            {/* Form Fields */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Email Address
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  readOnly
                  disabled
                  placeholder="your.email@example.com"
                  className="w-full bg-muted cursor-not-allowed opacity-60"
                />
                <p className="text-xs text-muted-foreground">
                  Email cannot be changed. Contact your administrator to update your email address.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone_number" className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  Phone Number
                </Label>
                <Input
                  id="phone_number"
                  type="tel"
                  value={formData.phone_number}
                  onChange={(e) => handleInputChange("phone_number", e.target.value)}
                  placeholder="9876543210"
                  disabled={saving}
                  maxLength={10}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  10-digit phone number without country code (used for SMS notifications).
                </p>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={saving}
          >
            {hasChanges ? "Cancel" : "Close"}
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving || !hasChanges || loading}
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

