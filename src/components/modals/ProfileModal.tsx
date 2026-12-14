import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUniverse } from "../../context/UniverseContext";
import type { CreatorRole } from "../../types/universe";
import { Modal } from "../common/UI";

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
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!displayName.trim()) {
      setError("Display name cannot be empty.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await updateUserAccountProfile({ displayName, role, avatarColor });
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
