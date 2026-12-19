import React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CircularProgress, Typography, Container, Alert, Button, Stack, Box, Paper } from '@mui/material';
import { Google, ArrowBack, Refresh } from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { useDemoTrail } from '../context/DemoTrailContext';
import { authService, syncAPIBaseURL } from '../services/api';
import { getEditionFromBackend, normalizeEdition } from '../config/editions';

const OAuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { persistAuth } = useAuth();
  const { start: startTrail } = useDemoTrail();
  const [error, setError] = React.useState('');
  const [statusMessage, setStatusMessage] = React.useState('Verifying Google authorization with RivicQ…');
  const processedRef = React.useRef(false);

  React.useEffect(() => {
    // Guard against React 18 StrictMode double-invocation consuming single-use OAuth state twice
    if (processedRef.current) return;
    processedRef.current = true;

    const decode = (value: string | null) => {
      if (!value) return '';
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    };

    const oauthError = searchParams.get('error');
    if (oauthError) {
      const description = decode(searchParams.get('error_description')) || oauthError;
      if (oauthError === 'redirect_uri_mismatch') {
        getEditionFromBackend()
          .then(() => {
            syncAPIBaseURL();
            return authService.googleStatus();
          })
          .then((resp) => {
            const uri = resp.data?.redirect_uri;
            setError(
              uri
                ? `Google OAuth redirect URI mismatch. Add this exact URI in Google Cloud Console → Credentials → Authorized redirect URIs:\n${uri}`
                : `Google OAuth redirect URI mismatch (${description}).`
            );
          })
          .catch(() => setError(`Google OAuth redirect URI mismatch (${description}).`));
        return;
      }
      setError(description);
      return;
    }

    const code = searchParams.get('code');
    const state = searchParams.get('state');

    const finishWithTokens = async (
      accessToken: string,
      refreshToken: string | null,
      edition: ReturnType<typeof normalizeEdition>,
      intent: string | null,
      user?: {
        id: string;
        name: string;
        given_name?: string;
        family_name?: string;
        email: string;
        email_verified?: boolean;
        role: string;
        picture?: string;
        provider?: string;
        google_sub?: string;
        authenticated_at?: string;
      },
    ) => {
      try {
        if (user?.id && user.name) {
          persistAuth({
            access_token: accessToken,
            refresh_token: refreshToken,
            user: {
              id: user.id,
              name: decode(user.name),
              given_name: user.given_name ? decode(user.given_name) : undefined,
              family_name: user.family_name ? decode(user.family_name) : undefined,
              email: decode(user.email),
              email_verified: user.email_verified ?? true,
              role: user.role,
              picture: user.picture ? decode(user.picture) : undefined,
              provider: user.provider || 'google',
              google_sub: user.google_sub ? decode(user.google_sub) : undefined,
              authenticated_at: user.authenticated_at || new Date().toISOString(),
            },
            edition,
          });
        } else {
          persistAuth({
            access_token: accessToken,
            refresh_token: refreshToken,
            user: { id: 'loading', name: 'Loading...', email: '', role: 'admin' },
            edition,
          });
          const meResp = await authService.me();
          const me = meResp.data;
          persistAuth({
            access_token: accessToken,
            refresh_token: refreshToken,
            user: { id: me.user_id, name: me.name || me.email, email: me.email, role: me.role },
            edition: me.edition || edition,
          });
        }
        if (intent === 'demo') {
          startTrail();
        } else {
          navigate('/dashboard', { replace: true });
        }
      } catch {
        setError('Failed to complete authentication. Please try signing in again.');
      }
    };

    const finish = async () => {
      // Ensure API base URL points to the live Go backend before exchanging the code
      setStatusMessage('Connecting to RivicQ identity service…');
      await getEditionFromBackend().catch(() => null);
      syncAPIBaseURL();

      if (code && state) {
        try {
          setStatusMessage('Exchanging Google OAuth credentials…');
          const resp = await authService.googleExchange({ code, state });
          const data = resp.data;
          await finishWithTokens(
            data.access_token,
            data.refresh_token,
            normalizeEdition(data.edition || 'enterprise'),
            data.intent || null,
            data.user
              ? {
                  id: data.user.id,
                  name: data.user.name,
                  given_name: data.user.given_name,
                  family_name: data.user.family_name,
                  email: data.user.email,
                  email_verified: data.user.email_verified,
                  role: data.user.role || 'admin',
                  picture: data.user.picture,
                  provider: data.user.provider || 'google',
                  google_sub: data.user.google_sub,
                  authenticated_at: data.user.authenticated_at,
                }
              : undefined,
          );
        } catch (err: any) {
          setError(err?.response?.data?.error || err?.message || 'Google sign-in failed');
        }
        return;
      }

      const accessToken = searchParams.get('access_token');
      const refreshToken = searchParams.get('refresh_token');
      const edition = normalizeEdition(searchParams.get('edition') || 'enterprise');
      const intent = searchParams.get('intent');
      const userId = searchParams.get('user_id');
      const userName = searchParams.get('user_name');
      const userEmail = searchParams.get('user_email');
      const userRole = searchParams.get('user_role') || 'admin';
      const userPicture = searchParams.get('user_picture') || undefined;
      const userGivenName = searchParams.get('user_given_name') || undefined;
      const userFamilyName = searchParams.get('user_family_name') || undefined;
      const userGoogleSub = searchParams.get('user_google_sub') || undefined;
      const userEmailVerified = searchParams.get('user_email_verified') !== 'false';
      const userProvider = searchParams.get('user_provider') || 'google';

      if (!accessToken) {
        setError('No authorization code or access token received from Google. Please try again.');
        return;
      }

      await finishWithTokens(accessToken, refreshToken, edition, intent, {
        id: userId || '',
        name: userName || '',
        given_name: userGivenName,
        family_name: userFamilyName,
        email: userEmail || '',
        email_verified: userEmailVerified,
        role: userRole,
        picture: userPicture,
        provider: userProvider,
        google_sub: userGoogleSub,
        authenticated_at: new Date().toISOString(),
      });
    };

    void finish();
  }, [searchParams, navigate, persistAuth, startTrail]);

  if (error) {
    return (
      <Container maxWidth="sm" sx={{ mt: 10 }}>
        <Paper sx={{ p: 4, borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <Stack spacing={2.5}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Google color="primary" />
              <Typography variant="h6" fontWeight={700}>Google Authentication Issue</Typography>
            </Stack>
            <Alert severity="error" sx={{ whiteSpace: 'pre-line' }}>{error}</Alert>
            <Stack direction="row" spacing={1.5}>
              <Button variant="contained" startIcon={<Refresh />} onClick={() => navigate('/login', { replace: true })}>
                Try Google Sign-In Again
              </Button>
              <Button variant="outlined" startIcon={<ArrowBack />} onClick={() => navigate('/', { replace: true })}>
                Back to Home
              </Button>
            </Stack>
          </Stack>
        </Paper>
      </Container>
    );
  }

  return (
    <Container maxWidth="sm" sx={{ mt: 12, textAlign: 'center' }}>
      <Box sx={{ display: 'inline-flex', p: 2, borderRadius: '50%', bgcolor: 'rgba(14,165,233,0.1)', mb: 2 }}>
        <CircularProgress size={44} />
      </Box>
      <Typography variant="h6" fontWeight={700}>Completing Google Authentication…</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        {statusMessage}
      </Typography>
    </Container>
  );
};

export default OAuthCallback;
