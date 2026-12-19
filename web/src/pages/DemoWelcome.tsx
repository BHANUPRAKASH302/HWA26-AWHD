import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Chip, Container, Grid, Stack, Typography, useTheme,
} from '@mui/material';
import { Dashboard, Explore, Google, Lock, Science, VerifiedUser } from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { useDemoTrail } from '../context/DemoTrailContext';
import BrandLogo from '../components/BrandLogo';
import GlassCard from '../components/ui/GlassCard';
import { LoadingButton } from '../components/ui';
import designSystem, { proBlueContainedButtonSx } from '../theme/designSystem';
import { DEMO_TRAIL_STEPS } from '../demo/trail';

const DemoWelcome: React.FC = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { googleSignIn, isAuthenticated, user } = useAuth();
  const { start, skip } = useDemoTrail();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const enterViaGoogle = async (withTrail: boolean) => {
    setLoading(true);
    setError('');
    try {
      if (isAuthenticated) {
        if (withTrail) {
          start();
        } else {
          skip();
          navigate('/dashboard', { replace: true });
        }
        return;
      }
      const outcome = await googleSignIn('enterprise', withTrail ? 'demo' : 'workspace');
      if (outcome === 'completed') {
        if (withTrail) {
          start();
        } else {
          skip();
          navigate('/dashboard', { replace: true });
        }
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
        err?.message ||
        'Google Sign-In could not be completed. Please allow popups and try again.'
      );
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        py: { xs: 4, md: 8 },
        background: isDark ? designSystem.proBlue.commandCenter : designSystem.gradient.meshLight,
      }}
    >
      <Container maxWidth="md">
        <Stack spacing={1.25} sx={{ mb: 3 }} alignItems={{ xs: 'flex-start', sm: 'center' }}>
          <BrandLogo dark={isDark} />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip icon={<Google sx={{ fontSize: 15 }} />} label="Google OAuth 2.0 Entry" color="primary" size="small" sx={{ fontWeight: 700 }} />
            <Chip icon={<VerifiedUser sx={{ fontSize: 15 }} />} label="Interactive Enterprise Workspace" variant="outlined" size="small" sx={{ fontWeight: 600 }} />
          </Stack>
          <Typography variant="h3" fontWeight={900} sx={{ letterSpacing: '-0.03em', textAlign: { sm: 'center' } }}>
            Welcome to RivicQ
          </Typography>
          <Typography variant="h6" color="text.secondary" sx={{ textAlign: { sm: 'center' }, maxWidth: 660, fontWeight: 400 }}>
            Continuous cryptographic visibility for your cloud, repositories, AI media provenance, and post-quantum readiness.
          </Typography>
        </Stack>

        <GlassCard hover={false} glow={designSystem.proBlue.accent}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Lock color="primary" fontSize="small" />
              <Typography variant="subtitle1" fontWeight={800}>
                {isAuthenticated
                  ? `Signed in as ${user?.name || user?.email}`
                  : 'Sign in with Google to Enter the Interactive Platform'}
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {isAuthenticated
                ? 'Your Google session is active. Start the 8-step interactive product walkthrough or jump straight into the Security Command Center.'
                : 'Authenticate securely with your Google account to unlock the live Command Center, 4-Layer AI Image Provenance Detector, CBOM Scanner, Multi-Cloud CSPM, and Quantum Readiness suites.'}
            </Typography>

            {error && (
              <Alert severity="error" role="alert">
                {error}
              </Alert>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <LoadingButton
                variant="contained"
                size="large"
                loading={loading}
                loadingText="Redirecting to Google…"
                startIcon={isAuthenticated ? <Science /> : <Google />}
                onClick={() => enterViaGoogle(true)}
                sx={{ py: 1.4, px: 3, ...proBlueContainedButtonSx }}
              >
                {isAuthenticated ? 'Start Guided Tour' : 'Continue with Google (Guided Demo)'}
              </LoadingButton>
              <Button
                variant="outlined"
                size="large"
                startIcon={isAuthenticated ? <Dashboard /> : <Google />}
                disabled={loading}
                onClick={() => enterViaGoogle(false)}
                sx={{ py: 1.3 }}
              >
                {isAuthenticated ? 'Open Command Center' : 'Sign in with Google → Dashboard'}
              </Button>
              <Button
                size="large"
                startIcon={<Explore />}
                disabled={loading}
                onClick={() => {
                  skip();
                  navigate(isAuthenticated ? '/dashboard' : '/login');
                }}
              >
                {isAuthenticated ? 'Skip Tour' : 'Email / MFA Login'}
              </Button>
            </Stack>
          </Stack>
        </GlassCard>

        <Typography variant="subtitle2" sx={{ mt: 4, mb: 1.5 }} color="text.secondary" fontWeight={700}>
          What you unlock immediately after signing in with Google
        </Typography>
        <Grid container spacing={1.5}>
          {DEMO_TRAIL_STEPS.slice(1).map((step, i) => (
            <Grid item xs={12} sm={6} key={step.id}>
              <GlassCard delay={i} hover padding={2}>
                <Typography variant="caption" color="primary" fontWeight={800}>
                  Step {i + 1}
                </Typography>
                <Typography fontWeight={700}>{step.title}</Typography>
                <Typography variant="body2" color="text.secondary">{step.body}</Typography>
              </GlassCard>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  );
};

export default DemoWelcome;
