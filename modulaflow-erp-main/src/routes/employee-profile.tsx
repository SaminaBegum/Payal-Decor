import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  IdCard,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Save,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { EmployeeShell } from "@/components/erp/EmployeeShell";
import {
  getAuthToken,
  getCurrentUser,
  updateCurrentUser,
} from "@/lib/auth";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

type ProfileData = {
  employeeId: string;
  userId?: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  designation: string;
  department: string;
  joiningDate: string | null;
  status: string;
  profilePhoto: string | null;
};

type PersonalForm = {
  fullName: string;
  phone: string;
  address: string;
};

function formatDate(value?: string | null) {
  if (!value) return "--";

  const raw = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(
        Number(raw.slice(0, 4)),
        Number(raw.slice(5, 7)) - 1,
        Number(raw.slice(8, 10)),
      )
    : new Date(raw);

  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getInitials(name?: string | null) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "EM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image file."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

export default function EmployeeProfilePage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState<PersonalForm>({
    fullName: "",
    phone: "",
    address: "",
  });

  const syncAuthSession = useCallback((updated: ProfileData) => {
    const current = getCurrentUser();
    if (!current) return;

    updateCurrentUser({
      name: updated.fullName || current.name,
      employeeProfile: {
        employeeId: updated.employeeId,
        fullName: updated.fullName,
        email: updated.email,
        phone: updated.phone || null,
        address: updated.address || null,
        designation: updated.designation,
        department: updated.department,
        joiningDate: updated.joiningDate,
        profilePhoto: updated.profilePhoto,
        status: updated.status,
      },
    });
  }, []);

  const apiRequest = useCallback(
    async (endpoint: string, options: RequestInit = {}) => {
      const token = getAuthToken();

      if (!token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...options.headers,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Something went wrong.");
      }

      return data;
    },
    [],
  );

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await apiRequest("/employee-profile");
      const loaded: ProfileData = data.profile;
      setProfile(loaded);
      setForm({
        fullName: loaded.fullName || "",
        phone: loaded.phone || "",
        address: loaded.address || "",
      });
      syncAuthSession(loaded);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your profile information.",
      );
    } finally {
      setLoading(false);
    }
  }, [apiRequest, syncAuthSession]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const startEditing = () => {
    if (!profile) return;
    setForm({
      fullName: profile.fullName || "",
      phone: profile.phone || "",
      address: profile.address || "",
    });
    setError("");
    setSuccess("");
    setEditing(true);
  };

  const cancelEditing = () => {
    if (profile) {
      setForm({
        fullName: profile.fullName || "",
        phone: profile.phone || "",
        address: profile.address || "",
      });
    }
    setEditing(false);
  };

  const handleSavePersonalInfo = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setSavingInfo(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest("/employee-profile", {
        method: "PUT",
        body: JSON.stringify({
          fullName: form.fullName,
          phone: form.phone,
          address: form.address,
        }),
      });

      const updated: ProfileData = data.profile;
      setProfile(updated);
      setEditing(false);
      syncAuthSession(updated);
      const msg = data.message || "Personal details updated successfully.";
      setSuccess(msg);
      toast.success(msg);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to update your personal details.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSavingInfo(false);
    }
  };

  const handlePhotoSelect = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      const msg = "Please choose a PNG, JPG, WEBP, or GIF image.";
      setError(msg);
      toast.error(msg);
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      const msg = "Profile photo must be 2 MB or smaller.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setSavingPhoto(true);
    setError("");
    setSuccess("");

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const data = await apiRequest("/employee-profile/photo", {
        method: "PATCH",
        body: JSON.stringify({ profilePhoto: dataUrl }),
      });

      const updated: ProfileData = data.profile;
      setProfile(updated);
      syncAuthSession(updated);
      const msg = data.message || "Profile photo updated successfully.";
      setSuccess(msg);
      toast.success(msg);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to update profile photo.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setSavingPhoto(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest("/employee-profile/photo", {
        method: "PATCH",
        body: JSON.stringify({ profilePhoto: null }),
      });

      const updated: ProfileData = data.profile;
      setProfile(updated);
      syncAuthSession(updated);
      const msg = data.message || "Profile photo removed successfully.";
      setSuccess(msg);
      toast.success(msg);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to remove profile photo.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSavingPhoto(false);
    }
  };

  const isActive =
    String(profile?.status || "").trim().toLowerCase() === "active";

  return (
    <EmployeeShell title="My Profile">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              Employee Workspace / My Profile
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">
              My Profile
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              View your employment profile and update your photo or permitted personal details.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadProfile()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-600">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-600">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            {success}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card py-16 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
            Loading profile...
          </div>
        ) : !profile ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <UserRound className="mx-auto mb-3 size-10 text-muted-foreground" />
            <p className="font-medium">Profile unavailable</p>
            <p className="mt-1 text-sm text-muted-foreground">
              No employee record is linked to this login account.
            </p>
          </div>
        ) : (
          <>
            {/* Profile Overview & Photo Upload */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-col items-start gap-5 sm:flex-row sm:items-center">
                  <div
                    className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary/20 bg-primary/10 text-xl font-bold text-primary"
                    style={{
                      width: "96px",
                      height: "96px",
                      minWidth: "96px",
                      minHeight: "96px",
                      maxWidth: "96px",
                      maxHeight: "96px",
                    }}
                  >
                    {profile.profilePhoto ? (
                      <img
                        src={profile.profilePhoto}
                        alt={profile.fullName}
                        className="h-full w-full object-cover"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    ) : (
                      <span>{getInitials(profile.fullName)}</span>
                    )}
                    {savingPhoto && (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                        <Loader2 className="size-5 animate-spin text-primary" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-xl font-bold tracking-tight">
                        {profile.fullName}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          isActive
                            ? "bg-emerald-500/10 text-emerald-600"
                            : "bg-red-500/10 text-red-600"
                        }`}
                      >
                        <BadgeCheck className="size-3.5" />
                        {profile.status}
                      </span>
                    </div>

                    <p className="mt-1 text-sm font-medium text-muted-foreground">
                      {profile.designation || "Designation not assigned"}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <IdCard className="size-3.5 text-primary" />
                        Employee ID:{" "}
                        <span className="font-mono font-medium text-foreground">
                          {profile.employeeId}
                        </span>
                      </span>
                      {profile.department && (
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="size-3.5 text-primary" />
                          {profile.department}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Profile Photo Actions */}
                <div className="flex flex-col gap-2 sm:items-end">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => void handlePhotoSelect(e)}
                    className="hidden"
                    aria-label="Upload profile photo"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                    >
                      <Camera className="size-4" />
                      {profile.profilePhoto ? "Update Photo" : "Upload Photo"}
                    </button>

                    {profile.profilePhoto && (
                      <button
                        type="button"
                        disabled={savingPhoto}
                        onClick={() => void handleRemovePhoto()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted disabled:opacity-50"
                      >
                        <Trash2 className="size-4" />
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    PNG, JPG, WEBP or GIF up to 2 MB
                  </p>
                </div>
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Personal Information + Edit Profile */}
              <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                      <UserRound className="size-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold">Personal Information</h3>
                      <p className="text-xs text-muted-foreground">
                        Update your permitted personal contact details.
                      </p>
                    </div>
                  </div>

                  {!editing && (
                    <button
                      type="button"
                      onClick={startEditing}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      <Pencil className="size-3.5" />
                      Edit Profile
                    </button>
                  )}
                </div>

                {editing ? (
                  <form
                    onSubmit={(e) => void handleSavePersonalInfo(e)}
                    className="space-y-4"
                  >
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        Full Name <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={150}
                        value={form.fullName}
                        onChange={(e) =>
                          setForm({ ...form, fullName: e.target.value })
                        }
                        className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={profile.email}
                        disabled
                        className="w-full cursor-not-allowed rounded-lg border border-border bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground"
                      />
                      <p className="mt-1 text-xs text-muted-foreground">
                        Managed by Admin for account login.
                      </p>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        maxLength={30}
                        value={form.phone}
                        onChange={(e) =>
                          setForm({ ...form, phone: e.target.value })
                        }
                        placeholder="e.g. +91 9876543210"
                        className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        Address
                      </label>
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={form.address}
                        onChange={(e) =>
                          setForm({ ...form, address: e.target.value })
                        }
                        placeholder="Enter your residential address..."
                        className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={savingInfo}
                        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                      >
                        {savingInfo ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Save className="size-4" />
                        )}
                        Save Changes
                      </button>

                      <button
                        type="button"
                        disabled={savingInfo}
                        onClick={cancelEditing}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                      >
                        <X className="size-4" />
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4 text-sm">
                    <div className="rounded-xl bg-muted/40 p-3.5">
                      <p className="text-xs text-muted-foreground">Full Name</p>
                      <p className="mt-1 font-medium">{profile.fullName}</p>
                    </div>

                    <div className="rounded-xl bg-muted/40 p-3.5">
                      <p className="text-xs text-muted-foreground">
                        Email Address
                      </p>
                      <p className="mt-1 flex items-center gap-2 break-all font-medium">
                        <Mail className="size-4 shrink-0 text-muted-foreground" />
                        {profile.email || "--"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-muted/40 p-3.5">
                      <p className="text-xs text-muted-foreground">
                        Phone Number
                      </p>
                      <p className="mt-1 flex items-center gap-2 font-medium">
                        <Phone className="size-4 shrink-0 text-muted-foreground" />
                        {profile.phone || "Not provided"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-muted/40 p-3.5">
                      <p className="text-xs text-muted-foreground">Address</p>
                      <p className="mt-1 flex items-start gap-2 font-medium">
                        <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        <span>{profile.address || "Not provided"}</span>
                      </p>
                    </div>
                  </div>
                )}
              </section>

              {/* Employment Details */}
              <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center gap-3">
                  <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                    <Briefcase className="size-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Employment Details</h3>
                    <p className="text-xs text-muted-foreground">
                      Official employment records managed by HR / Admin.
                    </p>
                  </div>
                </div>

                <div className="space-y-4 text-sm">
                  <div className="rounded-xl bg-muted/40 p-3.5">
                    <p className="text-xs text-muted-foreground">Department</p>
                    <p className="mt-1 flex items-center gap-2 font-medium">
                      <Building2 className="size-4 shrink-0 text-muted-foreground" />
                      {profile.department || "Not assigned"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-muted/40 p-3.5">
                    <p className="text-xs text-muted-foreground">Designation</p>
                    <p className="mt-1 flex items-center gap-2 font-medium">
                      <Briefcase className="size-4 shrink-0 text-muted-foreground" />
                      {profile.designation || "Not assigned"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-muted/40 p-3.5">
                    <p className="text-xs text-muted-foreground">
                      Joining Date
                    </p>
                    <p className="mt-1 flex items-center gap-2 font-medium">
                      <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                      {formatDate(profile.joiningDate)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-muted/40 p-3.5">
                    <p className="text-xs text-muted-foreground">
                      Employment Status
                    </p>
                    <div className="mt-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                          isActive
                            ? "bg-emerald-500/10 text-emerald-600"
                            : "bg-red-500/10 text-red-600"
                        }`}
                      >
                        <BadgeCheck className="size-3.5" />
                        {profile.status}
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </EmployeeShell>
  );
}
