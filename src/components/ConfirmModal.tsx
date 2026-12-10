import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  isDanger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmLabel = 'Confirm',
  isDanger = true,
  onCancel,
  onConfirm,
}) => {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
    >
      <div
        className="modal-card"
        style={{ maxWidth: '440px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2
            id="confirm-modal-title"
            className="modal-title"
            style={{ fontSize: '1.22rem', display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <AlertTriangle size={20} color="#9a1b1b" />
            {title}
          </h2>
          <button type="button" className="btn" onClick={onCancel} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: 'var(--ink)' }}>
          {message}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${isDanger ? 'btn-danger-soft' : 'btn-primary'}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
