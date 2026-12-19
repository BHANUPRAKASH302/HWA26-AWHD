import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  ArrowForward,
  Category,
  CheckCircle,
  LinkOff,
  Lock,
  Search,
  Security,
  Shield,
  Warning,
} from '@mui/icons-material';
import { tokens } from '../../theme/tokens';
import PageFrame from '../../components/PageFrame';
import StatCard from '../../components/dashboard/StatCard';
import { EmptyState, GlassCard } from '../../components/ui';
import { MODULES, MODULE_CATEGORIES } from '../../config/modules';
import { useAuth } from '../../context/AuthContext';
import { isPaidEdition } from '../../config/editions';

const PlatformModules: React.FC = () => {
  const navigate = useNavigate();
  const { edition } = useAuth();
  const locked = !isPaidEdition(edition);

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'attention' | 'connected' | 'baseline'>('all');
  const [sortBy, setSortBy] = useState<'risk' | 'score' | 'findings' | 'name'>('risk');

  const kpis = useMemo(() => {
    const avgScore = Math.round(MODULES.reduce((acc, m) => acc + m.score, 0) / MODULES.length);
    const openFindings = MODULES.reduce(
      (acc, m) => acc + m.findings.filter((f) => f.status === 'open' || f.status === 'investigating').length,
      0
    );
    const liveConnectors = MODULES.filter((m) => m.connected).length;
    return { total: MODULES.length, avgScore, openFindings, liveConnectors };
  }, []);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MODULE_CATEGORIES.filter((cat) => selectedCategory === 'ALL' || cat === selectedCategory)
      .map((cat) => {
        const filtered = MODULES.filter((m) => {
          if (m.category !== cat) return false;
          if (statusFilter === 'attention' && m.score >= 75) return false;
          if (statusFilter === 'connected' && !m.connected) return false;
          if (statusFilter === 'baseline' && m.connected) return false;
          if (!q) return true;
          return (
            m.name.toLowerCase().includes(q) ||
            m.tagline.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q) ||
            m.category.toLowerCase().includes(q)
          );
        }).sort((a, b) => {
          if (sortBy === 'name') return a.name.localeCompare(b.name);
          if (sortBy === 'score') return b.score - a.score;
          if (sortBy === 'findings') {
            const fa = a.findings.filter((f) => f.status === 'open' || f.status === 'investigating').length;
            const fb = b.findings.filter((f) => f.status === 'open' || f.status === 'investigating').length;
            return fb - fa;
          }
          return a.score - b.score; // highest risk / lowest score first
        });
        return { category: cat, modules: filtered };
      })
      .filter((g) => g.modules.length > 0);
  }, [query, selectedCategory, statusFilter, sortBy]);

  return (
    <PageFrame
      eyebrow="Enterprise Security Suite"
      title="Security Modules"
      subtitle="18 domain-focused cryptographic, cloud, AI, identity, and DevSecOps security modules — inspect findings, run live assessments, and triage risks."
      badge={`${MODULES.length} modules`}
      action={
        <Button
          variant="contained"
          endIcon={<ArrowForward />}
          onClick={() => navigate(locked ? '/switcher' : '/modules/cloud-security')}
        >
          {locked ? 'Unlock Enterprise' : 'Launch Cloud Security'}
        </Button>
      }
    >
      {locked && (
        <Paper
          elevation={0}
          sx={{
            mb: 3,
            p: 2.25,
            borderRadius: 2.5,
            border: '1px solid rgba(212,175,55,0.38)',
            bgcolor: 'rgba(212,175,55,0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Lock sx={{ color: tokens.colors.gold[400] }} />
            <Typography variant="body2" color="text.secondary">
              You are viewing Community edition. Switch to Enterprise to interact with all 18 security modules.
            </Typography>
          </Stack>
          <Button size="small" variant="contained" onClick={() => navigate('/switcher')}>
            Switch Edition
          </Button>
        </Paper>
      )}

      {/* 1. Executive KPI Strip */}
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}>
          <StatCard label="Security Modules" value={kpis.total} icon={<Shield sx={{ fontSize: 20 }} />} accent={tokens.colors.rivicq[500]} delay={0} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Average Posture" value={`${kpis.avgScore}%`} icon={<CheckCircle sx={{ fontSize: 20 }} />} accent={tokens.colors.crypto.low} delay={1} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Open Module Findings" value={kpis.openFindings} icon={<Warning sx={{ fontSize: 20 }} />} accent={tokens.colors.crypto.critical} delay={2} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Live Connectors" value={`${kpis.liveConnectors} / ${kpis.total}`} icon={<Security sx={{ fontSize: 20 }} />} accent={tokens.colors.crypto.quantum} delay={3} />
        </Grid>
      </Grid>

      {/* 2. Search, Sort, Category & Status Filter Bar */}
      <GlassCard hover={false} padding={2.25} delay={0}>
        <Stack spacing={1.75}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
            <TextField
              size="small"
              placeholder="Search 18 security modules (e.g. AI Security, Quantum, Identity, DSPM, API)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search fontSize="small" />
                  </InputAdornment>
                ),
              }}
              sx={{ flex: 1, minWidth: 240 }}
            />

            <FormControl size="small" sx={{ minWidth: 195 }}>
              <Select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                sx={{ fontSize: '0.84rem', fontWeight: 600 }}
              >
                <MenuItem value="risk">Sort: Highest Risk First</MenuItem>
                <MenuItem value="score">Sort: Highest Score First</MenuItem>
                <MenuItem value="findings">Sort: Most Open Findings</MenuItem>
                <MenuItem value="name">Sort: A → Z</MenuItem>
              </Select>
            </FormControl>
          </Stack>

          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              Domain:
            </Typography>
            <Chip
              size="small"
              label={`All Categories (${MODULES.length})`}
              color={selectedCategory === 'ALL' ? 'primary' : 'default'}
              variant={selectedCategory === 'ALL' ? 'filled' : 'outlined'}
              onClick={() => setSelectedCategory('ALL')}
              sx={{ fontWeight: 600, cursor: 'pointer' }}
            />
            {MODULE_CATEGORIES.map((cat) => (
              <Chip
                key={cat}
                size="small"
                label={cat}
                color={selectedCategory === cat ? 'primary' : 'default'}
                variant={selectedCategory === cat ? 'filled' : 'outlined'}
                onClick={() => setSelectedCategory(cat)}
                sx={{ fontWeight: 600, cursor: 'pointer' }}
              />
            ))}
          </Stack>

          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              Status:
            </Typography>
            {([
              { id: 'all', label: 'All Statuses' },
              { id: 'attention', label: 'Needs Attention (<75%)' },
              { id: 'connected', label: 'Live Connectors' },
              { id: 'baseline', label: 'Baseline / Seeded' },
            ] as const).map((s) => (
              <Chip
                key={s.id}
                size="small"
                label={s.label}
                color={statusFilter === s.id ? 'secondary' : 'default'}
                variant={statusFilter === s.id ? 'filled' : 'outlined'}
                onClick={() => setStatusFilter(s.id)}
                sx={{ fontWeight: 600, fontSize: '0.72rem', cursor: 'pointer' }}
              />
            ))}
          </Stack>
        </Stack>
      </GlassCard>

      {/* 3. Categorized Interactive Module Cards */}
      {grouped.length === 0 ? (
        <Box sx={{ mt: 3 }}>
          <EmptyState
            icon={<Category />}
            title="No security modules match your filters"
            description="Try clearing your search or switching back to All Categories."
            action={{ label: 'Reset Filters', onClick: () => { setQuery(''); setSelectedCategory('ALL'); setStatusFilter('all'); } }}
          />
        </Box>
      ) : (
        <Box sx={{ mt: 3 }}>
          {grouped.map(({ category, modules }) => (
            <Box key={category} sx={{ mb: 4 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                <Category sx={{ fontSize: 20, color: 'primary.main' }} />
                <Typography variant="h6" fontWeight={800}>
                  {category}
                </Typography>
                <Chip size="small" label={`${modules.length} module${modules.length === 1 ? '' : 's'}`} variant="outlined" sx={{ fontWeight: 700 }} />
              </Stack>

              <Grid container spacing={2.5}>
                {modules.map((m, idx) => {
                  const Icon = m.icon;
                  const scoreColor =
                    m.score >= 80
                      ? tokens.colors.crypto.low
                      : m.score >= 65
                      ? tokens.colors.crypto.high
                      : tokens.colors.crypto.critical;
                  const openCount = m.findings.filter((f) => f.status === 'open' || f.status === 'investigating').length;
                  const criticalCount = m.findings.filter((f) => f.severity === 'critical' && f.status !== 'mitigated').length;

                  return (
                    <Grid item xs={12} sm={6} lg={4} key={m.id}>
                      <GlassCard glow={m.color} delay={idx % 6}>
                        <Stack
                          spacing={1.5}
                          sx={{ height: '100%', cursor: locked ? 'not-allowed' : 'pointer' }}
                          onClick={() => !locked && navigate(`/modules/${m.id}`)}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Avatar sx={{ bgcolor: `${m.color}20`, color: m.color, width: 42, height: 42 }}>
                              <Icon fontSize="small" />
                            </Avatar>
                            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                              <Typography variant="subtitle1" fontWeight={800} noWrap>
                                {m.name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap display="block">
                                {m.tagline}
                              </Typography>
                            </Box>
                            <Chip
                              size="small"
                              label={`${m.score}%`}
                              sx={{ bgcolor: `${scoreColor}20`, color: scoreColor, fontWeight: 800 }}
                            />
                          </Box>

                          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.58, flexGrow: 1 }}>
                            {m.description.length > 120 ? `${m.description.slice(0, 120)}…` : m.description}
                          </Typography>

                          <Box>
                            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                                Control Coverage
                              </Typography>
                              <Typography variant="caption" fontWeight={700} sx={{ color: scoreColor }}>
                                {m.score}%
                              </Typography>
                            </Stack>
                            <LinearProgress
                              variant="determinate"
                              value={m.score}
                              sx={{
                                height: 6,
                                borderRadius: 3,
                                bgcolor: 'action.hover',
                                '& .MuiLinearProgress-bar': { bgcolor: scoreColor, borderRadius: 3 },
                              }}
                            />
                          </Box>

                          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center" justifyContent="space-between" sx={{ pt: 0.5 }}>
                            <Stack direction="row" spacing={0.65} flexWrap="wrap" useFlexGap>
                              <Chip
                                size="small"
                                label={`${openCount} open`}
                                sx={{ color: tokens.colors.crypto.high, bgcolor: `${tokens.colors.crypto.high}18`, fontWeight: 700, fontSize: '0.68rem' }}
                              />
                              {criticalCount > 0 && (
                                <Chip
                                  size="small"
                                  label={`${criticalCount} critical`}
                                  color="error"
                                  sx={{ fontWeight: 700, fontSize: '0.68rem' }}
                                />
                              )}
                              {m.connected ? (
                                <Chip size="small" label="Live" color="success" sx={{ fontWeight: 700, fontSize: '0.68rem' }} />
                              ) : (
                                <Chip size="small" icon={<LinkOff sx={{ fontSize: 12 }} />} label="Baseline" variant="outlined" sx={{ fontSize: '0.68rem' }} />
                              )}
                            </Stack>

                            <Button
                              size="small"
                              variant="outlined"
                              endIcon={<ArrowForward sx={{ fontSize: 14 }} />}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!locked) navigate(`/modules/${m.id}`);
                              }}
                              sx={{ textTransform: 'none', fontWeight: 700 }}
                            >
                              Open
                            </Button>
                          </Stack>
                        </Stack>
                      </GlassCard>
                    </Grid>
                  );
                })}
              </Grid>
            </Box>
          ))}
        </Box>
      )}
    </PageFrame>
  );
};

export default PlatformModules;
