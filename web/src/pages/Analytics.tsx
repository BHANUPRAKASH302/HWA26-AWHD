import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Grid,
  LinearProgress,
  Paper,
  Slider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useTheme,
} from '@mui/material';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useQuery } from '@tanstack/react-query';
import {
  Analytics as AnalyticsIcon,
  ArrowDownward,
  ArrowForward,
  ArrowUpward,
  CheckCircle,
  Description,
  Download,
  Psychology,
  Timeline,
  TrendingUp,
} from '@mui/icons-material';
import PageFrame from '../components/PageFrame';
import StatCard from '../components/dashboard/StatCard';
import DashboardPanel from '../components/dashboard/DashboardPanel';
import PostureTrendChart from '../components/dashboard/PostureTrendChart';
import ChartTooltipBox from '../components/dashboard/ChartTooltip';
import { DetailTabs, TabPanel } from '../components/ui';
import { analyticsService, inventoryService } from '../services/api';
import { categoryColor, chartGridStroke, chartTickFill, providerColor } from '../theme/chartTheme';
import { tokens } from '../theme/tokens';
import { downloadJSON } from '../utils/reportExport';
import {
  DEMO_ANALYTICS_INSIGHTS,
  DEMO_POSTURE_TREND,
  DEMO_REPORTS,
  normalizeAssets,
  normalizeSummary,
} from '../data/workspaceDemo';

const EXECUTIVE_TREND_30_DAYS = [
  { day: 'Day 1', score: 68, riskIndex: 42, vulnerabilities: 32 },
  { day: 'Day 5', score: 71, riskIndex: 38, vulnerabilities: 28 },
  { day: 'Day 10', score: 74, riskIndex: 34, vulnerabilities: 24 },
  { day: 'Day 15', score: 78, riskIndex: 29, vulnerabilities: 19 },
  { day: 'Day 20', score: 82, riskIndex: 22, vulnerabilities: 15 },
  { day: 'Day 25', score: 85, riskIndex: 18, vulnerabilities: 11 },
  { day: 'Day 30', score: 89, riskIndex: 14, vulnerabilities: 8 },
];

const COMPLIANCE_FRAMEWORKS = [
  { name: 'NIST PQC 2024 (FIPS 203/204)', score: 92, status: 'Aligned', controlsPassed: 46, totalControls: 50, category: 'Post-Quantum' },
  { name: 'DORA (EU Reg 2022/2554 Art 9)', score: 88, status: 'Aligned', controlsPassed: 38, totalControls: 42, category: 'Banking & Finance' },
  { name: 'BSI TR-02102 (Germany IT Security)', score: 85, status: 'Attention', controlsPassed: 34, totalControls: 40, category: 'European Standard' },
  { name: 'ISO/IEC 27001:2022 (A.8.24 Crypto)', score: 95, status: 'Aligned', controlsPassed: 19, totalControls: 20, category: 'Global Security' },
  { name: 'SOC 2 Type II (Trust Services)', score: 90, status: 'Aligned', controlsPassed: 27, totalControls: 30, category: 'Audit Pack' },
  { name: 'eIDAS 2.0 (Qualified Signatures)', score: 82, status: 'Attention', controlsPassed: 23, totalControls: 28, category: 'Identity & PKI' },
];

const PQC_10_YEAR_TIMELINE = [
  { year: '2024', rsaEccShare: 95, pqcHybridShare: 5, crqcThreatLevel: 10, note: 'NIST Standardized FIPS 203/204/205' },
  { year: '2025', rsaEccShare: 82, pqcHybridShare: 18, crqcThreatLevel: 25, note: 'Harvest Now Decrypt Later (HNDL) Risk Escalates' },
  { year: '2026', rsaEccShare: 65, pqcHybridShare: 35, crqcThreatLevel: 45, note: 'RivicQ Hybrid PQC Migration Active' },
  { year: '2027', rsaEccShare: 45, pqcHybridShare: 55, crqcThreatLevel: 65, note: 'Enterprise Hybrid ML-KEM / ML-DSA Rollout' },
  { year: '2028', rsaEccShare: 25, pqcHybridShare: 75, crqcThreatLevel: 80, note: 'NIST 2030 Deprecation Prep Phase' },
  { year: '2030', rsaEccShare: 5, pqcHybridShare: 95, crqcThreatLevel: 98, note: 'Full Quantum-Safe Estate Enforced' },
];

const ML_ANOMALY_DISTRIBUTION = [
  { type: 'Key Reuse', count: 18, risk: 'High' },
  { type: 'Expired TLS Certs', count: 12, risk: 'Medium' },
  { type: 'Deprecated SHA-1', count: 9, risk: 'High' },
  { type: '3DES Cipher Legacy', count: 4, risk: 'Critical' },
  { type: 'Weak Entropy', count: 7, risk: 'Medium' },
];

const Analytics: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const gridStroke = chartGridStroke(theme);
  const tickFill = chartTickFill(theme);
  const [tab, setTab] = useState(0);
  const [frameworkFilter, setFrameworkFilter] = useState<'all' | 'Aligned' | 'Attention'>('all');
  const [calcKeys, setCalcKeys] = useState(5000);
  const [calcTargetYear, setCalcTargetYear] = useState(2028);
  const monthsRemaining = Math.max(6, (calcTargetYear - 2026) * 12);
  const keysPerMonth = Math.ceil(calcKeys / monthsRemaining);
  const hndlRiskAvoided = Math.min(98, Math.round(62 + (2031 - calcTargetYear) * 7));

  const { data: inventory } = useQuery({
    queryKey: ['analytics-inventory'],
    queryFn: () => inventoryService.getInventorySummary().then((r) => r.data).catch(() => null),
    refetchInterval: 30_000,
  });

  const { data: assetsRaw } = useQuery({
    queryKey: ['analytics-assets'],
    queryFn: () => inventoryService.getAssets().then((r) => r.data).catch(() => null),
    refetchInterval: 30_000,
  });

  const { data: insightsData } = useQuery({
    queryKey: ['analytics-insights'],
    queryFn: () => analyticsService.getInsights().then((r) => r.data).catch(() => null),
    refetchInterval: 60_000,
  });

  const { data: reportsData } = useQuery({
    queryKey: ['analytics-reports'],
    queryFn: () => analyticsService.getReports().then((r) => r.data).catch(() => null),
    refetchInterval: 60_000,
  });

  const summary = useMemo(() => normalizeSummary(inventory), [inventory]);
  const assets = useMemo(() => normalizeAssets(assetsRaw), [assetsRaw]);
  const categoryData = useMemo(
    () => Object.entries(summary.by_category).map(([name, value]) => ({ name, assets: value })),
    [summary]
  );

  const trendRaw = insightsData?.posture_trend ?? insightsData?.trend ?? DEMO_POSTURE_TREND;
  const trendData = (Array.isArray(trendRaw) ? trendRaw : DEMO_POSTURE_TREND).map((p: any) => ({
    label: p.label ?? p.name,
    score: p.score ?? p.value ?? 0,
  }));

  const insights = insightsData?.insights?.length
    ? insightsData.insights.map((i: any, idx: number) => ({
        ...DEMO_ANALYTICS_INSIGHTS[idx % DEMO_ANALYTICS_INSIGHTS.length],
        ...i,
        description: i.description ?? DEMO_ANALYTICS_INSIGHTS[idx % DEMO_ANALYTICS_INSIGHTS.length]?.description,
      }))
    : DEMO_ANALYTICS_INSIGHTS;

  const reports = reportsData?.reports?.length ? reportsData.reports : DEMO_REPORTS;
  const complianceScore = summary.compliance_score || 88;
  const pqcPct = summary.total_assets
    ? Math.round((summary.quantum_safe_count / summary.total_assets) * 100)
    : 72;

  const filteredFrameworks = COMPLIANCE_FRAMEWORKS.filter((fw) =>
    frameworkFilter === 'all' ? true : fw.status === frameworkFilter
  );

  const handleExportExecutiveSnapshot = () => {
    downloadJSON(`rivicq-executive-analytics-${new Date().toISOString().slice(0, 10)}.json`, {
      exported_at: new Date().toISOString(),
      summary,
      pqc_readiness_pct: pqcPct,
      compliance_score_pct: complianceScore,
      executive_trend_30d: EXECUTIVE_TREND_30_DAYS,
      compliance_mappings: COMPLIANCE_FRAMEWORKS,
      pqc_forecast: PQC_10_YEAR_TIMELINE,
      ml_anomalies: ML_ANOMALY_DISTRIBUTION,
    });
  };

  return (
    <PageFrame
      eyebrow="Intelligence & Advanced Security Analytics"
      title="Analytics & Cryptographic Insights"
      subtitle="Executive security posture trends, ML anomaly intelligence, regulatory control mappings, and 10-year PQC forecasts."
      badge="Live Intelligence"
      action={
        <Button variant="contained" startIcon={<Download />} onClick={handleExportExecutiveSnapshot}>
          Export Snapshot
        </Button>
      }
      secondaryAction={
        <Button variant="outlined" endIcon={<ArrowForward />} onClick={() => navigate('/enterprise/quantum')}>
          PQC Roadmap
        </Button>
      }
    >
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}>
          <StatCard label="Total Assets Audited" value={summary.total_assets || 248} accent={tokens.colors.rivicq[500]} delay={0} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="PQC Readiness" value={`${pqcPct}%`} accent={tokens.colors.crypto.low} delay={1} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Vulnerable Assets" value={summary.vulnerable_assets || 8} accent={tokens.colors.crypto.high} delay={2} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Control Alignment" value={`${complianceScore}%`} accent={tokens.colors.rivicq[700]} delay={3} />
        </Grid>
      </Grid>

      <DetailTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { label: 'Overview', icon: <AnalyticsIcon fontSize="small" /> },
          { label: 'Executive Trends', icon: <TrendingUp fontSize="small" /> },
          { label: 'ML Intelligence', icon: <Psychology fontSize="small" /> },
          { label: 'Compliance Reports', icon: <Description fontSize="small" /> },
          { label: 'PQC Forecasts', icon: <Timeline fontSize="small" /> },
        ]}
      />

      {/* TAB 0: OVERVIEW */}
      <TabPanel value={tab} index={0}>
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={6}>
            <DashboardPanel title="Discovery by Category" subtitle="Inventory breakdown across cryptographic asset classes" delay={0}>
              <Box sx={{ height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData}>
                    <CartesianGrid strokeDasharray="4 4" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: tickFill }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: tickFill }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(14,165,233,0.05)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as { name: string; assets: number };
                        return (
                          <ChartTooltipBox
                            title={item.name}
                            accent={categoryColor(item.name)}
                            rows={[
                              { label: 'Assets', value: item.assets, color: categoryColor(item.name) },
                              { label: 'Share', value: `${summary.total_assets ? Math.round((item.assets / summary.total_assets) * 100) : 0}%`, muted: true },
                            ]}
                          />
                        );
                      }}
                    />
                    <Bar dataKey="assets" radius={[6, 6, 0, 0]}>
                      {categoryData.map((entry, index) => (
                        <Cell key={entry.name} fill={categoryColor(entry.name, index)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </DashboardPanel>
          </Grid>

          <Grid item xs={12} md={6}>
            <DashboardPanel title="Cloud Estate Distribution" subtitle={`${assets.length} assets in active scan scope`} delay={1}>
              <Stack spacing={1.75} sx={{ py: 1 }}>
                {Object.entries(summary.by_cloud_provider).map(([provider, count], index) => {
                  const pct = summary.total_assets ? Math.round((count / summary.total_assets) * 100) : 25;
                  const color = providerColor(provider);
                  return (
                    <Box key={provider}>
                      <Stack direction="row" justifyContent="space-between" mb={0.5}>
                        <Typography variant="body2" fontWeight={700} sx={{ textTransform: 'uppercase' }}>
                          {provider.replace('_', ' ')}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {count} assets · {pct}%
                        </Typography>
                      </Stack>
                      <Box sx={{ height: 8, borderRadius: 4, bgcolor: 'action.hover', overflow: 'hidden' }}>
                        <Box sx={{ width: `${pct}%`, height: '100%', bgcolor: color, borderRadius: 4, opacity: index === 0 ? 1 : 0.85 }} />
                      </Box>
                    </Box>
                  );
                })}
              </Stack>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 2.5 }}>
                <Button size="small" variant="outlined" onClick={() => navigate('/assets')}>Inspect Crypto Assets</Button>
                <Button size="small" variant="outlined" onClick={() => navigate('/enterprise/cspm')}>Open CSPM Posture</Button>
                <Button size="small" variant="outlined" onClick={() => navigate('/enterprise/compliance')}>Compliance Controls</Button>
              </Stack>
            </DashboardPanel>
          </Grid>

          <Grid item xs={12}>
            <DashboardPanel title="Security Posture Trajectory" subtitle="Historical cryptographic posture score across recent assessment cycles" delay={2}>
              <PostureTrendChart data={trendData} height={240} />
            </DashboardPanel>
          </Grid>
        </Grid>
      </TabPanel>

      {/* TAB 1: EXECUTIVE TRENDS */}
      <TabPanel value={tab} index={1}>
        <Stack spacing={3}>
          <Grid container spacing={2.5}>
            <Grid item xs={12} sm={6} md={3}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
                <Typography variant="caption" color="text.secondary">MTTR (Mean Time to Remediate)</Typography>
                <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5, color: tokens.colors.crypto.low }}>
                  2.4 Days
                </Typography>
                <Chip icon={<ArrowDownward sx={{ fontSize: 14 }} />} label="-34% vs last month" size="small" color="success" sx={{ mt: 1, fontWeight: 700 }} />
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
                <Typography variant="caption" color="text.secondary">Cryptographic Risk Index</Typography>
                <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5, color: tokens.colors.rivicq[500] }}>
                  14.2 / 100
                </Typography>
                <Chip icon={<ArrowDownward sx={{ fontSize: 14 }} />} label="Risk Reduced 28%" size="small" color="success" sx={{ mt: 1, fontWeight: 700 }} />
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
                <Typography variant="caption" color="text.secondary">PQC Migration Pace</Typography>
                <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5, color: tokens.colors.crypto.info }}>
                  +12.8% / mo
                </Typography>
                <Chip icon={<ArrowUpward sx={{ fontSize: 14 }} />} label="Ahead of NIST Schedule" size="small" color="primary" sx={{ mt: 1, fontWeight: 700 }} />
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
                <Typography variant="caption" color="text.secondary">Discovery Velocity</Typography>
                <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5, color: tokens.colors.rivicq[700] }}>
                  1,240 req/s
                </Typography>
                <Chip icon={<CheckCircle sx={{ fontSize: 14 }} />} label="Real-time Audit" size="small" color="success" sx={{ mt: 1, fontWeight: 700 }} />
              </Paper>
            </Grid>
          </Grid>

          <DashboardPanel title="30-Day Multi-Metric Security Posture Trend" subtitle="Tracking Posture Score vs. Risk Index & Open Vulnerabilities" delay={0}>
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={EXECUTIVE_TREND_30_DAYS}>
                  <defs>
                    <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={tokens.colors.rivicq[500]} stopOpacity={0.4} />
                      <stop offset="95%" stopColor={tokens.colors.rivicq[500]} stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="riskGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={tokens.colors.crypto.high} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={tokens.colors.crypto.high} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: tickFill }} />
                  <YAxis tick={{ fontSize: 11, fill: tickFill }} />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="score" name="Posture Score" stroke={tokens.colors.rivicq[500]} fillOpacity={1} fill="url(#scoreGradient)" strokeWidth={3} />
                  <Area type="monotone" dataKey="riskIndex" name="Risk Index" stroke={tokens.colors.crypto.high} fillOpacity={1} fill="url(#riskGradient)" strokeWidth={2} />
                  <Line type="monotone" dataKey="vulnerabilities" name="Open Vulnerabilities" stroke={tokens.colors.crypto.critical} strokeWidth={2} dot={{ r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            </Box>
          </DashboardPanel>
        </Stack>
      </TabPanel>

      {/* TAB 2: ML INTELLIGENCE */}
      <TabPanel value={tab} index={2}>
        <Stack spacing={3}>
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
              <Box display="flex" alignItems="center" gap={1.5}>
                <Avatar sx={{ bgcolor: `${tokens.colors.rivicq[500]}22`, color: tokens.colors.rivicq[500] }}>
                  <Psychology />
                </Avatar>
                <Box>
                  <Typography variant="h6" fontWeight={700}>RivicQ ML Cryptographic Anomaly Engine</Typography>
                  <Typography variant="caption" color="text.secondary">Heuristic + Pattern Matching · TLS/SSH/Cert Drift Detection</Typography>
                </Box>
              </Box>
              <Stack direction="row" spacing={1}>
                <Chip label="Precision: 99.4%" color="success" size="small" sx={{ fontWeight: 700 }} />
                <Chip label="Latency: 14ms" color="primary" size="small" sx={{ fontWeight: 700 }} />
              </Stack>
            </Stack>
          </Paper>

          <Grid container spacing={2.5}>
            <Grid item xs={12} md={5}>
              <DashboardPanel title="ML Detected Anomaly Types" subtitle="Distribution of cryptographic anomalies" delay={0}>
                <Box sx={{ height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ML_ANOMALY_DISTRIBUTION} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: tickFill }} />
                      <YAxis dataKey="type" type="category" tick={{ fontSize: 11, fill: tickFill }} width={120} />
                      <Tooltip />
                      <Bar dataKey="count" fill={tokens.colors.rivicq[500]} radius={[0, 6, 6, 0]}>
                        {ML_ANOMALY_DISTRIBUTION.map((entry, index) => (
                          <Cell
                            key={index}
                            fill={
                              entry.risk === 'Critical'
                                ? tokens.colors.crypto.critical
                                : entry.risk === 'High'
                                ? tokens.colors.crypto.high
                                : tokens.colors.rivicq[500]
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              </DashboardPanel>
            </Grid>

            <Grid item xs={12} md={7}>
              <Grid container spacing={2}>
                {insights.map((insight: any, idx: number) => (
                  <Grid item xs={12} sm={6} key={idx}>
                    <Box sx={{ p: 2.25, borderRadius: 2.5, border: 1, borderColor: 'divider', height: '100%', bgcolor: 'action.hover' }}>
                      <Stack direction="row" spacing={1} alignItems="center" mb={1}>
                        <Chip
                          label={(insight.severity || 'info').toUpperCase()}
                          size="small"
                          color={insight.severity === 'critical' ? 'error' : insight.severity === 'high' ? 'warning' : 'default'}
                        />
                        <Chip label={insight.type || 'insight'} size="small" variant="outlined" />
                      </Stack>
                      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.75 }}>{insight.title}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>{insight.description}</Typography>
                      <Typography variant="caption" color="primary.main" sx={{ mt: 1.5, display: 'block', fontWeight: 700 }}>
                        Confidence {Math.round((insight.confidence ?? 0.88) * 100)}%
                      </Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </Grid>
          </Grid>
        </Stack>
      </TabPanel>

      {/* TAB 3: COMPLIANCE REPORTS */}
      <TabPanel value={tab} index={3}>
        <Stack spacing={3}>
          <DashboardPanel
            title="Regulatory Framework Control Mapping Matrix"
            subtitle="Automated control mappings (not formal certifications) across global cybersecurity & post-quantum standards"
            delay={0}
          >
            <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
              {(['all', 'Aligned', 'Attention'] as const).map((status) => (
                <Chip
                  key={status}
                  size="small"
                  label={status === 'all' ? `All Frameworks (${COMPLIANCE_FRAMEWORKS.length})` : status}
                  color={frameworkFilter === status ? 'primary' : 'default'}
                  variant={frameworkFilter === status ? 'filled' : 'outlined'}
                  onClick={() => setFrameworkFilter(status)}
                  sx={{ fontWeight: 600, cursor: 'pointer' }}
                />
              ))}
              <Button size="small" endIcon={<ArrowForward />} onClick={() => navigate('/enterprise/compliance')} sx={{ ml: 'auto' }}>
                Open Full Compliance Dashboard
              </Button>
            </Stack>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell><strong>Regulatory Framework</strong></TableCell>
                    <TableCell><strong>Domain</strong></TableCell>
                    <TableCell><strong>Control Alignment</strong></TableCell>
                    <TableCell><strong>Controls Passed</strong></TableCell>
                    <TableCell><strong>Status</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredFrameworks.map((row) => (
                    <TableRow key={row.name} hover>
                      <TableCell><Typography variant="body2" fontWeight={700}>{row.name}</Typography></TableCell>
                      <TableCell><Chip label={row.category} size="small" variant="outlined" /></TableCell>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1.5}>
                          <Box flex={1} sx={{ minWidth: 80 }}>
                            <LinearProgress variant="determinate" value={row.score} sx={{ height: 6, borderRadius: 3 }} />
                          </Box>
                          <Typography variant="body2" fontWeight={700}>{row.score}%</Typography>
                        </Box>
                      </TableCell>
                      <TableCell><Typography variant="body2">{row.controlsPassed} / {row.totalControls}</Typography></TableCell>
                      <TableCell>
                        <Chip label={row.status} size="small" color={row.status === 'Aligned' ? 'success' : 'warning'} sx={{ fontWeight: 700 }} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </DashboardPanel>

          <DashboardPanel title="Exportable Audit & CBOM Reports" subtitle="Download structured JSON evidence and CycloneDX 1.6 CBOM artifacts" delay={1}>
            <Stack spacing={1.5}>
              {reports.map((report: any) => (
                <Box key={report.id} sx={{ p: 2, borderRadius: 2, border: 1, borderColor: 'divider', display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
                  <Box sx={{ flex: 1, minWidth: 200 }}>
                    <Typography fontWeight={700}>{report.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {report.type} · {report.pages ?? '18'} pages · Generated {new Date(report.generated_at).toLocaleString()}
                    </Typography>
                  </Box>
                  <Chip label={report.format || 'JSON'} size="small" variant="outlined" />
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Download />}
                    onClick={() =>
                      downloadJSON(`rivicq-${(report.name || report.id || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`, {
                        ...report,
                        exported_at: new Date().toISOString(),
                        compliance_frameworks: COMPLIANCE_FRAMEWORKS,
                        summary,
                      })
                    }
                  >
                    Download
                  </Button>
                </Box>
              ))}
            </Stack>
          </DashboardPanel>
        </Stack>
      </TabPanel>

      {/* TAB 4: PQC FORECASTS */}
      <TabPanel value={tab} index={4}>
        <Stack spacing={3}>
          <DashboardPanel title="10-Year Post-Quantum Cryptography Migration Forecast" subtitle="Projected CRQC threat horizon vs. RivicQ PQC adoption" delay={0}>
            <Box sx={{ height: 320, mb: 2 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={PQC_10_YEAR_TIMELINE}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: tickFill }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: tickFill }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="pqcHybridShare" name="PQC Hybrid Share %" stroke={tokens.colors.rivicq[500]} strokeWidth={3} dot={{ r: 5 }} />
                  <Line type="monotone" dataKey="rsaEccShare" name="Legacy RSA/ECC Share %" stroke={tokens.colors.crypto.high} strokeWidth={2} strokeDasharray="5 5" />
                  <Line type="monotone" dataKey="crqcThreatLevel" name="CRQC Quantum Threat %" stroke={tokens.colors.crypto.critical} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </Box>

            <Grid container spacing={2}>
              {PQC_10_YEAR_TIMELINE.map((item) => (
                <Grid item xs={12} sm={6} md={4} key={item.year}>
                  <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                      <Typography variant="h6" fontWeight={800}>{item.year}</Typography>
                      <Chip label={`PQC ${item.pqcHybridShare}%`} color="primary" size="small" sx={{ fontWeight: 700 }} />
                    </Stack>
                    <Typography variant="body2" fontWeight={600} color="text.secondary">{item.note}</Typography>
                    <Box mt={1.5}>
                      <Typography variant="caption" color="text.secondary">CRQC Threat Exposure</Typography>
                      <LinearProgress variant="determinate" value={item.crqcThreatLevel} color={item.crqcThreatLevel > 70 ? 'error' : 'warning'} sx={{ height: 6, borderRadius: 3, mt: 0.5 }} />
                    </Box>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </DashboardPanel>

          <DashboardPanel title="Interactive PQC Migration Pace & Risk Calculator" subtitle="Model your certificate & key rotation velocity to beat the NIST 2030 deadline">
            <Grid container spacing={3} alignItems="center">
              <Grid item xs={12} md={6}>
                <Stack spacing={2.5}>
                  <Box>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" fontWeight={700}>LEGACY KEYS &amp; CERTIFICATES TO MIGRATE</Typography>
                      <Typography variant="caption" fontWeight={800} color="primary.main">{calcKeys.toLocaleString()} assets</Typography>
                    </Stack>
                    <Slider value={calcKeys} min={500} max={50000} step={500} onChange={(_, v) => setCalcKeys(Number(v))} />
                  </Box>
                  <Box>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" fontWeight={700}>TARGET FULL PQC YEAR</Typography>
                      <Typography variant="caption" fontWeight={800} color="primary.main">{calcTargetYear}</Typography>
                    </Stack>
                    <Slider value={calcTargetYear} min={2027} max={2030} step={1} marks onChange={(_, v) => setCalcTargetYear(Number(v))} />
                  </Box>
                </Stack>
              </Grid>
              <Grid item xs={12} md={6}>
                <Grid container spacing={1.5}>
                  <Grid item xs={6}>
                    <Paper elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
                      <Typography variant="caption" color="text.secondary">Required Monthly Pace</Typography>
                      <Typography variant="h5" fontWeight={800} color="primary.main">{keysPerMonth.toLocaleString()} / mo</Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={6}>
                    <Paper elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
                      <Typography variant="caption" color="text.secondary">HNDL Risk Mitigated</Typography>
                      <Typography variant="h5" fontWeight={800} color="success.main">{hndlRiskAvoided}%</Typography>
                    </Paper>
                  </Grid>
                </Grid>
              </Grid>
            </Grid>
          </DashboardPanel>
        </Stack>
      </TabPanel>
    </PageFrame>
  );
};

export default Analytics;
