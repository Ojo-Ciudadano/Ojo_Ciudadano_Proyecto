
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'

import type { User, RoleName } from '../types'
import { authService } from '../services/auth.service'

import {
  clearSessionStorage,
  getSessionEpoch,
  onSessionInvalidated,
  startNewSession,
} from '../services/api'

import { hasKnownRole } from '../config/navigation'

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  sessionExpiredMessage: string | null
  clearSessionExpiredMessage: () => void
  hasRole: (role: RoleName | string) => boolean
  isAdmin: boolean
  isCiudadano: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  refreshProfile: () => Promise<User | null>
  syncUserProfile: (profile: User) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  // No asumir un rol desde localStorage antes de consultar /usuarios/me (#130)
  const [user, setUser] = useState<User | null>(null)

  const [sessionExpiredMessage, setSessionExpiredMessage] =
    useState<string | null>(null)

  const [isLoading, setIsLoading] = useState<boolean>(() => {
    return Boolean(localStorage.getItem('access_token'))
  })

  // Escuchar invalidaciones de sesión desde el cliente HTTP
  useEffect(() => {
    const unsubscribe = onSessionInvalidated((event) => {
      setUser(null)
      setIsLoading(false)
      setSessionExpiredMessage(event.message)
    })

    return unsubscribe
  }, [])

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null)
  }, [])

  // Recuperar el perfil real desde el backend (#118)
  const refreshProfile = useCallback(async (): Promise<User | null> => {
    const token = localStorage.getItem('access_token')

    if (!token) {
      setUser(null)
      setIsLoading(false)
      return null
    }

    const requestEpoch = getSessionEpoch()
    setIsLoading(true)

    try {
      const profile = await authService.getProfile()

      if (getSessionEpoch() !== requestEpoch) {
        return null
      }

      if (!hasKnownRole(profile.roles)) {
        clearSessionStorage()
        setUser(null)
        return null
      }

      localStorage.setItem('user', JSON.stringify(profile))
      setSessionExpiredMessage(null)
      setUser(profile)

      return profile
    } catch {
      if (getSessionEpoch() === requestEpoch) {
        if (localStorage.getItem('access_token')) {
          clearSessionStorage()
        }
        setUser(null)
      }
      return null
    } finally {
      if (getSessionEpoch() === requestEpoch) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('access_token')

    if (token) {
      void refreshProfile()
    } else {
      localStorage.removeItem('user')
      setIsLoading(false)
    }
  }, [refreshProfile])

  // Iniciar sesión y consultar roles vigentes
  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      let sessionStarted = false
      setIsLoading(true)

      try {
        const response = await authService.login({
          email,
          password,
        })

        startNewSession(response.access_token)
        sessionStarted = true

        const profile = await authService.getProfile()

        if (!hasKnownRole(profile.roles)) {
          clearSessionStorage()
          setUser(null)

          throw new Error(
            'El usuario no posee un rol válido autorizado en la plataforma',
          )
        }

        localStorage.setItem('user', JSON.stringify(profile))
        setSessionExpiredMessage(null)
        setUser(profile)

        return profile
      } catch (err) {
        if (sessionStarted && localStorage.getItem('access_token')) {
          clearSessionStorage()
        }
        if (sessionStarted) {
          setUser(null)
        }
        throw err
      } finally {
        setIsLoading(false)
      }
    },
    [],
  )

  // Sincronizar cambios de perfil en memoria y localStorage sin activar carga global ni cerrar sesión
  const syncUserProfile = useCallback((profile: User) => {
    if (!localStorage.getItem('access_token')) {
      return
    }

    setUser((actual) => {
      const roles =
        Array.isArray(profile.roles) && profile.roles.length > 0
          ? profile.roles
          : (actual?.roles ?? [])

      if (!hasKnownRole(roles)) {
        return actual
      }

      const actualizado: User = {
        ...(actual ?? {}),
        ...profile,
        roles,
      }

      localStorage.setItem('user', JSON.stringify(actualizado))
      return actualizado
    })
  }, [])

  // Cerrar sesión
  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      setSessionExpiredMessage(null)
      setUser(null)
      setIsLoading(false)
    }
  }, [])

  // Verificar roles del usuario
  const hasRole = useCallback(
    (role: RoleName | string): boolean => {
      if (!user || !Array.isArray(user.roles)) {
        return false
      }

      return user.roles.includes(role)
    },
    [user],
  )

  const isAdmin = hasRole('ADMIN')
  const isCiudadano = hasRole('CIUDADANO')

  const contextValue: AuthContextType = {
    user,
    isAuthenticated: Boolean(
      user &&
      hasKnownRole(user.roles) &&
      localStorage.getItem('access_token'),
    ),
    isLoading,
    sessionExpiredMessage,
    clearSessionExpiredMessage,
    hasRole,
    isAdmin,
    isCiudadano,
    login,
    logout,
    refreshProfile,
    syncUserProfile,
  }

  return React.createElement(
    AuthContext.Provider,
    { value: contextValue },
    children,
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (context === undefined) {
    throw new Error(
      'useAuth debe ser usado dentro de un AuthProvider',
    )
  }

  return context
}
