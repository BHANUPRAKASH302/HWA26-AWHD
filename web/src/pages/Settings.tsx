import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import {
  ArrowForward,
  AutoAwesome,
  Business,
  CheckCircle,
  Cloud,
  Dashboard,
  Edit,
  GitHub,
  ImageSearch,
  Memory,
  Notifications,
  Save,
  Send,
  Shield,
  VerifiedUser,
  Work,
  WorkspacePremium,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { isEnterpriseEdition } from '../config/editions';
import PageFrame from '../components/PageFrame';
import { GlassCard } from '../components/ui';
import GitHubRepoScanPanel from '../components/GitHubRepoScanPanel';
import designSystem from '../theme/designSystem';
import { tokens } from '../theme/tokens';

const WEB3FORMS_ACCESS_KEY = '034922d7-8eaa-44ca-92e6-bad9d88925ac';
const PROFILE_EXTRAS_KEY = 'rivicq_profile_extras_v1';

const AVAILABLE_FOCUS_AREAS = [
  'Post-Quantum Cryptography',
  'AI Media Forensics',
  'Cloud Security Posture',
  'CBOM & Asset Governance',
  'Compliance & DORA',
  'DevSecOps Automation',
];

interface ProfileExtras {
  bio: string;
  focusAreas: string[];
}

function loadProfileExtras(): ProfileExtras {
  try {
    const raw = localStorage.getItem(PROFILE_EXTRAS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bio: typeof parsed.bio === 'string' ? parsed.bio : '',
        focusAreas: Array.isArray(parsed.focusAreas) && parsed.focusAreas.length > 0
          ? parsed.focusAreas
          : ['Post-Quantum Cryptography', 'AI Media Forensics', 'Cloud Security Posture'],
      };
    }
  } catch {
    /* ignore */
  }
  return {
    bio: 'Leading cryptographic visibility, post-quantum migration readiness, and AI media provenance governance across cloud workloads.',
    focusAreas: ['Post-Quantum Cryptography', 'AI Media Forensics', 'Cloud Security Posture'],
  };
}

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { user, edition, updateProfile } = useAuth();

  const initialExtras = React.useMemo(() => loadProfileExtras(), []);
  const [nameInput, setNameInput] = React.useState(user?.name || 'Workspace Member');
  const [orgInput, setOrgInput] = React.useState(user?.organization || 'RivicQ Workspace');
  const [jobTitleInput, setJobTitleInput] = React.useState(user?.jobTitle || 'Security Architect');
  const [bioInput, setBioInput] = React.useState(initialExtras.bio);
  const [focusAreas, setFocusAreas] = React.useState<string[]>(initialExtras.focusAreas);
  const [savedNotice, setSavedNotice] = React.useState('');

  const [notify, setNotify] = React.useState({
    scanAlerts: true,
    compliance: true,
    quantum: true,
  });

  // Contact Admin (Web3Forms) State
  const [contactForm, setContactForm] = React.useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [contactSubmitting, setContactSubmitting] = React.useState(false);
  const [contactStatus, setContactStatus] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (!user) return;
    setNameInput(user.name || 'Workspace Member');
    if (user.organization) setOrgInput(user.organization);
    if (user.jobTitle) setJobTitleInput(user.jobTitle);
  }, [user]);

  const toggleFocusArea = (area: string) => {
    setFocusAreas((prev) =>
      prev.includes(area)
        ? prev.length > 1
          ? prev.filter((item) => item !== area)
          : prev
        : [...prev, area]
    );
  };

  const handleSaveProfile = () => {
    updateProfile({
      name: nameInput.trim() || user?.name,
      organization: orgInput.trim() || undefined,
      jobTitle: jobTitleInput.trim() || undefined,
    });
    try {
      localStorage.setItem(
        PROFILE_EXTRAS_KEY,
        JSON.stringify({ bio: bioInput.trim(), focusAreas })
      );
    } catch {
      /* ignore */
    }
    setSavedNotice('Your profile preferences have been updated.');
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleContactSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.subject.trim() || !contactForm.message.trim()) {
      setContactStatus({ type: 'error', text: 'Please fill out your name, email, subject, and message.' });
      return;
    }

    setContactSubmitting(true);
    setContactStatus(null);

    try {
      const formData = new FormData();
      formData.append('access_key', WEB3FORMS_ACCESS_KEY);
      formData.append('name', contactForm.name.trim());
      formData.append('email', contactForm.email.trim());
      formData.append('subject', contactForm.subject.trim());
      formData.append('message', contactForm.message.trim());
      formData.append('from_name', 'RivicQ Profile Contact Admin');

      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();

      if (response.ok && data?.success) {
        setContactStatus({
          type: 'success',
          text: 'Success! Your message has been sent to the admin team.',
        });
        setContactForm({ name: '', email: '', subject: '', message: '' });
      } else {
        setContactStatus({
          type: 'error',
          text: data?.message || 'Could not send your message. Please try again.',
        });
      }
    } catch {
      setContactStatus({
        type: 'error',
        text: 'Something went wrong while sending your message. Please check your connection and try again.',
      });
    } finally {
      setContactSubmitting(false);
    }
  };

  const workspaceHighlights = [
    {
      label: 'PQC Readiness',
      value: '78%',
      sub: 'NIST FIPS 203 / 204 aligned',
      progress: 78,
      color: tokens.colors.rivicq[500],
      path: '/analytics',
    },
    {
      label: 'CBOM Inventory',
      value: '248 Assets',
      sub: 'Active cryptographic keys & certs',
      progress: 86,
      color: tokens.colors.crypto.quantum,
      path: '/assets',
    },
    {
      label: 'AI Media Forensics',
      value: '4-Layer Live',
      sub: 'C2PA · Sightengine · Vision',
      progress: 100,
      color: tokens.colors.crypto.low,
      path: '/scanner',
    },
    {
      label: 'Policy Coverage',
      value: '94%',
      sub: 'Cloud & DevSecOps guardrails',
      progress: 94,
      color: '#0ea5e9',
      path: '/enterprise/compliance',
    },
  ];

  const contactInputSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: isDark ? 'rgba(255,255,255,0.04)' : '#F5F7FA',
      borderRadius: '10px',
      fontSize: '0.92rem',
      '& fieldset': {
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0',
      },
      '&:hover fieldset': {
        borderColor: isDark ? 'rgba(255,255,255,0.28)' : '#CBD5E1',
      },
      '&.Mui-focused fieldset': {
        borderColor: '#D13F2E',
        borderWidth: '1.5px',
      },
    },
    '& input::placeholder, & textarea::placeholder': {
      color: isDark ? 'rgba(255,255,255,0.45)' : '#8A94A6',
      opacity: 1,
      fontSize: '0.84rem',
      letterSpacing: '0.04em',
      fontWeight: 500,
    },
  };

  return (
    <PageFrame
      eyebrow="Workspace Profile"
      title="My Profile"
      subtitle="Personalize your workspace identity, explore posture milestones, and reach our admin team directly."
      badge={edition.toUpperCase()}
    >
      {savedNotice && (
        <Alert severity="success" icon={<CheckCircle />} sx={{ mb: 2.5, borderRadius: 2 }}>
          {savedNotice}
        </Alert>
      )}

      {/* 1. Executive Profile Hero Showcase */}
      <Paper
        elevation={0}
        sx={{
          mb: 3,
          borderRadius: 3,
          overflow: 'hidden',
          border: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          boxShadow: isDark ? '0 14px 36px rgba(0,0,0,0.35)' : '0 12px 34px rgba(15,23,42,0.06)',
        }}
      >
        {/* Top Gradient Cover */}
        <Box
          sx={{
            position: 'relative',
            height: { xs: 120, sm: 148 },
            background: 'linear-gradient(135deg, #061A2E 0%, #0D3B66 52%, #0284C7 100%)',
            px: { xs: 2.5, sm: 4 },
            pt: 2.5,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
              pointerEvents: 'none',
            }}
          />
          <Chip
            icon={<AutoAwesome sx={{ fontSize: 14, color: '#38bdf8 !important' }} />}
            label={`${edition.toUpperCase()} MEMBER`}
            size="small"
            sx={{
              position: 'relative',
              bgcolor: 'rgba(255,255,255,0.12)',
              color: '#fff',
              fontWeight: 700,
              letterSpacing: '0.06em',
              fontSize: '0.7rem',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
          />
          <Stack direction="row" spacing={1} sx={{ position: 'relative' }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Dashboard sx={{ fontSize: 15 }} />}
              onClick={() => navigate('/dashboard')}
              sx={{
                color: '#fff',
                borderColor: 'rgba(255,255,255,0.32)',
                textTransform: 'none',
                fontWeight: 600,
                '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.1)' },
              }}
            >
              Command Center
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={<ImageSearch sx={{ fontSize: 15 }} />}
              onClick={() => navigate('/scanner')}
              sx={{
                bgcolor: 'rgba(255,255,255,0.18)',
                color: '#fff',
                textTransform: 'none',
                fontWeight: 700,
                boxShadow: 'none',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' },
              }}
            >
              AI Image Scanner
            </Button>
          </Stack>
        </Box>

        {/* Identity Row Overlapping Cover */}
        <Box sx={{ px: { xs: 2.5, sm: 4 }, pb: 3.5 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2.5}
            alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
            sx={{ mt: -6, mb: 2.5, position: 'relative' }}
          >
            <Box
              sx={{
                p: '4px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 60%, #0f172a 100%)',
                boxShadow: '0 10px 26px rgba(2,132,199,0.32)',
              }}
            >
              <Avatar
                src={user?.picture}
                alt={nameInput}
                imgProps={{ referrerPolicy: 'no-referrer' }}
                sx={{
                  width: 96,
                  height: 96,
                  border: 3,
                  borderColor: 'background.paper',
                  bgcolor: '#0D3B66',
                  color: '#fff',
                  fontSize: '2.1rem',
                  fontWeight: 800,
                }}
              >
                {nameInput.charAt(0).toUpperCase()}
              </Avatar>
            </Box>

            <Box sx={{ flexGrow: 1, pt: { xs: 0.5, sm: 3.5 } }}>
              <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="h5" fontWeight={800} letterSpacing="-0.02em">
                  {nameInput}
                </Typography>
                <Chip
                  label={user?.role ? user.role.toUpperCase() : 'WORKSPACE LEAD'}
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ fontWeight: 700, fontSize: '0.68rem' }}
                />
              </Stack>
              <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.6 }}>
                <Stack direction="row" spacing={0.6} alignItems="center">
                  <Work sx={{ fontSize: 15, color: 'text.secondary' }} />
                  <Typography variant="body2" color="text.secondary" fontWeight={600}>
                    {jobTitleInput || 'Security Architect'}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={0.6} alignItems="center">
                  <Business sx={{ fontSize: 15, color: 'text.secondary' }} />
                  <Typography variant="body2" color="text.secondary" fontWeight={600}>
                    {orgInput || 'RivicQ Workspace'}
                  </Typography>
                </Stack>
              </Stack>
            </Box>
          </Stack>

          {bioInput && (
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 760, mb: 2, lineHeight: 1.65 }}>
              {bioInput}
            </Typography>
          )}

          {/* Focus Area Badges */}
          <Stack direction="row" spacing={0.85} flexWrap="wrap" useFlexGap sx={{ mb: 3 }}>
            {focusAreas.map((area) => (
              <Chip
                key={area}
                label={area}
                size="small"
                sx={{
                  fontWeight: 600,
                  fontSize: '0.73rem',
                  bgcolor: isDark ? 'rgba(56,189,248,0.12)' : 'rgba(2,132,199,0.08)',
                  color: isDark ? '#7dd3fc' : '#0369a1',
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(56,189,248,0.25)' : 'rgba(2,132,199,0.18)',
                }}
              />
            ))}
          </Stack>

          {/* 4 Interactive Workspace Milestone Cards */}
          <Grid container spacing={1.75}>
            {workspaceHighlights.map((item) => (
              <Grid item xs={12} sm={6} md={3} key={item.label}>
                <Paper
                  elevation={0}
                  onClick={() => navigate(item.path)}
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    border: 1,
                    borderColor: 'divider',
                    bgcolor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      borderColor: item.color,
                      transform: 'translateY(-2px)',
                      boxShadow: isDark ? '0 8px 20px rgba(0,0,0,0.3)' : '0 8px 20px rgba(2,132,199,0.1)',
                    },
                  }}
                >
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {item.label}
                    </Typography>
                    <ArrowForward sx={{ fontSize: 14, color: 'text.secondary' }} />
                  </Stack>
                  <Typography variant="h6" fontWeight={800} sx={{ color: item.color, mb: 0.25 }}>
                    {item.value}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.25 }}>
                    {item.sub}
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={item.progress}
                    sx={{
                      height: 5,
                      borderRadius: 3,
                      bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                      '& .MuiLinearProgress-bar': { bgcolor: item.color, borderRadius: 3 },
                    }}
                  />
                </Paper>
              </Grid>
            ))}
          </Grid>
        </Box>
      </Paper>

      {/* 2. Profile Editor & Workspace Preferences */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} md={7}>
          <GlassCard glow={tokens.colors.rivicq[500]} delay={0}>
            <Stack spacing={2.25}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Edit color="primary" fontSize="small" />
                <Typography variant="subtitle1" fontWeight={800}>
                  Personalize Profile Details
                </Typography>
              </Stack>

              <Grid container spacing={1.75}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Display Name"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Job Title"
                    value={jobTitleInput}
                    onChange={(e) => setJobTitleInput(e.target.value)}
                    placeholder="e.g. Cloud Security Engineer"
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Organization"
                    value={orgInput}
                    onChange={(e) => setOrgInput(e.target.value)}
                    placeholder="e.g. Agrishine"
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    size="small"
                    multiline
                    rows={2}
                    label="Professional Summary"
                    value={bioInput}
                    onChange={(e) => setBioInput(e.target.value)}
                    placeholder="Briefly describe your security focus or team mission..."
                  />
                </Grid>
              </Grid>

              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: 1, letterSpacing: '0.04em' }}>
                  WORKSPACE FOCUS AREAS (CLICK TO TOGGLE)
                </Typography>
                <Stack direction="row" spacing={0.85} flexWrap="wrap" useFlexGap>
                  {AVAILABLE_FOCUS_AREAS.map((area) => {
                    const active = focusAreas.includes(area);
                    return (
                      <Chip
                        key={area}
                        label={area}
                        size="small"
                        clickable
                        onClick={() => toggleFocusArea(area)}
                        color={active ? 'primary' : 'default'}
                        variant={active ? 'filled' : 'outlined'}
                        sx={{ fontWeight: 600 }}
                      />
                    );
                  })}
                </Stack>
              </Box>

              <Box>
                <Button
                  variant="contained"
                  startIcon={<Save />}
                  onClick={handleSaveProfile}
                  sx={{ background: designSystem.gradient.brand, px: 3, fontWeight: 700 }}
                >
                  Save Profile
                </Button>
              </Box>
            </Stack>
          </GlassCard>
        </Grid>

        <Grid item xs={12} md={5}>
          <Stack spacing={2.5} sx={{ height: '100%' }}>
            <GlassCard glow={tokens.colors.crypto.low} delay={1}>
              <Stack spacing={1.75}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Cloud color="primary" fontSize="small" />
                  <Typography variant="subtitle1" fontWeight={800}>
                    Connected Cloud &amp; HSM Fabric
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip icon={<Cloud />} label="AWS Active" color="success" variant="outlined" size="small" />
                  <Chip icon={<Cloud />} label="GCP Active" color="success" variant="outlined" size="small" />
                  <Chip icon={<Memory />} label="IBM HPCS (HSM)" color="primary" variant="outlined" size="small" />
                  <Chip icon={<VerifiedUser />} label="PQC Attestation" variant="outlined" size="small" />
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                  Hardware security modules and multi-cloud KMS rings continuously feed your live CBOM inventory and posture readiness score.
                </Typography>
              </Stack>
            </GlassCard>

            <GlassCard delay={2}>
              <Stack spacing={1.25}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Notifications color="primary" fontSize="small" />
                  <Typography variant="subtitle1" fontWeight={800}>
                    Workspace Preferences
                  </Typography>
                </Stack>
                <FormControlLabel
                  control={
                    <Switch
                      checked={notify.scanAlerts}
                      onChange={(e) => setNotify((p) => ({ ...p, scanAlerts: e.target.checked }))}
                    />
                  }
                  label="Real-time scan & AI media alerts"
                />
                <Divider />
                <FormControlLabel
                  control={
                    <Switch
                      checked={notify.compliance}
                      onChange={(e) => setNotify((p) => ({ ...p, compliance: e.target.checked }))}
                    />
                  }
                  label="Compliance drift updates"
                />
                <Divider />
                <FormControlLabel
                  control={
                    <Switch
                      checked={notify.quantum}
                      onChange={(e) => setNotify((p) => ({ ...p, quantum: e.target.checked }))}
                    />
                  }
                  label="Post-quantum migration advisories"
                />
                {!isEnterpriseEdition(edition) && (
                  <Button
                    variant="outlined"
                    startIcon={<WorkspacePremium />}
                    size="small"
                    onClick={() => navigate('/switcher')}
                    sx={{ alignSelf: 'flex-start', mt: 1 }}
                  >
                    Upgrade to Enterprise
                  </Button>
                )}
              </Stack>
            </GlassCard>
          </Stack>
        </Grid>
      </Grid>

      {/* 3. LET'S GET IN TOUCH — Contact Admin Section (Web3Forms) */}
      <Paper
        elevation={0}
        sx={{
          mb: 3,
          py: { xs: 4, md: 6 },
          px: { xs: 2.5, sm: 5, md: 7 },
          borderRadius: 3,
          border: 1,
          borderColor: 'divider',
          bgcolor: isDark ? 'rgba(15,23,42,0.75)' : '#FFFFFF',
          boxShadow: isDark ? '0 14px 36px rgba(0,0,0,0.35)' : '0 12px 34px rgba(15,23,42,0.05)',
        }}
      >
        <Box sx={{ textAlign: 'center', mb: 4.5 }}>
          <Typography
            variant="h4"
            sx={{
              fontWeight: 800,
              letterSpacing: '0.04em',
              color: isDark ? '#F8FAFC' : '#1E2D3D',
              fontSize: { xs: '1.6rem', sm: '2.05rem' },
              textTransform: 'uppercase',
            }}
          >
            LET&apos;S GET IN TOUCH
          </Typography>
          <Box
            sx={{
              width: 56,
              height: 3.5,
              bgcolor: '#D94635',
              borderRadius: 2,
              mx: 'auto',
              mt: 1.5,
            }}
          />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            Need enterprise onboarding, custom scanner policies, or direct admin support? Send a message straight to our team.
          </Typography>
        </Box>

        {contactStatus && (
          <Alert
            severity={contactStatus.type}
            sx={{ mb: 3, maxWidth: 960, mx: 'auto', borderRadius: 2 }}
            onClose={() => setContactStatus(null)}
          >
            {contactStatus.text}
          </Alert>
        )}

        <Box component="form" onSubmit={handleContactSubmit} sx={{ maxWidth: 960, mx: 'auto' }}>
          <Grid container spacing={2.5}>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                required
                name="name"
                placeholder="YOURNAME...*"
                value={contactForm.name}
                onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                sx={contactInputSx}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                required
                type="email"
                name="email"
                placeholder="YOUR EMAIL...*"
                value={contactForm.email}
                onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                sx={contactInputSx}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                required
                name="subject"
                placeholder="SUBJECT...*"
                value={contactForm.subject}
                onChange={(e) => setContactForm((p) => ({ ...p, subject: e.target.value }))}
                sx={contactInputSx}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                required
                multiline
                rows={5}
                name="message"
                placeholder="YOUR MESSAGE..."
                value={contactForm.message}
                onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                sx={contactInputSx}
              />
            </Grid>
            <Grid item xs={12} sx={{ textAlign: 'center', pt: 1 }}>
              <Button
                type="submit"
                variant="contained"
                disabled={contactSubmitting}
                endIcon={contactSubmitting ? <CircularProgress size={16} color="inherit" /> : <Send sx={{ fontSize: 16 }} />}
                sx={{
                  bgcolor: '#D13F2E',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  px: 4.5,
                  py: 1.65,
                  borderRadius: '10px',
                  boxShadow: '0 10px 24px rgba(209, 63, 46, 0.34)',
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    bgcolor: '#B83425',
                    transform: 'translateY(-1px)',
                    boxShadow: '0 14px 28px rgba(209, 63, 46, 0.42)',
                  },
                }}
              >
                {contactSubmitting ? 'SENDING...' : 'SEND MESSAGE NOW'}
              </Button>
            </Grid>
          </Grid>
        </Box>
      </Paper>

      {/* 4. GitHub Repository Scanning */}
      <GlassCard glow={tokens.colors.crypto.quantum} delay={3}>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} alignItems="center">
            <GitHub color="primary" fontSize="small" />
            <Typography variant="subtitle1" fontWeight={800}>
              GitHub Repository Scanning
            </Typography>
            <Chip icon={<Shield sx={{ fontSize: 13 }} />} label="Enterprise Scanner" size="small" sx={{ fontWeight: 700, fontSize: '0.68rem' }} />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Connect an authorized repository to run automated SAST, SCA, SBOM, CBOM, and post-quantum readiness assessments.
          </Typography>
          <GitHubRepoScanPanel />
        </Stack>
      </GlassCard>
    </PageFrame>
  );
};

export default Settings;
