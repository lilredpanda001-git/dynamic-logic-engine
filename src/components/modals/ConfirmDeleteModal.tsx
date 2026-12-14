import { Modal } from "../common/UI";

export default function ConfirmDeleteModal({
  title,
  name,
  impact,
  onCancel,
  onConfirm,
}: {
  title: string;
  name: string;
  impact: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="modal-intro">
        Delete <strong>{name}</strong>? This change cannot be undone.
      </p>
      {impact && <p className="delete-impact">{impact}</p>}
      <div className="modal-actions">
        <button className="secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="danger-button" onClick={onConfirm}>
          Delete
        </button>
      </div>
    </Modal>
  );
}
