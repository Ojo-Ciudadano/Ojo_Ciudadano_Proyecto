export interface RegisterFormValues {
  nombre: string
  email: string
  telefono: string
  password: string
  confirmPassword: string
}

export interface RegisterFieldErrors {
  nombre?: string
  email?: string
  telefono?: string
  password?: string
  confirmPassword?: string
}

export interface PasswordStrength {
  score: number
  label: string
  level: 'very-weak' | 'weak' | 'medium' | 'strong' | 'very-strong'
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const TELEFONO_PATTERN = /^(?=(?:.*\d){7,15})\+?[0-9\s\-()]{7,20}$/

const MIN_PASSWORD_LENGTH = 6
const MAX_PASSWORD_LENGTH = 128
const MAX_NAME_LENGTH = 120
const MAX_EMAIL_LENGTH = 254

/**
 * Validaciones de cliente alineadas con RegisterDto del API Gateway.
 * El backend vuelve a validar los datos.
 */
export function validateRegisterForm(
  values: RegisterFormValues,
): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {}

  const nombre = values.nombre.trim()
  const email = values.email.trim()
  const telefono = values.telefono.trim()

  if (!nombre) {
    errors.nombre = 'El nombre es obligatorio'
  } else if (nombre.length > MAX_NAME_LENGTH) {
    errors.nombre = `El nombre no puede superar los ${MAX_NAME_LENGTH} caracteres`
  }

  if (!email) {
    errors.email = 'El correo electrónico es obligatorio'
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Ingresa un correo electrónico válido'
  } else if (email.length > MAX_EMAIL_LENGTH) {
    errors.email = `El correo no puede superar los ${MAX_EMAIL_LENGTH} caracteres`
  }

  // El teléfono es opcional. Si se escribe, debe cumplir el contrato.
  // Una cadena compuesta solo por espacios tampoco se considera válida.
  if (values.telefono.length > 0) {
    if (!telefono) {
      errors.telefono = 'El teléfono no puede estar vacío si se informa'
    } else if (!TELEFONO_PATTERN.test(telefono)) {
      errors.telefono =
        'El teléfono debe tener un formato válido (7 a 20 caracteres numéricos)'
    }
  }

  if (!values.password) {
    errors.password = 'La contraseña es obligatoria'
  } else if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`
  } else if (values.password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `La contraseña no puede superar los ${MAX_PASSWORD_LENGTH} caracteres`
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Debes confirmar la contraseña'
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Las contraseñas no coinciden'
  }

  return errors
}

export function hasRegisterErrors(
  errors: RegisterFieldErrors,
): boolean {
  return Object.keys(errors).length > 0
}

/**
 * Calcula una fortaleza orientativa sin modificar
 * los requisitos actuales de validación.
 */
export function evaluatePasswordStrength(
  password: string,
): PasswordStrength {
  let score = 0

  if (password.length >= 6) score++
  if (password.length >= 10) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password)) score++
  if (/[^a-zA-Z0-9]/.test(password)) score++

  if (score <= 1) {
    return {
      score,
      label: 'Muy débil',
      level: 'very-weak',
    }
  }

  if (score === 2) {
    return {
      score,
      label: 'Débil',
      level: 'weak',
    }
  }

  if (score === 3) {
    return {
      score,
      label: 'Media',
      level: 'medium',
    }
  }

  if (score === 4) {
    return {
      score,
      label: 'Fuerte',
      level: 'strong',
    }
  }

  return {
    score,
    label: 'Muy fuerte',
    level: 'very-strong',
  }
}
