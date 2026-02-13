import React, { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { useUser } from "../context/UserContext";
import "../styles/dashboard.css";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import api from "../utils/api";

const MAX_AVATAR_BYTES = 1024 * 1024; // 1MB

export default function Profile() {
  const { user, isAuthenticated, loading, logout, refreshUser } = useUser() || {};
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const [avatarPreview, setAvatarPreview] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [avatarMessage, setAvatarMessage] = useState("");
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [avatarFilename, setAvatarFilename] = useState("");
  const avatarMessageTimerRef = useRef(null);
  const [editingField, setEditingField] = useState("");
  const [fieldDraft, setFieldDraft] = useState({
    username: "",
    phone: "",
    bio: "",
    status: "",
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [profileStatus, setProfileStatus] = useState({
    saving: false,
    field: "",
    error: "",
    message: "",
  });

  // USER INFO
  const displayName = user?.name || user?.email || "User";
  const email = user?.email || "";
  const phone = user?.phone || "";
  const bio = user?.bio || "";
  const username = user?.username || "";
  const statusValue = (user?.status || "active").toLowerCase();
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const normalizedRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const roleLabel = roles.length ? roles.join(", ") : "Staff";
  const isOwner = normalizedRoles.includes("owner");
  const isAdmin = normalizedRoles.includes("admin");
  const isElevated = isOwner || isAdmin;
  const emptyLabel = "Not set";
  const usernameLabel = username || emptyLabel;
  const phoneLabel = phone || emptyLabel;
  const bioLabel = bio || emptyLabel;
  const statusLabel = statusValue === "suspended" ? "Suspended" : "Active";
  const isUsernameEmpty = !username;
  const isPhoneEmpty = !phone;
  const isBioEmpty = !bio;
  const usernameValue = username || "";
  const phoneValue = phone || "";
  const bioValue = bio || "";

  const avatarInitial = useMemo(
    () => (displayName || "U").charAt(0).toUpperCase(),
    [displayName]
  );

  useEffect(() => {
    setAvatarPreview(user?.avatarUrl || "");
    setAvatarFilename("");
  }, [user?.avatarUrl]);

  useEffect(() => {
    if (editingField) return;
    setFieldDraft({
      username: usernameValue,
      phone: phoneValue,
      bio: bioValue,
      status: statusValue,
    });
  }, [editingField, usernameValue, phoneValue, bioValue, statusValue]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg text-text">
        <p>Loading profile…</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }



  // ------------------------------
  // ✅ DASHBOARD SIDEBAR LINKS (Profile + Logout removed)
  // ------------------------------
  // SIDEBAR ACTION HANDLERS
  const handleNavigate = (href) => {
    if (!href) return;
    navigate(href);
  };

  const handleLogout = async () => {
    try {
      await logout?.();
    } catch (err) {
      console.error("Logout error", err);
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const SidebarComponent = () => (
      <Sidebar
        name={displayName}
        email={email}
        roleLabel={roleLabel}
        links={buildDashboardSidebarLinks(path, normalizedRoles)}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />
  );

  const handleAvatarFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarError("");
    setAvatarMessage("");
    setAvatarFilename(file.name || "");

    if (!file.type.startsWith("image/")) {
      setAvatarError("Please select an image file.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("Image must be 1MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAvatarPreview(reader.result?.toString() || "");
    };
    reader.onerror = () => {
      setAvatarError("Unable to read that image.");
    };
    reader.readAsDataURL(file);
  };

  const saveAvatar = async (nextAvatar) => {
    setAvatarSaving(true);
    setAvatarError("");
    setAvatarMessage("");
    try {
      await api.put("/api/users/auth/me", {
        avatarUrl: nextAvatar || "",
      });
      await refreshUser?.();
      setAvatarMessage("Avatar updated.");
      if (avatarMessageTimerRef.current) {
        clearTimeout(avatarMessageTimerRef.current);
      }
      avatarMessageTimerRef.current = setTimeout(() => {
        setAvatarMessage("");
        avatarMessageTimerRef.current = null;
      }, 2200);
    } catch (err) {
      setAvatarError(err?.message || "Unable to update avatar.");
    } finally {
      setAvatarSaving(false);
    }
  };

  const handleAvatarSave = () => {
    if (!avatarPreview) {
      setAvatarError("Select an image before saving.");
      return;
    }
    saveAvatar(avatarPreview);
  };

  const handleAvatarRemove = () => {
    setAvatarPreview("");
    setAvatarFilename("");
    saveAvatar("");
  };

  const resetFieldDrafts = () => {
    setFieldDraft({
      username: usernameValue,
      phone: phoneValue,
      bio: bioValue,
      status: statusValue,
    });
    setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
  };

  const startEdit = (field) => {
    setProfileStatus({ saving: false, field: "", error: "", message: "" });
    setEditingField(field);
    if (field === "password") {
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      return;
    }
    setFieldDraft((prev) => ({
      ...prev,
      [field]:
        field === "username"
          ? usernameValue
          : field === "phone"
            ? phoneValue
            : field === "status"
              ? statusValue
              : bioValue,
    }));
  };

  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    setFieldDraft((prev) => ({ ...prev, [name]: value }));
  };

  const cancelEdit = () => {
    setEditingField("");
    setProfileStatus({ saving: false, field: "", error: "", message: "" });
    resetFieldDrafts();
  };

  const handleFieldSave = async (field) => {
    if (profileStatus.saving) return;
    const currentValue =
      field === "username"
        ? usernameValue
        : field === "phone"
          ? phoneValue
          : field === "status"
            ? statusValue
            : bioValue;
    const nextValue = fieldDraft[field].trim();
    if (nextValue === currentValue) {
      setEditingField("");
      return;
    }
    setProfileStatus({ saving: true, field, error: "", message: "" });
    try {
      await api.put("/api/users/auth/me", {
        [field]: nextValue,
      });
      await refreshUser?.();
      setProfileStatus({ saving: false, field: "", error: "", message: "" });
      setEditingField("");
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Update failed.";
      setProfileStatus({ saving: false, field, error: msg, message: "" });
    }
  };

  const handleFieldKeyDown = (event, field) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancelEdit();
      return;
    }
    if (event.key === "Enter" && event.currentTarget.tagName !== "TEXTAREA") {
      event.preventDefault();
      handleFieldSave(field);
    }
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordSave = async () => {
    if (profileStatus.saving) return;
    const { currentPassword, newPassword, confirmPassword } = passwordForm;
    if (!currentPassword || !newPassword || !confirmPassword) {
      setProfileStatus({
        saving: false,
        field: "password",
        error: "Enter your current and new password.",
        message: "",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setProfileStatus({
        saving: false,
        field: "password",
        error: "New passwords do not match.",
        message: "",
      });
      return;
    }
    setProfileStatus({ saving: true, field: "password", error: "", message: "" });
    try {
      await api.put("/api/users/auth/me", {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setProfileStatus({ saving: false, field: "", error: "", message: "" });
      setEditingField("");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Update failed.";
      setProfileStatus({ saving: false, field: "password", error: msg, message: "" });
    }
  };

  const isSavingField = (field) => profileStatus.saving && profileStatus.field === field;
  const isUsernameDirty = fieldDraft.username.trim() !== usernameValue;
  const isPhoneDirty = fieldDraft.phone.trim() !== phoneValue;
  const isBioDirty = fieldDraft.bio.trim() !== bioValue;
  const isStatusDirty = fieldDraft.status.trim() !== statusValue;
  const isPasswordDirty =
    passwordForm.currentPassword || passwordForm.newPassword || passwordForm.confirmPassword;

  return (
    <>
      <div className="page-shell profile-page">
        <div className="page-stack">
          <div className="dashboard-header">
            <div>
              <h1>Profile</h1>
            </div>
          </div>

          <section className="dashboard-section profile-overview">
            <div className="dashboard-section-header">
              <h2 className="dashboard-section-title">Account Overview</h2>
            </div>

            {(profileStatus.error || profileStatus.message) && (
              <div className="profile-edit-alerts">
                {profileStatus.error && <p className="form-error">{profileStatus.error}</p>}
                {profileStatus.message && <p className="auth-message">{profileStatus.message}</p>}
              </div>
            )}

            <ul className="dashboard-list profile-overview-list">
              <li className="dashboard-list-item profile-item--readonly">
                <div className="dashboard-list-item-main">
                  <span className="dashboard-list-item-title">Name</span>
                </div>
                <span className="dashboard-list-item-tag">{displayName}</span>
              </li>

              <li className="dashboard-list-item profile-item--editable">
                <div className="dashboard-list-item-main">
                  <span className="dashboard-list-item-title">Username</span>
                </div>
                <div className="profile-inline-container">
                  <button
                    type="button"
                    className={`dashboard-list-item-tag profile-inline-display${
                      isUsernameEmpty ? " profile-tag--muted" : ""
                    }`}
                    onClick={() => startEdit("username")}
                    title="Click to edit"
                  >
                    <span className="profile-inline-value">{usernameLabel}</span>
                    <span className="profile-inline-edit-indicator" aria-hidden="true" />
                  </button>
                  {editingField === "username" && (
                    <div className="profile-inline-popover">
                      <input
                        type="text"
                        name="username"
                        className="form-input profile-inline-input"
                        value={fieldDraft.username}
                        onChange={handleFieldChange}
                        onKeyDown={(event) => handleFieldKeyDown(event, "username")}
                        placeholder="Username"
                        autoFocus
                      />
                      <div className="profile-inline-popover-actions">
                        <button
                          type="button"
                          className="btn profile-inline-btn profile-inline-save"
                          onClick={() => handleFieldSave("username")}
                          disabled={profileStatus.saving || !isUsernameDirty}
                        >
                          {isSavingField("username") ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn profile-inline-btn profile-inline-cancel"
                          onClick={cancelEdit}
                          disabled={profileStatus.saving}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>

              {email && (
                <li className="dashboard-list-item profile-item--readonly">
                  <div className="dashboard-list-item-main">
                    <span className="dashboard-list-item-title">Email</span>
                  </div>
                  <span className="dashboard-list-item-tag">{email}</span>
                </li>
              )}

              <li className="dashboard-list-item profile-item--editable">
                <div className="dashboard-list-item-main">
                  <span className="dashboard-list-item-title">Phone</span>
                </div>
                <div className="profile-inline-container">
                  <button
                    type="button"
                    className={`dashboard-list-item-tag profile-inline-display${
                      isPhoneEmpty ? " profile-tag--muted" : ""
                    }`}
                    onClick={() => startEdit("phone")}
                    title="Click to edit"
                  >
                    <span className="profile-inline-value">{phoneLabel}</span>
                    <span className="profile-inline-edit-indicator" aria-hidden="true" />
                  </button>
                  {editingField === "phone" && (
                    <div className="profile-inline-popover">
                      <input
                        type="tel"
                        name="phone"
                        className="form-input profile-inline-input"
                        value={fieldDraft.phone}
                        onChange={handleFieldChange}
                        onKeyDown={(event) => handleFieldKeyDown(event, "phone")}
                        placeholder="Phone"
                        autoFocus
                      />
                      <div className="profile-inline-popover-actions">
                        <button
                          type="button"
                          className="btn profile-inline-btn profile-inline-save"
                          onClick={() => handleFieldSave("phone")}
                          disabled={profileStatus.saving || !isPhoneDirty}
                        >
                          {isSavingField("phone") ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn profile-inline-btn profile-inline-cancel"
                          onClick={cancelEdit}
                          disabled={profileStatus.saving}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>

              <li className="dashboard-list-item profile-item--readonly">
                <div className="dashboard-list-item-main">
                  <span className="dashboard-list-item-title">Roles</span>
                </div>
                <span className="dashboard-list-item-tag">{roleLabel}</span>
              </li>

              {isElevated && (
                <li className="dashboard-list-item profile-item--editable">
                  <div className="dashboard-list-item-main">
                    <span className="dashboard-list-item-title">Status</span>
                  </div>
                  <div className="profile-inline-container">
                    <button
                      type="button"
                      className="dashboard-list-item-tag profile-inline-display"
                      onClick={() => startEdit("status")}
                      title="Click to edit"
                    >
                      <span className="profile-inline-value">{statusLabel}</span>
                      <span className="profile-inline-edit-indicator" aria-hidden="true" />
                    </button>
                    {editingField === "status" && (
                      <div className="profile-inline-popover">
                        <select
                          name="status"
                          className="form-input profile-inline-input"
                          value={fieldDraft.status}
                          onChange={handleFieldChange}
                          onKeyDown={(event) => handleFieldKeyDown(event, "status")}
                        >
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                        </select>
                        <div className="profile-inline-popover-actions">
                          <button
                            type="button"
                            className="btn profile-inline-btn profile-inline-save"
                            onClick={() => handleFieldSave("status")}
                            disabled={profileStatus.saving || !isStatusDirty}
                          >
                            {isSavingField("status") ? "Saving..." : "Save"}
                          </button>
                          <button
                            type="button"
                            className="btn profile-inline-btn profile-inline-cancel"
                            onClick={cancelEdit}
                            disabled={profileStatus.saving}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              )}

              <li className="dashboard-list-item profile-item--editable">
                <div className="dashboard-list-item-main">
                  <span className="dashboard-list-item-title">Bio</span>
                </div>
                <div className="profile-inline-container">
                  <button
                    type="button"
                    className={`dashboard-list-item-tag profile-inline-display${
                      isBioEmpty ? " profile-tag--muted" : ""
                    }`}
                    onClick={() => startEdit("bio")}
                    title="Click to edit"
                  >
                    <span className="profile-inline-value profile-bio-text">{bioLabel}</span>
                    <span className="profile-inline-edit-indicator" aria-hidden="true" />
                  </button>
                  {editingField === "bio" && (
                    <div className="profile-inline-popover">
                      <textarea
                        name="bio"
                        className="form-input profile-inline-textarea"
                        rows={2}
                        maxLength={160}
                        value={fieldDraft.bio}
                        onChange={handleFieldChange}
                        onKeyDown={(event) => handleFieldKeyDown(event, "bio")}
                        placeholder="Short bio"
                        autoFocus
                      />
                      <div className="profile-inline-popover-actions">
                        <button
                          type="button"
                          className="btn profile-inline-btn profile-inline-save"
                          onClick={() => handleFieldSave("bio")}
                          disabled={profileStatus.saving || !isBioDirty}
                        >
                          {isSavingField("bio") ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn profile-inline-btn profile-inline-cancel"
                          onClick={cancelEdit}
                          disabled={profileStatus.saving}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>

              <li className="dashboard-list-item profile-item--editable">
                <div className="dashboard-list-item-main">
                  <span className="dashboard-list-item-title">Password</span>
                </div>
                <div className="profile-inline-container">
                  <button
                    type="button"
                    className="dashboard-list-item-tag profile-inline-display"
                    onClick={() => startEdit("password")}
                    title="Click to edit"
                  >
                    <span className="profile-inline-value">Change</span>
                    <span className="profile-inline-edit-indicator" aria-hidden="true" />
                  </button>
                  {editingField === "password" && (
                    <div className="profile-inline-popover">
                      <div className="profile-inline-popover-fields">
                        <input
                          type="password"
                          name="currentPassword"
                          className="form-input profile-inline-input"
                          value={passwordForm.currentPassword}
                          onChange={handlePasswordChange}
                          placeholder="Current password"
                          autoFocus
                        />
                        <input
                          type="password"
                          name="newPassword"
                          className="form-input profile-inline-input"
                          value={passwordForm.newPassword}
                          onChange={handlePasswordChange}
                          placeholder="New password"
                        />
                        <input
                          type="password"
                          name="confirmPassword"
                          className="form-input profile-inline-input"
                          value={passwordForm.confirmPassword}
                          onChange={handlePasswordChange}
                          placeholder="Confirm new password"
                        />
                      </div>
                      <div className="profile-inline-popover-actions">
                        <button
                          type="button"
                          className="btn profile-inline-btn profile-inline-save"
                          onClick={handlePasswordSave}
                          disabled={profileStatus.saving || !isPasswordDirty}
                        >
                          {isSavingField("password") ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn profile-inline-btn profile-inline-cancel"
                          onClick={cancelEdit}
                          disabled={profileStatus.saving}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>

              <li className="dashboard-list-item dashboard-list-item--avatar">
                <div className="dashboard-list-item-main" aria-hidden="true" />
                <div className="profile-avatar-inline">
                  <div className="profile-avatar-preview">
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="Profile avatar preview" />
                    ) : (
                      <span>{avatarInitial}</span>
                    )}
                  </div>
                  <div className="profile-avatar-controls">
                    <div className="profile-avatar-upload">
                      <label className="btn profile-avatar-upload-btn" htmlFor="avatarUpload">
                        Choose Photo
                      </label>
                      <span className="profile-avatar-filename">
                        {avatarFilename || "No file chosen"}
                      </span>
                    </div>
                    <input
                      id="avatarUpload"
                      type="file"
                      accept="image/*"
                      className="profile-avatar-input"
                      onChange={handleAvatarFile}
                    />
                    <div className="profile-avatar-actions">
                      <button
                        type="button"
                        className="btn auth-submit"
                        onClick={handleAvatarSave}
                        disabled={avatarSaving || !avatarPreview}
                      >
                        {avatarSaving ? "Saving..." : "Save"}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={handleAvatarRemove}
                        disabled={avatarSaving || !avatarPreview}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  {(avatarError || avatarMessage) && (
                    <div className="profile-avatar-messages">
                      {avatarError && <p className="form-error">{avatarError}</p>}
                      {avatarMessage && <p className="auth-message">{avatarMessage}</p>}
                    </div>
                  )}
                </div>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}




