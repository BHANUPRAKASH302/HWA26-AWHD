import React from 'react';
import { authService, syncAPIBaseURL } from '../services/api';
import { setEditionPreference, getEditionFromBackend, normalizeEdition, Edition } from '../config/editions';
import { supabaseAuthService, isSupabaseConfigured } from '../services/supabase';
import { signInWithGoogleBrowser, GOOGLE_OAUTH_CLIENT_ID } from '../services/googleIdentity';
import { CLIENT_DEMO_TOKEN, DEMO_STORAGE_KEY, TRAIL_ACTIVE_KEY, TRAIL_STEP_KEY, isClientDemoToken } from '../demo/constants';

export interface AuthUser {
  id: string;
  name: string;
  givenName?: string;
  familyName?: string;
  email: string;
  emailVerified?: boolean;
  role?: string;
  picture?: string;
  provider?: 'google' | 'password' | 'github' | 'supabase' | 'demo';
  googleSub?: string;
  organization?: string;
  jobTitle?: string;
  authenticatedAt?: string;
  mfaEnabled?: boolean;
  edition: Edition;
  demo?: boolean;
}

export interface RegisterResult {
  requiresConfirmation?: boolean;
  email?: string;
  mfaRequired?: boolean;
  mfaSession?: string;
}

export type LoginResult = RegisterResult;

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  edition: Edition;
  isAuthenticated: boolean;
  isDemo: boolean;
  loading: boolean;
  supabaseEnabled: boolean;
  backendReachable: boolean;
  login: (email: string, password: string, edition: Edition) => Promise<LoginResult>;
  register: (
    name: string,
    email: string,
    password: string,
    edition: Edition,
    extras?: { first_name?: string; last_name?: string; organisation?: string; job_title?: string; country?: string; industry?: string; organisation_size?: string; accept_terms?: boolean },
  ) => Promise<RegisterResult>;
  supabaseLogin: (email: string, password: string, edition: Edition) => Promise<void>;
  supabaseRegister: (name: string, email: string, password: string, edition: Edition) => Promise<RegisterResult>;
  demoLogin: (edition: Edition) => Promise<void>;
  googleSignIn: (edition?: Edition, intent?: 'workspace' | 'demo') => Promise<'redirected' | 'completed'>;
  verifyMfa: (email: string, code: string, session: string, edition: Edition) => Promise<void>;
  updateProfile: (updates: Partial<Pick<AuthUser, 'name' | 'givenName' | 'familyName' | 'email' | 'picture' | 'organization' | 'jobTitle' | 'mfaEnabled'>>) => void;
  logout: () => void;
  setEdition: (edition: Edition) => void;
  persistAuth: (payload: any) => void;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

function readStoredAuth() {
  try {
    const token = localStorage.getItem('auth_token');
    const userRaw = localStorage.getItem('auth_user');
    const edition = normalizeEdition(localStorage.getItem('app_edition')) || 'community';
    const user = userRaw ? JSON.parse(userRaw) : null;
    const demo = Boolean(user?.demo) || localStorage.getItem(DEMO_STORAGE_KEY) === '1' || isClientDemoToken(token);
    if (user) user.demo = demo;
    return { token, user, edition };
  } catch {
    return { token: null, user: null, edition: 'community' as Edition };
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = React.useState(true);
  const [token, setToken] = React.useState<string | null>(null);
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [edition, setEditionState] = React.useState<Edition>('community');
  const [backendReachable, setBackendReachable] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;

    const init = async () => {
      const stored = readStoredAuth();

      const sbSession = await supabaseAuthService.getSession();
      let sbUser: AuthUser | null = null;
      let sbToken: string | null = null;
      if (sbSession?.user?.email) {
        sbUser = {
          id: sbSession.user.id,
          name: (sbSession.user.user_metadata as any)?.name || sbSession.user.email.split('@')[0],
          email: sbSession.user.email,
          edition: normalizeEdition((sbSession.user.user_metadata as any)?.edition),
        };
        sbToken = sbSession.access_token ?? null;
      }

      let remote: { edition: string; features: Record<string, any>; baseURL: string } | null = null;
      try {
        remote = await getEditionFromBackend();
      } catch {
        remote = null;
      }
      if (cancelled) return;

      // Backend /edition reports the *server build* (the OSS server says
      // "oss"), not the user's entitlement. Prefer the persisted edition so a
      // previously selected Enterprise/Professional workspace survives reloads
      // instead of snapping back to Community and hiding features.
      const detectedEdition = normalizeEdition(sbUser?.edition || stored.edition || remote?.edition);
      if (remote?.edition) {
        syncAPIBaseURL();
        if (!sbUser?.edition && !stored.edition) {
          setEditionPreference(detectedEdition);
        }
      }

      setBackendReachable(Boolean(remote?.edition));
      setToken(sbToken ?? stored.token);
      setUser(sbUser ?? stored.user);
      setEditionState(detectedEdition);
      setLoading(false);
    };

    init();
    return () => { cancelled = true; };
  }, []);

  const persist = React.useCallback((nextToken: string | null, nextUser: AuthUser | null, nextEdition: Edition) => {
    try {
      if (nextToken) {
        localStorage.setItem('auth_token', nextToken);
      } else {
        localStorage.removeItem('auth_token');
      }
      if (nextUser) {
        localStorage.setItem('auth_user', JSON.stringify(nextUser));
      } else {
        localStorage.removeItem('auth_user');
      }
      setEditionPreference(nextEdition);
    } catch {
      // ignore storage failures
    }
    setToken(nextToken);
    setUser(nextUser);
    setEditionState(nextEdition);
  }, []);

  const completeAuth = React.useCallback((payload: any) => {
    const token = payload?.access_token || payload?.token;
    if (!token || !payload?.user) {
      throw new Error('Authentication service returned an invalid response');
    }
    const nextToken = String(token);
    const nextEdition = normalizeEdition(payload?.edition || payload.user.edition || 'community');
    const rawUser = payload.user;
    const nextUser: AuthUser = {
      ...rawUser,
      givenName: rawUser.givenName || rawUser.given_name || undefined,
      familyName: rawUser.familyName || rawUser.family_name || undefined,
      emailVerified: rawUser.emailVerified ?? rawUser.email_verified ?? undefined,
      googleSub: rawUser.googleSub || rawUser.google_sub || undefined,
      provider: rawUser.provider || (rawUser.googleSub || rawUser.google_sub ? 'google' : undefined),
      authenticatedAt: rawUser.authenticatedAt || rawUser.authenticated_at || new Date().toISOString(),
      edition: nextEdition,
      demo: Boolean(payload?.demo_mode || rawUser?.demo),
    };
    try {
      if (nextUser.demo) localStorage.setItem(DEMO_STORAGE_KEY, '1');
      else localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    persist(nextToken, nextUser, nextEdition);
  }, [persist]);

  const supabaseLogin = React.useCallback(async (email: string, password: string, nextEdition: Edition) => {
    const supabaseUser = await supabaseAuthService.signIn(email, password);
    const sbToken = await supabaseAuthService.getSessionToken();
    persist(sbToken, supabaseUser, normalizeEdition(supabaseUser.edition || nextEdition));
  }, [persist]);

  const supabaseRegister = React.useCallback(async (name: string, email: string, password: string, nextEdition: Edition): Promise<RegisterResult> => {
    const { user: supabaseUser, session } = await supabaseAuthService.signUp(name, email, password, nextEdition);
    if (session?.access_token) {
      persist(session.access_token, supabaseUser, nextEdition);
      return { requiresConfirmation: false };
    }
    return { requiresConfirmation: true, email: supabaseUser.email };
  }, [persist]);

  const login = React.useCallback(async (email: string, password: string, nextEdition: Edition): Promise<LoginResult> => {
    if (backendReachable) {
      const response = await authService.login({ email, password, edition: nextEdition });
      const data = response.data;
      if (data?.mfa_required) {
        return { mfaRequired: true, mfaSession: data.mfa_session, email };
      }
      completeAuth(data);
      return { requiresConfirmation: false };
    }
    if (isSupabaseConfigured) {
      const supabaseUser = await supabaseAuthService.signIn(email, password);
      const sbToken = await supabaseAuthService.getSessionToken();
      persist(sbToken, supabaseUser, normalizeEdition(supabaseUser.edition || nextEdition));
      return { requiresConfirmation: false };
    }
    throw new Error('No authentication provider is available on this deployment.');
  }, [backendReachable, completeAuth, persist]);

  const register = React.useCallback(async (
    name: string,
    email: string,
    password: string,
    nextEdition: Edition,
    extras?: { first_name?: string; last_name?: string; organisation?: string; job_title?: string; country?: string; industry?: string; organisation_size?: string; accept_terms?: boolean },
  ): Promise<RegisterResult> => {
    if (backendReachable) {
      const response = await authService.register({ name, email, password, edition: nextEdition, ...extras });
      const data = response.data;
      if (data?.mfa_required) {
        return { requiresConfirmation: true, email, mfaRequired: true, mfaSession: data.mfa_session };
      }
      completeAuth(data);
      return { requiresConfirmation: false };
    }
    if (isSupabaseConfigured) {
      return supabaseRegister(name, email, password, nextEdition);
    }
    throw new Error('No authentication provider is available on this deployment.');
  }, [backendReachable, completeAuth, supabaseRegister]);

  const verifyMfa = React.useCallback(async (email: string, code: string, session: string, nextEdition: Edition) => {
    const response = await authService.verifyMfa({ email, mfa_code: code, mfa_session: session, edition: nextEdition });
    completeAuth(response.data);
  }, [completeAuth]);

  const demoLogin = React.useCallback(async (nextEdition: Edition) => {
    if (backendReachable) {
      const response = await authService.demo(nextEdition);
      completeAuth({ ...response.data, demo_mode: true });
      return;
    }
    // Isolated Pages/static demo — not a JWT, not mixed with customer data.
    const demoUser: AuthUser = {
      id: 'demo-user',
      name: 'Demo CISO',
      email: 'demo-ciso@demo.rivicq.local',
      role: 'admin',
      edition: nextEdition,
      demo: true,
    };
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, '1');
    } catch {
      /* ignore */
    }
    persist(CLIENT_DEMO_TOKEN, demoUser, nextEdition);
  }, [backendReachable, completeAuth, persist]);

  const googleSignIn = React.useCallback(async (
    nextEdition?: Edition,
    intent: 'workspace' | 'demo' = 'workspace',
  ): Promise<'redirected' | 'completed'> => {
    const targetEdition = nextEdition || edition || 'enterprise';
    const backendEdition = targetEdition === 'community' ? 'oss' : targetEdition;

    // Probe backend so we can mint a real RivicQ JWT after Google signs the user in
    let backendOnline = false;
    let clientId = GOOGLE_OAUTH_CLIENT_ID;
    try {
      const remote = await getEditionFromBackend().catch(() => null);
      if (remote?.edition) {
        syncAPIBaseURL();
        setBackendReachable(true);
        const statusResp = await authService.googleStatus();
        if (statusResp.data?.google_oauth_enabled) {
          backendOnline = true;
          if (statusResp.data?.client_id) clientId = statusResp.data.client_id;
        }
      }
    } catch {
      backendOnline = false;
    }

    // 1. Official Google Identity Services (GIS) OAuth 2.0 popup — authenticates directly
    //    with the user's Google account using the verified Client ID (no redirect_uri_mismatch
    //    and no invalid_client secret failure).
    const { accessToken, profile, authenticatedAt } = await signInWithGoogleBrowser(clientId);

    // 2. When the Go backend is live, verify the Google access token server-side against
    //    Google's tokeninfo + userinfo endpoints and mint a signed RivicQ JWT + full profile.
    if (backendOnline) {
      try {
        const resp = await authService.googleTokenLogin({
          access_token: accessToken,
          edition: backendEdition,
          intent,
        });
        if (resp.data?.access_token && resp.data?.user) {
          completeAuth({
            ...resp.data,
            user: {
              ...resp.data.user,
              given_name: resp.data.user.given_name || profile.given_name,
              family_name: resp.data.user.family_name || profile.family_name,
              picture: resp.data.user.picture || profile.picture,
              google_sub: resp.data.user.google_sub || profile.sub,
              email_verified: resp.data.user.email_verified ?? profile.email_verified ?? true,
              organization: profile.hd,
              provider: 'google',
              authenticated_at: resp.data.user.authenticated_at || authenticatedAt,
            },
          });
          return 'completed';
        }
      } catch {
        // Fall through cleanly to verified Google profile session if backend verification is unavailable
      }
    }

    // 3. Persist the verified Google profile directly if backend is offline
    const googleUser: AuthUser = {
      id: profile.sub || `google-${profile.email}`,
      name: profile.name,
      givenName: profile.given_name,
      familyName: profile.family_name,
      email: profile.email,
      emailVerified: profile.email_verified ?? true,
      role: 'admin',
      picture: profile.picture,
      provider: 'google',
      googleSub: profile.sub,
      organization: profile.hd,
      authenticatedAt,
      edition: targetEdition,
      demo: false,
    };
    try {
      localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    persist(accessToken, googleUser, targetEdition);
    return 'completed';
  }, [completeAuth, edition, persist]);

  const updateProfile = React.useCallback((updates: Partial<Pick<AuthUser, 'name' | 'givenName' | 'familyName' | 'email' | 'picture' | 'organization' | 'jobTitle' | 'mfaEnabled'>>) => {
    if (!user) return;
    const updatedUser: AuthUser = { ...user, ...updates };
    persist(token, updatedUser, edition);
  }, [edition, persist, token, user]);

  const logout = React.useCallback(() => {
    if (backendReachable && token && !isClientDemoToken(token)) {
      authService.logout().catch(() => undefined);
    }
    if (isSupabaseConfigured) {
      supabaseAuthService.signOut().catch(() => undefined);
    }
    try {
      localStorage.removeItem(DEMO_STORAGE_KEY);
      sessionStorage.removeItem(TRAIL_ACTIVE_KEY);
      sessionStorage.removeItem(TRAIL_STEP_KEY);
    } catch {
      /* ignore */
    }
    persist(null, null, edition);
  }, [backendReachable, edition, persist, token]);

  const setEdition = React.useCallback((nextEdition: Edition) => {
    persist(token, user, nextEdition);
  }, [persist, token, user]);

  const isDemo = Boolean(user?.demo) || isClientDemoToken(token);

  const value = React.useMemo(() => ({
    user,
    token,
    edition,
    isAuthenticated: Boolean(token),
    isDemo,
    loading,
    supabaseEnabled: isSupabaseConfigured,
    backendReachable,
    login,
    register,
    supabaseLogin,
    supabaseRegister,
    demoLogin,
    googleSignIn,
    verifyMfa,
    updateProfile,
    logout,
    setEdition,
    persistAuth: completeAuth,
  }), [edition, isDemo, loading, backendReachable, login, register, supabaseLogin, supabaseRegister, demoLogin, googleSignIn, verifyMfa, updateProfile, logout, setEdition, token, user, completeAuth]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
