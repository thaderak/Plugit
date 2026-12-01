// Módulo de autenticación y seguridad para Administrador de PlugiT
// Utiliza Web Crypto API (SHA-256) con salt aleatorio para evitar almacenamiento en texto plano.

const AUTH_CONFIG_KEY = 'plugit_auth_config_v1';
const AUTH_SESSION_KEY = 'plugit_auth_session_v1';
const FAILED_ATTEMPTS_KEY = 'plugit_auth_attempts_v1';

const DEFAULT_USERNAME = 'admin';
const DEFAULT_PASSWORD = 'admin123';
const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

/**
 * Convierte un ArrayBuffer a cadena hexadecimal.
 */
function bufferToHex(buffer) {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Genera un salt aleatorio en formato hexadecimal.
 */
function generateSalt(length = 16) {
  const array = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  return bufferToHex(array.buffer);
}

/**
 * Calcula el hash SHA-256 de una contraseña junto con un salt.
 */
export async function hashPassword(password, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + ':' + salt);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return bufferToHex(hashBuffer);
  }
  // Fallback simple si Web Crypto no estuviera disponible (por entorno no seguro)
  let hash = 0;
  const str = password + ':' + salt;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return 'fb_' + Math.abs(hash).toString(16);
}

/**
 * Obtiene la configuración guardada o la inicializa con las credenciales por defecto.
 */
export async function getAuthConfig() {
  if (typeof window === 'undefined') return null;
  const saved = localStorage.getItem(AUTH_CONFIG_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // Si el formato estuviera corrupto, se reinicializa abajo
    }
  }

  // Inicializar credenciales por defecto: admin / admin123
  const salt = generateSalt();
  const passwordHash = await hashPassword(DEFAULT_PASSWORD, salt);
  const config = {
    username: DEFAULT_USERNAME,
    passwordHash,
    salt,
    updatedAt: new Date().toISOString(),
  };

  localStorage.setItem(AUTH_CONFIG_KEY, JSON.stringify(config));
  return config;
}

/**
 * Comprueba el estado de bloqueo por intentos fallidos.
 * Retorna { isLocked: boolean, secondsRemaining: number }
 */
export function getLockoutStatus() {
  if (typeof window === 'undefined') return { isLocked: false, secondsRemaining: 0 };
  const data = localStorage.getItem(FAILED_ATTEMPTS_KEY);
  if (!data) return { isLocked: false, secondsRemaining: 0 };

  try {
    const { count, lockUntil } = JSON.parse(data);
    const now = Date.now();
    if (lockUntil && now < lockUntil) {
      const remaining = Math.ceil((lockUntil - now) / 1000);
      return { isLocked: true, secondsRemaining: remaining };
    }
    if (lockUntil && now >= lockUntil) {
      // Bloqueo expirado, limpiar
      localStorage.removeItem(FAILED_ATTEMPTS_KEY);
      return { isLocked: false, secondsRemaining: 0 };
    }
    return { isLocked: false, secondsRemaining: 0, count: count || 0 };
  } catch {
    localStorage.removeItem(FAILED_ATTEMPTS_KEY);
    return { isLocked: false, secondsRemaining: 0 };
  }
}

/**
 * Registra un intento fallido y activa bloqueo si supera el máximo.
 */
function recordFailedAttempt() {
  const data = localStorage.getItem(FAILED_ATTEMPTS_KEY);
  let count = 1;
  if (data) {
    try {
      const parsed = JSON.parse(data);
      count = (parsed.count || 0) + 1;
    } catch {
      count = 1;
    }
  }

  let lockUntil = null;
  if (count >= MAX_ATTEMPTS) {
    lockUntil = Date.now() + LOCKOUT_SECONDS * 1000;
  }

  localStorage.setItem(
    FAILED_ATTEMPTS_KEY,
    JSON.stringify({ count, lockUntil, lastAttempt: Date.now() })
  );
}

/**
 * Limpia los intentos fallidos tras un login exitoso.
 */
function clearFailedAttempts() {
  localStorage.removeItem(FAILED_ATTEMPTS_KEY);
}

/**
 * Valida las credenciales ingresadas.
 * Retorna { success: boolean, message?: string }
 */
export async function authenticateAdmin(username, password) {
  const lockout = getLockoutStatus();
  if (lockout.isLocked) {
    return {
      success: false,
      message: `Demasiados intentos fallidos. Espere ${lockout.secondsRemaining} segundos.`,
      lockout,
    };
  }

  const config = await getAuthConfig();
  const inputUser = (username || '').trim();
  const expectedUser = (config.username || '').trim();

  // Comparación insensible a mayúsculas para el nombre de usuario
  if (inputUser.toLowerCase() !== expectedUser.toLowerCase()) {
    recordFailedAttempt();
    return { success: false, message: 'Usuario o contraseña incorrectos.' };
  }

  const inputHash = await hashPassword(password || '', config.salt);
  if (inputHash !== config.passwordHash) {
    recordFailedAttempt();
    return { success: false, message: 'Usuario o contraseña incorrectos.' };
  }

  clearFailedAttempts();
  return { success: true };
}

/**
 * Inicia la sesión guardando el token/timestamp.
 */
export function setAuthSession(username, rememberMe = false) {
  const session = {
    username,
    authenticatedAt: Date.now(),
    role: 'ADMIN',
  };

  // Guardar en sessionStorage para sesión activa actual
  sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));

  if (rememberMe) {
    // Si seleccionó recordar sesión, persiste en localStorage
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(AUTH_SESSION_KEY);
  }
}

/**
 * Comprueba si hay una sesión activa válida.
 */
export function checkAuthSession() {
  if (typeof window === 'undefined') return false;

  // 1. Revisar sessionStorage primero (sesión en pestaña actual)
  const sessionStr = sessionStorage.getItem(AUTH_SESSION_KEY) || localStorage.getItem(AUTH_SESSION_KEY);
  if (!sessionStr) return false;

  try {
    const session = JSON.parse(sessionStr);
    return Boolean(session && session.role === 'ADMIN');
  } catch {
    return false;
  }
}

/**
 * Cierra la sesión activa en este equipo.
 */
export function logoutAdmin() {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(AUTH_SESSION_KEY);
  localStorage.removeItem(AUTH_SESSION_KEY);
}

/**
 * Permite al administrador cambiar su usuario o contraseña.
 */
export async function updateAdminCredentials(currentPassword, newUsername, newPassword) {
  const config = await getAuthConfig();

  // Validar contraseña actual
  const currentHash = await hashPassword(currentPassword || '', config.salt);
  if (currentHash !== config.passwordHash) {
    return { success: false, message: 'La contraseña actual no es correcta.' };
  }

  if (!newUsername || newUsername.trim().length < 3) {
    return { success: false, message: 'El usuario debe tener al menos 3 caracteres.' };
  }

  if (!newPassword || newPassword.length < 4) {
    return { success: false, message: 'La nueva contraseña debe tener al menos 4 caracteres.' };
  }

  // Generar nuevo salt y hash
  const newSalt = generateSalt();
  const newHash = await hashPassword(newPassword, newSalt);

  const updatedConfig = {
    username: newUsername.trim(),
    passwordHash: newHash,
    salt: newSalt,
    updatedAt: new Date().toISOString(),
  };

  localStorage.setItem(AUTH_CONFIG_KEY, JSON.stringify(updatedConfig));
  return { success: true, message: 'Credenciales de administrador actualizadas con éxito.' };
}
