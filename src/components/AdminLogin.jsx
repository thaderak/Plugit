import { useState, useEffect, useRef } from 'react';
import {
  LockIcon,
  ShieldCheckIcon,
  UserIcon,
  EyeIcon,
  EyeOffIcon,
} from './Icons';
import {
  authenticateAdmin,
  setAuthSession,
  getLockoutStatus,
} from '../utils/auth';

export default function AdminLogin({ onLoginSuccess, theme }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);

  const usernameInputRef = useRef(null);

  // Verificar si hay bloqueo temporal al montar y actualizar contador cada segundo
  useEffect(() => {
    const status = getLockoutStatus();
    if (status.isLocked) {
      setLockoutRemaining(status.secondsRemaining);
    }
  }, []);

  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const timer = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setErrorMsg('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutRemaining]);

  useEffect(() => {
    // Enfocar automáticamente el campo de usuario
    if (usernameInputRef.current && lockoutRemaining === 0) {
      usernameInputRef.current.focus();
    }
  }, [lockoutRemaining]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (lockoutRemaining > 0) return;

    if (!username.trim() || !password) {
      setErrorMsg('Por favor ingrese el usuario y la contraseña.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      const result = await authenticateAdmin(username, password);
      if (result.success) {
        setAuthSession(username.trim(), rememberMe);
        onLoginSuccess();
      } else {
        setErrorMsg(result.message || 'Credenciales inválidas.');
        if (result.lockout && result.lockout.isLocked) {
          setLockoutRemaining(result.lockout.secondsRemaining);
        }
      }
    } catch {
      setErrorMsg('Error al procesar la autenticación. Intente nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-screen-overlay" data-theme={theme}>
      <div className="login-card" role="dialog" aria-modal="true" aria-labelledby="login-title">
        {/* Cabecera del login */}
        <div className="login-header">
          <div className="login-badge-icon" aria-hidden="true">
            <ShieldCheckIcon size={32} />
          </div>
          <h1 id="login-title" className="login-title">
            PlugiT <span className="login-subtitle-tag">Admin</span>
          </h1>
          <p className="login-description">
            Acceso seguro al Diseñador y Generador de Trayectorias de Puntada
          </p>
        </div>

        {/* Mensaje de error o bloqueo */}
        {errorMsg && (
          <div className="login-alert login-alert-error" role="alert">
            <LockIcon size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {lockoutRemaining > 0 && (
          <div className="login-alert login-alert-warning" role="alert">
            <span>Acceso temporalmente pausado por seguridad ({lockoutRemaining}s)</span>
          </div>
        )}

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="login-form">
          <div className="login-field">
            <label htmlFor="login-username" className="login-label">
              Usuario de Administrador
            </label>
            <div className="login-input-wrapper">
              <span className="login-input-icon" aria-hidden="true">
                <UserIcon size={18} />
              </span>
              <input
                id="login-username"
                ref={usernameInputRef}
                type="text"
                autoComplete="username"
                className="login-input"
                placeholder="Ej. admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isLoading || lockoutRemaining > 0}
              />
            </div>
          </div>

          <div className="login-field">
            <label htmlFor="login-password" className="login-label">
              Contraseña
            </label>
            <div className="login-input-wrapper">
              <span className="login-input-icon" aria-hidden="true">
                <LockIcon size={18} />
              </span>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="login-input login-input-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading || lockoutRemaining > 0}
              />
              <button
                type="button"
                className="login-toggle-password"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                tabIndex={0}
              >
                {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </div>

          <div className="login-options">
            <label className="login-checkbox-label">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="login-checkbox"
              />
              <span>Recordar sesión en este equipo</span>
            </label>
          </div>

          <button
            type="submit"
            className="login-btn-submit"
            disabled={isLoading || lockoutRemaining > 0}
          >
            {isLoading ? (
              <span className="login-spinner">Verificando...</span>
            ) : (
              <>
                <LockIcon size={18} />
                <span>Iniciar Sesión</span>
              </>
            )}
          </button>
        </form>

        {/* Pie informativo de seguridad */}
        <div className="login-footer">
          <p className="login-hint">
            Acceso restringido · Uso exclusivo para personal autorizado
          </p>
          <span className="login-security-note">
            Entorno protegido de diseño PlugiT Studio
          </span>
        </div>
      </div>
    </div>
  );
}
