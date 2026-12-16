import { useRef, useState, type ChangeEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUniverse } from "../../context/UniverseContext";
import type { CreatorRole } from "../../types/universe";
import { Avatar, Modal } from "../common/UI";

const roles: CreatorRole[] = [
  "Lead Narrative Designer",
  "Game Developer",
  "Indie Author",
  "Worldbuilder",
];
const colors = ["#6366F1", "#10B981", "#F43F5E", "#F59E0B", "#38BDF8", "#A78BFA"];

export default function ProfileModal({ onClose }: { onClose: () => void }) {
  const { userProfile, updateUserAccountProfile } = useAuth();
  const { projects } = useUniverse();
  const [displayName, setDisplayName] = useState(userProfile?.displayName ?? "");
  const [role, setRole] = useState<CreatorRole>(userProfile?.role ?? "Worldbuilder");
  const [avatarColor, setAvatarColor] = useState(userProfile?.avatarColor ?? "#6366F1");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(
    userProfile?.photoDataUrl ?? null,
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file to upload.");
      return;
    }

    const imageUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      const scale = Math.min(1, 160 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Your browser could not process this image.");
      context.fillStyle = "#0F1117";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      setPhotoDataUrl(canvas.toDataURL("image/jpeg", 0.8));
      setError("");
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Unable to process this image.",
      );
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  };

  const save = async () => {
    if (!displayName.trim()) {
      setError("Display name cannot be empty.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await updateUserAccountProfile({ displayName, role, avatarColor, photoDataUrl });
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Edit profile" onClose={onClose}>
      <p className="modal-intro">Your profile appears across your creative workspace.</p>
      <div className="profile-picture-control">
        <input
          ref={fileInputRef}
          className="visually-hidden"
          type="file"
          accept="image/*"
          onChange={loadPhoto}
        />
        <button
          className="profile-picture-preview"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Upload a profile photo"
          title="Click to upload a photo"
        >
          <Avatar
            displayName={displayName}
            photoDataUrl={photoDataUrl}
            color={avatarColor}
            className="profile-avatar-preview"
          />
          <span>Change photo</span>
        </button>
        <div className="profile-picture-actions">
          <button className="secondary" type="button" onClick={() => fileInputRef.current?.click()}>
            Upload Photo
          </button>
          {photoDataUrl && (
            <button className="text-button" type="button" onClick={() => setPhotoDataUrl(null)}>
              Remove Photo
            </button>
          )}
          <small>JPEG image · resized to fit 160 × 160 px</small>
        </div>
      </div>
      <label className="field-label">
        Display Name
        <input
          autoFocus
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </label>
      <label className="field-label">
        Creator Role
        <select value={role} onChange={(event) => setRole(event.target.value as CreatorRole)}>
          {roles.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <div className="field-label">
        Avatar Accent Color
        <div className="avatar-colors">
          {colors.map((color) => (
            <button
              type="button"
              key={color}
              aria-label={`Select ${color} avatar color`}
              aria-pressed={avatarColor === color}
              className={avatarColor === color ? "selected" : ""}
              style={{ backgroundColor: color }}
              onClick={() => setAvatarColor(color)}
            />
          ))}
        </div>
      </div>
      <div className="profile-project-count">
        <span>Universes owned</span>
        <strong>{projects.length}</strong>
      </div>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="primary" onClick={save} disabled={saving}>
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </div>
    </Modal>
  );
}
