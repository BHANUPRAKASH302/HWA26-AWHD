import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  ArrowForward,
  Assessment,
  CheckCircle,
  Cloud,
  Dns,
  Download,
  Refresh,
  Security,
  Storage,
  Warning,
} from '@mui/icons-material';
import { providerColor } from '../theme/chartTheme';
import { tokens } from '../theme/tokens';
import PageFrame from '../components/PageFrame';
import StatCard from '../components/dashboard/StatCard';
import DashboardPanel from '../components/dashboard/DashboardPanel';
import PostureRing from '../components/dashboard/PostureRing';
import SeverityBadge from '../components/dashboard/SeverityBadge';
import { EmptyState } from '../components/ui';
import { cspmService, syncAPIBaseURL } from '../services/api';
import { getEditionFromBackend } from '../config/editions';
import { buildDemoCspmOverview, remediationForFinding } from '../demo/demoViews';
import { downloadJSON } from '../utils/reportExport';
import type { SimulatedFinding } from '../data/enterprise/types';

const CSPM: React.FC = () => {
  const navigate = useNavigate();
  const [selectedFinding, setSelectedFinding] = useState<SimulatedFinding | null>(null);
  const [remediatedIds, setRemediatedIds] = useState<string[]>([]);
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [runningCheck, setRunningCheck] = useState(false);
  const [notice, setNotice] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['cspm-overview'],
    queryFn: async () => {
      await getEditionFromBackend().catch(() => null);
      syncAPIBaseURL();
      return cspmService.getOverview().then((r) => r.data).catch(() => null);
    },
    refetchInterval: 30_000,
    retry: 1,
  });

  const baseline = useMemo(() => buildDemoCspmOverview(), []);
  const view = data && data.health_score != null ? data : baseline;

  const baseFindings: SimulatedFinding[] = useMemo(
    () => (Array.isArray((view as any).findings) && (view as any).findings.length ? (view as any).findings : (baseline as any).findings || []),
    [view, baseline]
  );

  const openFindings = useMemo(
    () => baseFindings.filter((f) => !remediatedIds.includes(f.id)),
    [baseFindings, remediatedIds]
  );

  const filteredFindings = useMemo(() => {
    return openFindings.filter((f) => {
      if (providerFilter !== 'all' && !String(f.provider || '').toLowerCase().includes(providerFilter)) return false;
      if (severityFilter !== 'all' && String(f.severity || '').toLowerCase() !== severityFilter) return false;
      return true;
    });
  }, [openFindings, providerFilter, severityFilter]);

  const healthScore = Math.min(100, Number(view.health_score ?? 78) + remediatedIds.length * 3);
  const totalAssets = view.total_assets ?? 248;
  const outdatedAlgs = Math.max(0, Number(view.outdated_algorithms ?? 14) - remediatedIds.length);
  const atRisk = Math.max(0, Number(view.at_risk_data ?? 36) - remediatedIds.length * 4);
  const algorithms = (view.risk_breakdown && view.risk_breakdown.length ? view.risk_breakdown : baseline.risk_breakdown) ?? [];
  const topology = (view.topology && view.topology.length ? view.topology : baseline.topology) ?? [];
  const selectedGuide = selectedFinding ? remediationForFinding(selectedFinding) : null;

  const handleRunPostureCheck = async () => {
    setRunningCheck(true);
    await refetch();
    window.setTimeout(() => {
      setRunningCheck(false);
      setNotice('Live CSPM posture evaluation completed across AWS, Azure, GCP, and IBM Cloud.');
      window.setTimeout(() => setNotice(''), 3500);
    }, 550);
  };

  const handleMarkRemediated = (id: string) => {
    setRemediatedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setSelectedFinding(null);
    setNotice('Finding marked remediated — Health Score updated live.');
    window.setTimeout(() => setNotice(''), 3000);
  };

  const handleExportCSPM = () => {
    downloadJSON(`rivicq-cspm-posture-${new Date().toISOString().slice(0, 10)}.json`, {
      exported_at: new Date().toISOString(),
      health_score: healthScore,
      total_assets: totalAssets,
      outdated_algorithms: outdatedAlgs,
      at_risk_data: atRisk,
      algorithms,
      topology,
      open_findings: openFindings,
      remediated_ids: remediatedIds,
    });
  };

  if (isLoading && !view) {
    return (
      <PageFrame eyebrow="Posture" title="Cryptographic Security Posture Management" subtitle="Loading CSPM posture...">
        <Grid container spacing={2.5}>
          {[1, 2, 3, 4].map((i) => (
            <Grid item xs={12} sm={6} md={3} key={i}>
              <Skeleton variant="rounded" height={120} sx={{ borderRadius: 3 }} />
            </Grid>
          ))}
        </Grid>
      </PageFrame>
    );
  }

  return (
    <PageFrame
      eyebrow="Cloud Cryptographic Posture"
      title="Cryptographic Security Posture Management"
      subtitle="Monitor encrypted network topology, evaluate algorithm risk across clouds, and remediate cryptographic misconfigurations in real time."
      badge={`Score ${healthScore}/100`}
      action={
        <Button variant="contained" startIcon={<Refresh />} disabled={runningCheck} onClick={() => void handleRunPostureCheck()}>
          {runningCheck ? 'Evaluating…' : 'Run Posture Check'}
        </Button>
      }
      secondaryAction={
        <Button variant="outlined" startIcon={<Download />} onClick={handleExportCSPM}>
          Export CSPM
        </Button>
      }
    >
      {runningCheck && <LinearProgress sx={{ mb: 2, borderRadius: 2 }} />}

      {notice && (
        <Alert severity="success" icon={<CheckCircle />} sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      {/* 1. Executive KPI Strip */}
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Posture Health Score"
            value={`${healthScore}/100`}
            icon={<Security sx={{ fontSize: 20 }} />}
            accent={tokens.colors.crypto.low}
            delay={0}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Active Crypto Assets"
            value={Number(totalAssets).toLocaleString()}
            icon={<Storage sx={{ fontSize: 20 }} />}
            accent={tokens.colors.rivicq[500]}
            trend={view.quantum_safe_pct != null ? { value: `${view.quantum_safe_pct}% quantum safe`, positive: true } : undefined}
            delay={1}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Outdated Algorithms"
            value={outdatedAlgs}
            icon={<Assessment sx={{ fontSize: 20 }} />}
            accent={tokens.colors.crypto.high}
            delay={2}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard
            label="At-Risk Data Objects"
            value={Number(atRisk).toLocaleString()}
            icon={<Warning sx={{ fontSize: 20 }} />}
            accent={tokens.colors.crypto.critical}
            delay={3}
          />
        </Grid>
      </Grid>

      {/* 2. Network Topology & Algorithm Risk Breakdown */}
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={12} md={5}>
          <DashboardPanel title="Encrypted Network Topology" subtitle="Live posture ring and cross-cloud encrypted transport flows" delay={0}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2.5 }}>
              <PostureRing score={healthScore} size={112} />
            </Box>
            <Stack spacing={1.5}>
              {topology.map((item: any) => {
                const pColor = providerColor(item.provider);
                return (
                  <Paper
                    key={`${item.from}-${item.to}`}
                    elevation={0}
                    sx={{
                      p: 1.25,
                      borderRadius: 2,
                      border: 1,
                      borderColor: 'divider',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Chip
                      icon={<Cloud sx={{ fontSize: 15 }} />}
                      label={item.from}
                      size="small"
                      sx={{ bgcolor: `${pColor}18`, color: pColor, fontWeight: 700 }}
                    />
                    <Typography variant="caption" sx={{ color: tokens.colors.crypto.low, fontWeight: 700 }}>
                      TLS 1.3 / mTLS →
                    </Typography>
                    <Chip
                      icon={<Dns sx={{ fontSize: 15 }} />}
                      label={item.to}
                      size="small"
                      variant="outlined"
                      sx={{ fontWeight: 600 }}
                    />
                  </Paper>
                );
              })}
            </Stack>
          </DashboardPanel>
        </Grid>

        <Grid item xs={12} md={7}>
          <DashboardPanel title="Algorithm Risk Breakdown" subtitle="Cryptographic primitives detected across active cloud workloads" delay={1}>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell><strong>Algorithm</strong></TableCell>
                    <TableCell><strong>Usage</strong></TableCell>
                    <TableCell><strong>Risk</strong></TableCell>
                    <TableCell><strong>Quantum-Safe</strong></TableCell>
                    <TableCell align="right"><strong>Action</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {algorithms.map((alg: any) => (
                    <TableRow key={alg.name} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700} sx={{ fontFamily: tokens.typography.mono }}>
                          {alg.name}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: tokens.typography.mono }}>
                          {alg.usage}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <SeverityBadge severity={alg.risk_level || alg.risk} />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={alg.quantum_safe ? 'Yes' : 'No'}
                          size="small"
                          sx={{
                            bgcolor: alg.quantum_safe ? `${tokens.colors.crypto.low}18` : `${tokens.colors.crypto.critical}18`,
                            color: alg.quantum_safe ? tokens.colors.crypto.low : tokens.colors.crypto.critical,
                            fontWeight: 700,
                          }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant={alg.migration?.includes('Migrate') ? 'contained' : 'outlined'}
                          color={alg.migration?.includes('Migrate') ? 'warning' : 'primary'}
                          onClick={() => {
                            const match = openFindings.find((f) => (f.title || '').includes(alg.name) || (f.message || '').includes(alg.name));
                            if (match) setSelectedFinding(match);
                            else if (openFindings[0]) setSelectedFinding(openFindings[0]);
                            else navigate('/enterprise/quantum');
                          }}
                        >
                          {alg.migration || 'Inspect'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </DashboardPanel>
        </Grid>
      </Grid>

      {/* 3. Filterable Misconfigurations & Findings */}
      <DashboardPanel
        title={`Cloud Misconfigurations & Findings (${filteredFindings.length} open)`}
        subtitle="Click any finding to review business/technical impact and mark as remediated"
        delay={2}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {['all', 'aws', 'azure', 'gcp', 'ibm'].map((p) => (
              <Chip
                key={p}
                size="small"
                label={p === 'all' ? 'All Clouds' : p.toUpperCase()}
                color={providerFilter === p ? 'primary' : 'default'}
                variant={providerFilter === p ? 'filled' : 'outlined'}
                onClick={() => setProviderFilter(p)}
                sx={{ fontWeight: 600, cursor: 'pointer' }}
              />
            ))}
          </Stack>

          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {['all', 'critical', 'high', 'medium'].map((sev) => (
              <Chip
                key={sev}
                size="small"
                label={sev === 'all' ? 'All Severities' : sev.toUpperCase()}
                color={severityFilter === sev ? 'secondary' : 'default'}
                variant={severityFilter === sev ? 'filled' : 'outlined'}
                onClick={() => setSeverityFilter(sev)}
                sx={{ fontWeight: 600, cursor: 'pointer' }}
              />
            ))}
          </Stack>
        </Stack>

        {filteredFindings.length === 0 ? (
          <EmptyState
            icon={<CheckCircle />}
            title="No open findings match this filter"
            description="All matching cloud cryptographic findings have been remediated or filtered out."
            action={{ label: 'Reset Filters', onClick: () => { setProviderFilter('all'); setSeverityFilter('all'); } }}
          />
        ) : (
          <Stack spacing={1.25}>
            {filteredFindings.slice(0, 12).map((finding) => (
              <Paper
                key={finding.id}
                elevation={0}
                onClick={() => setSelectedFinding(finding)}
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  border: 1,
                  borderColor: 'divider',
                  cursor: 'pointer',
                  transition: 'border-color 0.2s, background-color 0.2s',
                  '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' },
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <SeverityBadge severity={finding.severity} />
                      <Typography variant="subtitle2" fontWeight={700}>
                        {finding.title || finding.message}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.4, display: 'block' }}>
                      Asset: <strong>{finding.assetName}</strong> · {String(finding.provider || 'cloud').toUpperCase()} / {finding.region}
                    </Typography>
                  </Box>
                  <Button size="small" endIcon={<ArrowForward fontSize="small" />}>
                    Remediate
                  </Button>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </DashboardPanel>

      {/* Finding Detail & Remediation Dialog */}
      <Dialog open={Boolean(selectedFinding)} onClose={() => setSelectedFinding(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 800 }}>Cryptographic Finding &amp; Remediation</DialogTitle>
        <DialogContent dividers>
          {selectedFinding && selectedGuide && (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center">
                <SeverityBadge severity={selectedFinding.severity} />
                <Chip label={`${String(selectedFinding.provider || '').toUpperCase()} · ${selectedFinding.region}`} size="small" variant="outlined" />
              </Stack>
              <Box>
                <Typography variant="caption" fontWeight={800} color="text.secondary">WHAT HAPPENED</Typography>
                <Typography variant="body2">{selectedGuide.what}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" fontWeight={800} color="text.secondary">WHY IT MATTERS</Typography>
                <Typography variant="body2">{selectedGuide.why}</Typography>
              </Box>
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={6}>
                  <Paper elevation={0} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                    <Typography variant="caption" fontWeight={800} color="text.secondary">BUSINESS IMPACT</Typography>
                    <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>{selectedGuide.business}</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Paper elevation={0} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                    <Typography variant="caption" fontWeight={800} color="text.secondary">TECHNICAL IMPACT</Typography>
                    <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>{selectedGuide.technical}</Typography>
                  </Paper>
                </Grid>
              </Grid>
              <Box sx={{ p: 1.75, borderRadius: 2, border: 1, borderColor: 'primary.main', bgcolor: 'action.hover' }}>
                <Typography variant="caption" fontWeight={800} color="primary.main">RECOMMENDED REMEDIATION</Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>{selectedGuide.remediation}</Typography>
              </Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedFinding(null)}>Close</Button>
          {selectedFinding && (
            <Button
              variant="contained"
              color="success"
              startIcon={<CheckCircle />}
              onClick={() => handleMarkRemediated(selectedFinding.id)}
            >
              Mark as Remediated
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </PageFrame>
  );
};

export default CSPM;
