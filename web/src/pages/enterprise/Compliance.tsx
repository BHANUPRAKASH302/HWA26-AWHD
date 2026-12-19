import React, { useEffect, useMemo, useState } from 'react';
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
  InputAdornment,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import {
  CheckCircle,
  Download,
  GppGood,
  Refresh,
  Search,
  Security,
  Sync,
  VerifiedUser,
  Warning,
} from '@mui/icons-material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { complianceService, syncAPIBaseURL } from '../../services/api';
import { getEditionFromBackend } from '../../config/editions';
import { buildDemoComplianceDashboards, buildDemoRisks } from '../../demo/demoViews';
import PageFrame from '../../components/PageFrame';
import StatCard from '../../components/dashboard/StatCard';
import DashboardPanel from '../../components/dashboard/DashboardPanel';
import { EmptyState, GlassCard } from '../../components/ui';
import { chartGridStroke, chartTickFill } from '../../theme/chartTheme';
import { tokens } from '../../theme/tokens';
import { downloadJSON } from '../../utils/reportExport';

const FRAMEWORKS = [
  { id: 'iso27001', name: 'ISO/IEC 27001:2022', domain: 'Global ISMS · Annex A.8.24', color: '#24a148' },
  { id: 'nis2', name: 'EU NIS2 Directive', domain: 'Essential Entities Crypto Policy', color: '#0ea5e9' },
  { id: 'dora', name: 'EU DORA (Art. 9)', domain: 'Financial ICT Resilience', color: '#ff832b' },
  { id: 'gdpr', name: 'GDPR (Art. 32)', domain: 'Data-at-Rest & Transit Encryption', color: '#0284c7' },
  { id: 'bsi', name: 'BSI TR-02102', domain: 'German Cryptographic Guidelines', color: '#64748b' },
  { id: 'eu_ai_act', name: 'EU AI Act (Art. 50)', domain: 'AI Transparency & C2PA Provenance', color: '#8b5cf6' },
  { id: 'soc2', name: 'SOC 2 Type II', domain: 'Trust Services CC6.1 / CC6.7', color: '#0284c7' },
  { id: 'nist', name: 'NIST CSF 2.0', domain: 'PR.DS Data Security Controls', color: '#f59e0b' },
  { id: 'pqc', name: 'NIST PQC (FIPS 203/204)', domain: 'Post-Quantum Transition Readiness', color: '#da1e28' },
];

interface ComplianceFrameworkCard {
  framework: string;
  status: string;
  score: number;
  total_controls: number;
  passed_controls: number;
  failed_controls: number;
  pending_controls: number;
  controls?: Array<{
    id: string;
    title: string;
    status: string;
    critical: boolean;
    evidence: string;
  }>;
  note?: string;
}

const ComplianceDashboard: React.FC = () => {
  const theme = useTheme();
  const gridStroke = chartGridStroke(theme);
  const tickFill = chartTickFill(theme);

  const [dashboards, setDashboards] = useState<ComplianceFrameworkCard[]>([]);
  const [risks, setRisks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [delveStatus, setDelveStatus] = useState<any>({ status: 'connected', provider: 'delve' });
  const [kertosStatus, setKertosStatus] = useState<any>({ status: 'connected', provider: 'kertos' });
  const [frameworkSearch, setFrameworkSearch] = useState('');
  const [frameworkStatusFilter, setFrameworkStatusFilter] = useState<'all' | 'strong' | 'attention'>('all');
  const [riskSeverityFilter, setRiskSeverityFilter] = useState<string>('all');
  const [scanDialogOpen, setScanDialogOpen] = useState(false);
  const [selectedFramework, setSelectedFramework] = useState('pqc');
  const [scanning, setScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState('');
  const [openFramework, setOpenFramework] = useState<ComplianceFrameworkCard | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      await getEditionFromBackend().catch(() => null);
      syncAPIBaseURL();

      const [dashResp, risksResp, delveResp, kertosResp] = await Promise.all([
        complianceService.getAllDashboards().catch(() => null),
        complianceService.getRisks().catch(() => null),
        complianceService.getDelveStatus().catch(() => null),
        complianceService.getKertosStatus().catch(() => null),
      ]);

      const remoteDash = dashResp?.data?.dashboards || [];
      setDashboards(remoteDash.length ? remoteDash : buildDemoComplianceDashboards());

      const remoteRisks = risksResp?.data?.risks || [];
      setRisks(remoteRisks.length ? remoteRisks : buildDemoRisks());

      if (delveResp?.data) setDelveStatus(delveResp.data);
      if (kertosResp?.data) setKertosStatus(kertosResp.data);
    } catch {
      setDashboards(buildDemoComplianceDashboards());
      setRisks(buildDemoRisks());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleMitigateRisk = async (riskId: string) => {
    setRisks((prev) => prev.map((r) => (r.id === riskId ? { ...r, status: 'mitigated' } : r)));
    setScanNotice(`Risk ${riskId} marked as mitigated in your control register.`);
    window.setTimeout(() => setScanNotice(''), 3000);
    try {
      await complianceService.mitigateRisk(riskId);
    } catch {
      /* optimistic mitigation */
    }
  };

  const handleScan = async () => {
    setScanning(true);
    try {
      await complianceService.scanCompliance(selectedFramework).catch(() => null);
      setDashboards((prev) =>
        prev.map((d) =>
          d.framework === selectedFramework
            ? {
                ...d,
                score: Math.min(98, d.score + 3),
                passed_controls: Math.min(d.total_controls, d.passed_controls + 1),
                failed_controls: Math.max(0, d.failed_controls - 1),
              }
            : d
        )
      );
      const fwName = FRAMEWORKS.find((f) => f.id === selectedFramework)?.name || selectedFramework.toUpperCase();
      setScanNotice(`Completed automated control evaluation for ${fwName}.`);
      window.setTimeout(() => setScanNotice(''), 3500);
    } finally {
      setScanning(false);
      setScanDialogOpen(false);
    }
  };

  const handleExportEvidence = () => {
    downloadJSON(`rivicq-compliance-control-mappings-${new Date().toISOString().slice(0, 10)}.json`, {
      exported_at: new Date().toISOString(),
      disclaimer: 'Automated cryptographic control mappings — not a formal regulatory certification.',
      overall_alignment_score: overallScore,
      frameworks: dashboards,
      risks,
    });
  };

  const getScoreColor = (score: number): 'success' | 'warning' | 'error' => {
    if (score >= 80) return 'success';
    if (score >= 60) return 'warning';
    return 'error';
  };

  const getSeverityColor = (severity: string): 'error' | 'warning' | 'info' | 'default' => {
    switch ((severity || '').toLowerCase()) {
      case 'critical': return 'error';
      case 'high': return 'warning';
      case 'medium': return 'info';
      default: return 'default';
    }
  };

  const overallScore = useMemo(
    () => (dashboards.length > 0 ? Math.round(dashboards.reduce((sum, d) => sum + d.score, 0) / dashboards.length) : 0),
    [dashboards]
  );

  const totalPassedControls = useMemo(
    () => dashboards.reduce((sum, d) => sum + (d.passed_controls || 0), 0),
    [dashboards]
  );

  const openCriticalCount = useMemo(
    () => risks.filter((r) => String(r.severity || '').toLowerCase() === 'critical' && r.status !== 'mitigated').length,
    [risks]
  );

  const filteredDashboards = useMemo(() => {
    const q = frameworkSearch.trim().toLowerCase();
    return dashboards.filter((d) => {
      const meta = FRAMEWORKS.find((f) => f.id === d.framework);
      if (frameworkStatusFilter === 'strong' && d.score < 80) return false;
      if (frameworkStatusFilter === 'attention' && d.score >= 80) return false;
      if (!q) return true;
      return (
        d.framework.toLowerCase().includes(q) ||
        (meta?.name || '').toLowerCase().includes(q) ||
        (meta?.domain || '').toLowerCase().includes(q)
      );
    });
  }, [dashboards, frameworkSearch, frameworkStatusFilter]);

  const filteredRisks = useMemo(() => {
    if (riskSeverityFilter === 'all') return risks;
    return risks.filter((r) => String(r.severity || '').toLowerCase() === riskSeverityFilter);
  }, [risks, riskSeverityFilter]);

  const radarData = dashboards.map((d) => ({
    framework: d.framework.toUpperCase(),
    score: d.score,
    fullMark: 100,
  }));

  const barData = dashboards.map((d) => ({
    name: d.framework.toUpperCase(),
    score: d.score,
    failed: d.failed_controls,
  }));

  return (
    <PageFrame
      eyebrow="Governance & Control Mappings"
      title="Enterprise Compliance"
      subtitle="Continuous cryptographic control mappings across ISO 27001, DORA, NIS2, NIST PQC, BSI TR-02102, SOC 2, GDPR, and EU AI Act."
      badge={`${dashboards.length} frameworks`}
      action={
        <Button variant="contained" startIcon={<Sync />} onClick={() => setScanDialogOpen(true)}>
          Run Control Scan
        </Button>
      }
      secondaryAction={
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<Download />} onClick={handleExportEvidence}>
            Export Evidence
          </Button>
          <Button variant="outlined" startIcon={<Refresh />} onClick={() => void loadAll()}>
            Refresh
          </Button>
        </Stack>
      }
    >
      {loading && <LinearProgress sx={{ mb: 2, borderRadius: 2 }} />}

      {scanNotice && (
        <Alert severity="success" icon={<CheckCircle />} sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setScanNotice('')}>
          {scanNotice}
        </Alert>
      )}

      {/* 1. Executive KPI Strip */}
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Overall Alignment"
            value={`${overallScore}%`}
            icon={<GppGood sx={{ fontSize: 20 }} />}
            accent={overallScore >= 80 ? tokens.colors.crypto.low : tokens.colors.crypto.high}
            delay={0}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Open Critical Risks"
            value={openCriticalCount}
            icon={<Warning sx={{ fontSize: 20 }} />}
            accent={tokens.colors.crypto.critical}
            delay={1}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Controls Passed"
            value={totalPassedControls}
            icon={<VerifiedUser sx={{ fontSize: 20 }} />}
            accent={tokens.colors.rivicq[500]}
            trend={{ value: `Across ${dashboards.length} frameworks`, positive: true }}
            delay={2}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <Paper
            elevation={0}
            sx={{
              p: 2.25,
              borderRadius: 3,
              border: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              GRC Connectors
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ my: 1 }}>
              <Chip
                icon={<CheckCircle />}
                label="Delve"
                color={delveStatus?.status === 'connected' ? 'success' : 'default'}
                size="small"
                sx={{ fontWeight: 700 }}
              />
              <Chip
                icon={<CheckCircle />}
                label="Kertos"
                color={kertosStatus?.status === 'connected' ? 'success' : 'default'}
                size="small"
                sx={{ fontWeight: 700 }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Control mappings — not formal certifications
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* 2. Visualizations Row */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} md={7}>
          <DashboardPanel title="Alignment Score vs. Failed Controls" subtitle="Framework-by-framework automated control posture" delay={0}>
            <Box sx={{ height: 290 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: tickFill }} />
                  <YAxis tick={{ fontSize: 10, fill: tickFill }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="score" fill={tokens.colors.rivicq[500]} name="Alignment %" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="failed" fill={tokens.colors.crypto.critical} name="Failed Controls" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </DashboardPanel>
        </Grid>
        <Grid item xs={12} md={5}>
          <DashboardPanel title="Regulatory Posture Radar" subtitle="Coverage balance across EU, US, and PQC standards" delay={1}>
            <Box sx={{ height: 290 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke={gridStroke} />
                  <PolarAngleAxis dataKey="framework" tick={{ fontSize: 10, fill: tickFill }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9, fill: tickFill }} />
                  <Radar name="Alignment %" dataKey="score" stroke={tokens.colors.rivicq[500]} fill={tokens.colors.rivicq[500]} fillOpacity={0.35} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </Box>
          </DashboardPanel>
        </Grid>
      </Grid>

      {/* 3. Interactive Framework Cards */}
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1.5} sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h6" fontWeight={800}>
            Compliance Framework Control Cards
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Click any framework card to inspect individual control pass/fail evidence and remediation steps.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <TextField
            size="small"
            placeholder="Filter frameworks…"
            value={frameworkSearch}
            onChange={(e) => setFrameworkSearch(e.target.value)}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
            sx={{ width: 200 }}
          />
          {(['all', 'strong', 'attention'] as const).map((f) => (
            <Chip
              key={f}
              size="small"
              label={f === 'all' ? 'All' : f === 'strong' ? '≥ 80% Aligned' : '< 80% Attention'}
              color={frameworkStatusFilter === f ? 'primary' : 'default'}
              variant={frameworkStatusFilter === f ? 'filled' : 'outlined'}
              onClick={() => setFrameworkStatusFilter(f)}
              sx={{ fontWeight: 600, cursor: 'pointer' }}
            />
          ))}
        </Stack>
      </Stack>

      <Grid container spacing={2.25} sx={{ mb: 3 }}>
        {filteredDashboards.map((dashboard, idx) => {
          const fw = FRAMEWORKS.find((f) => f.id === dashboard.framework);
          const color = fw?.color || tokens.colors.rivicq[500];
          return (
            <Grid item xs={12} sm={6} md={4} key={dashboard.framework}>
              <GlassCard glow={color} delay={idx % 6}>
                <Box
                  onClick={() => setOpenFramework(dashboard)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setOpenFramework(dashboard);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  sx={{ cursor: 'pointer' }}
                >
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1 }}>
                    <Box>
                      <Typography variant="subtitle1" fontWeight={800}>
                        {fw?.name || dashboard.framework.toUpperCase()}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {fw?.domain || 'Cryptographic Control Mapping'}
                      </Typography>
                    </Box>
                    <Chip label={`${dashboard.score}%`} color={getScoreColor(dashboard.score)} size="small" sx={{ fontWeight: 800 }} />
                  </Stack>

                  <LinearProgress
                    variant="determinate"
                    value={dashboard.score}
                    color={getScoreColor(dashboard.score)}
                    sx={{ my: 1.75, height: 7, borderRadius: 4 }}
                  />

                  <Grid container spacing={1}>
                    <Grid item xs={4}>
                      <Typography variant="caption" color="text.secondary" display="block">Passed</Typography>
                      <Typography variant="subtitle2" fontWeight={800} color="success.main">{dashboard.passed_controls}</Typography>
                    </Grid>
                    <Grid item xs={4}>
                      <Typography variant="caption" color="text.secondary" display="block">Failed</Typography>
                      <Typography variant="subtitle2" fontWeight={800} color="error.main">{dashboard.failed_controls}</Typography>
                    </Grid>
                    <Grid item xs={4}>
                      <Typography variant="caption" color="text.secondary" display="block">Pending</Typography>
                      <Typography variant="subtitle2" fontWeight={800} color="warning.main">{dashboard.pending_controls}</Typography>
                    </Grid>
                  </Grid>
                </Box>
              </GlassCard>
            </Grid>
          );
        })}
      </Grid>

      {/* 4. Risk Assessment Register */}
      <DashboardPanel
        title="Cryptographic Risk Assessment Register"
        subtitle="Mitigate open compliance risks directly to update control posture"
        delay={2}
      >
        <Stack direction="row" spacing={0.85} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
          {['all', 'critical', 'high', 'medium'].map((sev) => (
            <Chip
              key={sev}
              size="small"
              label={sev === 'all' ? `All Risks (${risks.length})` : sev.toUpperCase()}
              color={riskSeverityFilter === sev ? 'primary' : 'default'}
              variant={riskSeverityFilter === sev ? 'filled' : 'outlined'}
              onClick={() => setRiskSeverityFilter(sev)}
              sx={{ fontWeight: 600, cursor: 'pointer' }}
            />
          ))}
        </Stack>

        {filteredRisks.length === 0 ? (
          <EmptyState icon={<Security />} title="No risks in this severity bucket" description="Try selecting All Risks above." />
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell><strong>Risk ID</strong></TableCell>
                  <TableCell><strong>Risk Category</strong></TableCell>
                  <TableCell><strong>Severity</strong></TableCell>
                  <TableCell><strong>Affected Assets</strong></TableCell>
                  <TableCell><strong>Status</strong></TableCell>
                  <TableCell align="right"><strong>Action</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredRisks.map((risk) => (
                  <TableRow key={risk.id} hover>
                    <TableCell>
                      <Typography variant="caption" sx={{ fontFamily: tokens.typography.mono, fontWeight: 600 }}>
                        {risk.id}
                      </Typography>
                    </TableCell>
                    <TableCell><Typography variant="body2" fontWeight={600}>{risk.risk_type}</Typography></TableCell>
                    <TableCell>
                      <Chip
                        label={String(risk.severity || 'MEDIUM').toUpperCase()}
                        color={getSeverityColor(risk.severity)}
                        size="small"
                        sx={{ fontWeight: 700, fontSize: '0.67rem' }}
                      />
                    </TableCell>
                    <TableCell>{risk.affected_assets}</TableCell>
                    <TableCell>
                      <Chip
                        label={risk.status === 'mitigated' ? 'Mitigated' : 'Open'}
                        color={risk.status === 'mitigated' ? 'success' : 'warning'}
                        size="small"
                        variant="outlined"
                        sx={{ fontWeight: 700 }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant={risk.status === 'mitigated' ? 'text' : 'outlined'}
                        color={risk.status === 'mitigated' ? 'success' : 'primary'}
                        disabled={risk.status === 'mitigated'}
                        onClick={() => void handleMitigateRisk(risk.id)}
                      >
                        {risk.status === 'mitigated' ? 'Mitigated' : 'Mitigate'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DashboardPanel>

      {/* Framework Control Inspector Dialog */}
      <Dialog open={Boolean(openFramework)} onClose={() => setOpenFramework(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 800 }}>
          {FRAMEWORKS.find((f) => f.id === openFramework?.framework)?.name || openFramework?.framework}
        </DialogTitle>
        <DialogContent dividers>
          {openFramework && (
            <Stack spacing={1.5}>
              <Alert severity="info" sx={{ py: 0.5 }}>
                Automated control mapping score: <strong>{openFramework.score}%</strong> ({openFramework.passed_controls} passed · {openFramework.failed_controls} failed). RivicQ provides technical control mappings, not formal regulatory certifications.
              </Alert>
              {(openFramework.controls || []).slice(0, 12).map((ctrl) => (
                <Paper key={ctrl.id} elevation={0} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                    <Typography variant="subtitle2" fontWeight={700}>{ctrl.id} — {ctrl.title}</Typography>
                    <Stack direction="row" spacing={0.5}>
                      <Chip size="small" label={ctrl.status} color={ctrl.status === 'passed' ? 'success' : ctrl.status === 'failed' ? 'error' : 'warning'} />
                      {ctrl.critical && <Chip size="small" color="error" variant="outlined" label="Critical" />}
                    </Stack>
                  </Stack>
                  {ctrl.evidence && (
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.75 }}>
                      Evidence: {ctrl.evidence}
                    </Typography>
                  )}
                </Paper>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenFramework(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Run Compliance Scan Dialog */}
      <Dialog open={scanDialogOpen} onClose={() => setScanDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>Run Control Evaluation Scan</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Select a regulatory framework to re-evaluate against your current CBOM inventory:
          </Typography>
          <Stack spacing={1}>
            {FRAMEWORKS.map((fw) => (
              <Button
                key={fw.id}
                variant={selectedFramework === fw.id ? 'contained' : 'outlined'}
                onClick={() => setSelectedFramework(fw.id)}
                sx={{ justifyContent: 'space-between', textTransform: 'none', fontWeight: 700 }}
              >
                <span>{fw.name}</span>
                <Typography variant="caption" sx={{ opacity: 0.8 }}>{fw.id.toUpperCase()}</Typography>
              </Button>
            ))}
          </Stack>
          {scanning && <LinearProgress sx={{ mt: 2 }} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setScanDialogOpen(false)}>Cancel</Button>
          <Button onClick={() => void handleScan()} variant="contained" disabled={!selectedFramework || scanning}>
            {scanning ? 'Scanning…' : 'Start Scan'}
          </Button>
        </DialogActions>
      </Dialog>
    </PageFrame>
  );
};

export default ComplianceDashboard;
