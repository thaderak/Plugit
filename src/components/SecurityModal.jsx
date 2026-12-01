import { useState } from 'react';
import {
  CloseIcon,
  ShieldCheckIcon,
  LockIcon,
  KeyIcon,
  UserIcon,
  EyeIcon,
  EyeOffIcon,
  CheckIcon,
} from './Icons';
import { updateAdminCredentials } from '../utils/auth';

export default function SecurityModal({ isOpen, onClose, currentUsername, onCredentialsUpdated }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(currentUsername || 'admin');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!currentPassword) {
      setErrorMsg('Debe ingresar su contraseña actual.');
      return;
    }
    if (!newUsername.trim()) {
      setErrorMsg('El nombre de usuario no puede estar vacío.');
      return;
    }
    if (!newPassword) {
      setErrorMsg('Debe definir una nueva contraseña.');
      return;
    }
    if (newPassword.length < 4) {
      setErrorMsg('La nueva contraseña debe tener al menos 4 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('La confirmación de la nueva contraseña no coincide.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateAdminCredentials(currentPassword, newUsername.trim(), newPassword);
      if (res.success) {
        setSuccessMsg(res.message);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        if (onCredentialsUpdated) {
          onCredentialsUpdated(newUsername.trim());
        }
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setErrorMsg(res.message);
      }
    } catch {
      setErrorMsg('Error al actualizar las credenciales.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-container security-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="security-modal-title"
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <span className="modal-header-icon" aria-hidden="true">
              <ShieldCheckIcon size={20} />
            </span>
            <h2 id="security-modal-title" className="modal-title">
              Seguridad del Administrador
            </h2>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Cerrar ventana de seguridad"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <p className="modal-description">
            Modifique sus credenciales de acceso para proteger sus diseños y configuraciones de bordado.
          </p>

          {errorMsg && (
            <div className="security-alert alert-error" role="alert">
              <LockIcon size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="security-alert alert-success" role="alert">
              <CheckIcon size={16} />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="security-form-group">
            <label htmlFor="sec-username" className="security-label">
              <UserIcon size={15} /> Nombre de Usuario
            </label>
            <input
              id="sec-username"
              type="text"
              className="security-input"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="admin"
              required
            />
          </div>

          <div className="security-form-group">
            <label htmlFor="sec-current-pass" className="security-label">
              <KeyIcon size={15} /> Contraseña Actual
            </label>
            <div className="security-input-wrapper">
              <input
                id="sec-current-pass"
                type={showCurrentPass ? 'text' : 'password'}
                className="security-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Ingrese contraseña actual"
                required
              />
              <button
                type="button"
                className="security-toggle-eye"
                onClick={() => setShowCurrentPass(!showCurrentPass)}
                aria-label={showCurrentPass ? 'Ocultar contraseña' : 'Ver contraseña'}
              >
                {showCurrentPass ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
              </button>
            </div>
          </div>

          <div className="security-form-group">
            <label htmlFor="sec-new-pass" className="security-label">
              <LockIcon size={15} /> Nueva Contraseña
            </label>
            <div className="security-input-wrapper">
              <input
                id="sec-new-pass"
                type={showNewPass ? 'text' : 'password'}
                className="security-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 4 caracteres"
                required
              />
              <button
                type="button"
                className="security-toggle-eye"
                onClick={() => setShowNewPass(!showNewPass)}
                aria-label={showNewPass ? 'Ocultar contraseña' : 'Ver contraseña'}
              >
                {showNewPass ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
              </button>
            </div>
          </div>

          <div className="security-form-group">
            <label htmlFor="sec-confirm-pass" className="security-label">
              <LockIcon size={15} /> Confirmar Nueva Contraseña
            </label>
            <input
              id="sec-confirm-pass"
              type="password"
              className="security-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita la nueva contraseña"
              required
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-modal-cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-modal-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Guardando...' : 'Actualizar Credenciales'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
