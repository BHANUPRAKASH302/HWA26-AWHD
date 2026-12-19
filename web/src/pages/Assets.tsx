import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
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
  Tooltip,
  Typography,
} from '@mui/material';
import {
  ArrowForward,
  Assessment,
  Category,
  CheckCircle,
  Cloud,
  Download,
  Radar,
  Refresh,
  Search,
  Security,
  Storage,
  Visibility,
  Warning,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { inventoryService } from '../services/api';
import { downloadJSON, printBrandedReport } from '../utils/reportExport';
import PageFrame from '../components/PageFrame';
import StatCard from '../components/dashboard/StatCard';
import { DetailTabs, EmptyState, GlassCard, TabPanel } from '../components/ui';
import { metricValueSx } from '../theme/designSystem';
import { categoryColor, providerColor } from '../theme/chartTheme';
import { tokens } from '../theme/tokens';
import { normalizeAssets, normalizeSummary } from '../data/workspaceDemo';

const CATEGORY_META: Record<string, { color: string; desc: string }> = {
  cryptographic: { color: categoryColor('cryptographic'), desc: 'Keys, X.509 certificates, TLS endpoints, and HSM material' },
  ai: { color: categoryColor('ai'), desc: 'Model signing keys, C2PA provenance credentials, and inference secrets' },
  hardware: { color: categoryColor('hardware'), desc: 'HSM clusters, TPMs, and physical cryptographic modules' },
  software: { color: categoryColor('software'), desc: 'OpenSSL, BouncyCastle, and SBOM cryptographic dependencies' },
  infrastructure: { color: categoryColor('infrastructure'), desc: 'Cloud KMS, vaults, ingress gateways, and service mesh mTLS' },
};

const Assets: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'high_risk' | 'legacy' | 'pqc_ready' | 'aws' | 'azure' | 'gcp'>('all');
  const [sortKey, setSortKey] = useState<'name' | 'risk' | 'algorithm'>('risk');
  const [selectedAssets, setSelectedAssets] = useState<string[]>([]);
  const [selectedCloudTab, setSelectedCloudTab] = useState<string>('all');
  const [inspectAsset, setInspectAsset] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const rowsPerPage = 15;

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['assets'],
    queryFn: () => inventoryService.getAssets().then((r) => r.data).catch(() => null),
    retry: 1,
  });

  const { data: summaryRaw } = useQuery({
    queryKey: ['assets-summary'],
    queryFn: () => inventoryService.getInventorySummary().then((r) => r.data).catch(() => null),
    retry: 1,
  });

  const assets = useMemo(() => normalizeAssets(data), [data]);
  const summary = useMemo(() => normalizeSummary(summaryRaw), [summaryRaw]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets
      .filter((asset) => {
        const matchesSearch =
          !q ||
          (asset.name || '').toLowerCase().includes(q) ||
          (asset.algorithm || asset.crypto_algorithm || '').toLowerCase().includes(q) ||
          (asset.cloud_provider || asset.cloudProvider || '').toLowerCase().includes(q) ||
          (asset.owner || '').toLowerCase().includes(q);
        if (!matchesSearch) return false;
        const risk = String(asset.risk_level || asset.riskLevel || '').toUpperCase();
        const qSafe = Boolean(asset.quantum_safe || asset.quantumSafe);
        const cloud = String(asset.cloud_provider || asset.cloudProvider || '').toLowerCase();
        if (quickFilter === 'high_risk') return risk === 'CRITICAL' || risk === 'HIGH';
        if (quickFilter === 'legacy') return !qSafe;
        if (quickFilter === 'pqc_ready') return qSafe;
        if (quickFilter === 'aws') return cloud.includes('aws');
        if (quickFilter === 'azure') return cloud.includes('azure');
        if (quickFilter === 'gcp') return cloud.includes('gcp');
        return true;
      })
      .slice()
      .sort((a, b) => {
        if (sortKey === 'name') return String(a.name || '').localeCompare(String(b.name || ''));
        if (sortKey === 'algorithm') {
          return String(a.algorithm || a.crypto_algorithm || '').localeCompare(String(b.algorithm || b.crypto_algorithm || ''));
        }
        const rank: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
        return (
          (rank[String(a.risk_level || a.riskLevel || '').toUpperCase()] ?? 9) -
          (rank[String(b.risk_level || b.riskLevel || '').toUpperCase()] ?? 9)
        );
      });
  }, [assets, searchQuery, quickFilter, sortKey]);

  const paginatedAssets = filteredAssets.slice((page - 1) * rowsPerPage, page * rowsPerPage);
  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / rowsPerPage));
  const migrationQueue = useMemo(() => assets.filter((a) => !(a.quantum_safe || a.quantumSafe)), [assets]);
  const highRiskQueue = useMemo(
    () => assets.filter((a) => ['HIGH', 'CRITICAL'].includes(String(a.risk_level || a.riskLevel || '').toUpperCase())),
    [assets]
  );

  const cloudProviders = useMemo(() => Object.entries(summary.by_cloud_provider), [summary]);
  const cloudFilteredAssets = useMemo(() => {
    if (selectedCloudTab === 'all') return assets;
    const prefix = selectedCloudTab.split('_')[0];
    return assets.filter((a) => String(a.cloud_provider || a.cloudProvider || '').toLowerCase().includes(prefix));
  }, [assets, selectedCloudTab]);

  const getRiskColor = (level: string): 'success' | 'warning' | 'error' | 'default' => {
    switch (level?.toUpperCase()) {
      case 'LOW': return 'success';
      case 'MEDIUM': return 'warning';
      case 'HIGH':
      case 'CRITICAL': return 'error';
      default: return 'default';
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedAssets((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllPage = (rows: any[]) => {
    const ids = rows.map((r) => r.id);
    const allChecked = ids.length > 0 && ids.every((id) => selectedAssets.includes(id));
    if (allChecked) {
      setSelectedAssets((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedAssets((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const exportRows = (rows: any[]) => {
    downloadJSON('rivicq-crypto-assets.json', {
      source: 'rivicq_assets',
      generated_at: new Date().toISOString(),
      count: rows.length,
      assets: rows,
    });
    printBrandedReport({
      title: 'RivicQ Cryptographic Asset Inventory',
      subtitle: `${rows.length} cryptographic assets audited`,
      bodyHtml: `<table><thead><tr><th>Name</th><th>Algorithm</th><th>Cloud</th><th>Risk</th><th>PQC Status</th></tr></thead><tbody>${rows
        .slice(0, 80)
        .map(
          (a) =>
            `<tr><td>${a.name || ''}</td><td>${a.algorithm || a.crypto_algorithm || ''}</td><td>${a.cloud_provider || a.cloudProvider || ''}</td><td>${a.risk_level || a.riskLevel || ''}</td><td>${a.quantum_safe || a.quantumSafe ? 'Ready' : 'Migrate'}</td></tr>`
        )
        .join('')}</tbody></table>`,
    });
  };

  const renderAssetTable = (rows: any[], showSelection = true) => {
    const allChecked = rows.length > 0 && rows.every((r) => selectedAssets.includes(r.id));
    return (
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {showSelection && (
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={allChecked}
                    indeterminate={!allChecked && rows.some((r) => selectedAssets.includes(r.id))}
                    onChange={() => toggleSelectAllPage(rows)}
                  />
                </TableCell>
              )}
              <TableCell><strong>Asset Name</strong></TableCell>
              <TableCell><strong>Algorithm</strong></TableCell>
              <TableCell><strong>Key Size</strong></TableCell>
              <TableCell><strong>Cloud / Estate</strong></TableCell>
              <TableCell><strong>Owner</strong></TableCell>
              <TableCell><strong>Risk</strong></TableCell>
              <TableCell><strong>PQC Status</strong></TableCell>
              <TableCell align="right"><strong>Actions</strong></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((asset) => {
              const risk = String(asset.risk_level || asset.riskLevel || 'MEDIUM').toUpperCase();
              const qSafe = Boolean(asset.quantum_safe || asset.quantumSafe);
              return (
                <TableRow key={asset.id} hover selected={selectedAssets.includes(asset.id)}>
                  {showSelection && (
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={selectedAssets.includes(asset.id)}
                        onChange={() => toggleSelect(asset.id)}
                      />
                    </TableCell>
                  )}
                  <TableCell>
                    <Typography
                      variant="body2"
                      fontWeight={700}
                      onClick={() => setInspectAsset(asset)}
                      sx={{ cursor: 'pointer', '&:hover': { color: 'primary.main', textDecoration: 'underline' } }}
                    >
                      {asset.name}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" sx={{ fontFamily: tokens.typography.mono, fontWeight: 600 }}>
                      {asset.algorithm || asset.crypto_algorithm || 'N/A'}
                    </Typography>
                  </TableCell>
                  <TableCell>{asset.key_size || asset.keySize ? `${asset.key_size || asset.keySize}b` : '—'}</TableCell>
                  <TableCell>
                    <Chip
                      label={String(asset.cloud_provider || asset.cloudProvider || 'On-Prem').toUpperCase().replace('_', ' ')}
                      size="small"
                      variant="outlined"
                      sx={{ fontSize: '0.67rem', fontWeight: 600 }}
                    />
                  </TableCell>
                  <TableCell><Typography variant="caption" color="text.secondary">{asset.owner || 'Security Platform'}</Typography></TableCell>
                  <TableCell><Chip label={risk} color={getRiskColor(risk)} size="small" sx={{ fontWeight: 700, fontSize: '0.68rem' }} /></TableCell>
                  <TableCell>
                    <Chip
                      label={qSafe ? 'PQC Ready' : 'Migrate'}
                      color={qSafe ? 'success' : 'warning'}
                      size="small"
                      variant="outlined"
                      sx={{ fontWeight: 700, fontSize: '0.68rem' }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                      <Tooltip title="Quick Inspect">
                        <IconButton size="small" onClick={() => setInspectAsset(asset)}>
                          <Visibility fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Full PQC Migration Plan">
                        <IconButton size="small" color="primary" onClick={() => navigate(`/assets/${asset.id}`)}>
                          <ArrowForward fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  if (isLoading && !assets.length) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight={400}>
        <CircularProgress size={36} thickness={3} />
      </Box>
    );
  }

  return (
    <PageFrame
      eyebrow="Cryptographic Inventory"
      title="Crypto Assets"
      subtitle="Discover, classify, inspect, and prioritize cryptographic keys, certificates, and HSM material across cloud and Kubernetes estates."
      badge={`${summary.total_assets} tracked`}
      action={
        <Button variant="contained" startIcon={<Radar />} onClick={() => navigate('/scanner')}>
          Run New Scan
        </Button>
      }
      secondaryAction={
        <Button variant="outlined" startIcon={<Refresh />} onClick={() => refetch()}>
          Refresh
        </Button>
      }
    >
      {/* 1. Executive KPI Strip */}
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}>
          <StatCard label="Total Crypto Assets" value={summary.total_assets} icon={<Storage sx={{ fontSize: 20 }} />} accent={tokens.colors.rivicq[500]} delay={0} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Quantum Safe" value={summary.quantum_safe_count} icon={<Security sx={{ fontSize: 20 }} />} accent={tokens.colors.crypto.low} delay={1} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Priority Risk Queue" value={summary.vulnerable_assets} icon={<Assessment sx={{ fontSize: 20 }} />} accent={tokens.colors.crypto.critical} delay={2} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard label="Compliance Alignment" value={`${summary.compliance_score}%`} icon={<CheckCircle sx={{ fontSize: 20 }} />} accent={tokens.colors.rivicq[700]} delay={3} />
        </Grid>
      </Grid>

      {/* 2. Main Tabbed Workspace */}
      <GlassCard hover={false} padding={2.25} delay={1}>
        <DetailTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { label: `All Assets (${assets.length})`, icon: <Storage fontSize="small" /> },
            { label: 'By Category', icon: <Category fontSize="small" /> },
            { label: 'By Cloud Estate', icon: <Cloud fontSize="small" /> },
            { label: `PQC Migration (${migrationQueue.length})`, icon: <Security fontSize="small" /> },
            { label: `Risk Queue (${highRiskQueue.length})`, icon: <Warning fontSize="small" /> },
          ]}
        />

        {/* TAB 0: ALL ASSETS */}
        <TabPanel value={tab} index={0}>
          <Stack direction="row" spacing={0.85} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            {([
              { id: 'all', label: `All (${assets.length})` },
              { id: 'high_risk', label: `Critical / High (${highRiskQueue.length})` },
              { id: 'legacy', label: `Needs PQC (${migrationQueue.length})` },
              { id: 'pqc_ready', label: 'PQC Ready' },
              { id: 'aws', label: 'AWS' },
              { id: 'azure', label: 'Azure' },
              { id: 'gcp', label: 'GCP' },
            ] as const).map((chip) => (
              <Chip
                key={chip.id}
                label={chip.label}
                size="small"
                color={quickFilter === chip.id ? 'primary' : 'default'}
                variant={quickFilter === chip.id ? 'filled' : 'outlined'}
                onClick={() => { setQuickFilter(chip.id); setPage(1); }}
                sx={{ fontWeight: 600, cursor: 'pointer' }}
              />
            ))}
          </Stack>

          <Box display="flex" gap={1.5} alignItems="center" flexWrap="wrap" mb={2}>
            <TextField
              size="small"
              placeholder="Search by asset name, algorithm, cloud, or owner…"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
              sx={{ flex: 1, minWidth: 220 }}
            />
            <TextField
              select
              size="small"
              label="Sort by"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as typeof sortKey)}
              SelectProps={{ native: true }}
              sx={{ width: 145 }}
            >
              <option value="risk">Highest Risk</option>
              <option value="name">Name (A–Z)</option>
              <option value="algorithm">Algorithm</option>
            </TextField>
            <Button
              variant="outlined"
              startIcon={<Download />}
              disabled={!assets.length}
              onClick={() => {
                const rows = selectedAssets.length
                  ? assets.filter((a) => selectedAssets.includes(a.id))
                  : filteredAssets;
                exportRows(rows);
              }}
            >
              Export JSON + PDF
            </Button>
          </Box>

          {selectedAssets.length > 0 && (
            <Alert
              severity="info"
              sx={{ mb: 2, borderRadius: 2 }}
              action={
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => exportRows(assets.filter((a) => selectedAssets.includes(a.id)))}
                  >
                    Export ({selectedAssets.length})
                  </Button>
                  <Button size="small" onClick={() => setTab(3)}>
                    View PQC Queue
                  </Button>
                  <Button size="small" color="inherit" onClick={() => setSelectedAssets([])}>
                    Clear
                  </Button>
                </Stack>
              }
            >
              <strong>{selectedAssets.length}</strong> cryptographic asset{selectedAssets.length === 1 ? '' : 's'} selected.
            </Alert>
          )}

          {paginatedAssets.length ? renderAssetTable(paginatedAssets) : (
            <EmptyState
              icon={<Storage />}
              title="No assets match your filters"
              description="Try clearing search/filter chips or run a fresh CBOM scan."
              action={{ label: 'Reset Filters', onClick: () => { setSearchQuery(''); setQuickFilter('all'); } }}
            />
          )}

          {totalPages > 1 && (
            <Box display="flex" justifyContent="center" gap={2} mt={2.5} alignItems="center">
              <Button size="small" variant="outlined" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Typography variant="body2" sx={metricValueSx} fontSize="0.8125rem">
                Page {page} / {totalPages}
              </Typography>
              <Button size="small" variant="outlined" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </Box>
          )}
        </TabPanel>

        {/* TAB 1: CATEGORIES */}
        <TabPanel value={tab} index={1}>
          <Grid container spacing={2}>
            {Object.entries(summary.by_category).map(([cat, count]) => {
              const meta = CATEGORY_META[cat] ?? { color: tokens.colors.rivicq[400], desc: 'Discovered cryptographic assets' };
              const pct = summary.total_assets ? Math.round((count / summary.total_assets) * 100) : 0;
              return (
                <Grid item xs={12} sm={6} md={4} key={cat}>
                  <Paper
                    elevation={0}
                    sx={{
                      p: 2.25,
                      borderRadius: 2.5,
                      border: 1,
                      borderColor: 'divider',
                      height: '100%',
                      transition: 'border-color 0.2s',
                      '&:hover': { borderColor: meta.color },
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                      <Typography variant="subtitle1" fontWeight={800} sx={{ textTransform: 'capitalize' }}>
                        {cat}
                      </Typography>
                      <Chip label={`${count} assets`} size="small" sx={{ bgcolor: `${meta.color}18`, color: meta.color, fontWeight: 700 }} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.75, minHeight: 42 }}>
                      {meta.desc}
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={pct}
                      sx={{ height: 6, borderRadius: 3, mb: 0.75, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { bgcolor: meta.color } }}
                    />
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="caption" color="text.secondary">{pct}% of estate</Typography>
                      <Button
                        size="small"
                        onClick={() => {
                          setSearchQuery('');
                          setQuickFilter('all');
                          setTab(0);
                        }}
                      >
                        Browse
                      </Button>
                    </Stack>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        </TabPanel>

        {/* TAB 2: CLOUD ESTATE (Responsive Cards + Full-Width Table) */}
        <TabPanel value={tab} index={2}>
          <Grid container spacing={2} sx={{ mb: 2.5 }}>
            <Grid item xs={6} sm={4} md={2.4}>
              <Paper
                elevation={0}
                onClick={() => setSelectedCloudTab('all')}
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  border: 1.5,
                  borderColor: selectedCloudTab === 'all' ? 'primary.main' : 'divider',
                  cursor: 'pointer',
                  bgcolor: selectedCloudTab === 'all' ? 'action.selected' : 'background.paper',
                }}
              >
                <Typography variant="caption" fontWeight={700} color="text.secondary">ALL CLOUDS</Typography>
                <Typography variant="h6" fontWeight={800}>{assets.length}</Typography>
              </Paper>
            </Grid>
            {cloudProviders.map(([provider, count]) => {
              const active = selectedCloudTab === provider;
              const pColor = providerColor(provider);
              return (
                <Grid item xs={6} sm={4} md={2.4} key={provider}>
                  <Paper
                    elevation={0}
                    onClick={() => setSelectedCloudTab(provider)}
                    sx={{
                      p: 1.75,
                      borderRadius: 2,
                      border: 1.5,
                      borderColor: active ? pColor : 'divider',
                      cursor: 'pointer',
                      bgcolor: active ? `${pColor}12` : 'background.paper',
                    }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <Cloud sx={{ fontSize: 16, color: pColor }} />
                      <Typography variant="caption" fontWeight={700} sx={{ textTransform: 'uppercase' }}>
                        {provider.replace('_', ' ')}
                      </Typography>
                    </Stack>
                    <Typography variant="h6" fontWeight={800}>{count} resources</Typography>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>

          {cloudFilteredAssets.length ? (
            renderAssetTable(cloudFilteredAssets, false)
          ) : (
            <EmptyState icon={<Cloud />} title="No assets in this cloud estate" description="Select another provider above or sync cloud connectors." />
          )}
        </TabPanel>

        {/* TAB 3: PQC MIGRATION */}
        <TabPanel value={tab} index={3}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1} sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Legacy cryptographic assets prioritized for NIST FIPS 203 (ML-KEM) and FIPS 204 (ML-DSA) migration. RSA-2048 is classified for transition, not marked broken.
            </Typography>
            <Button size="small" variant="outlined" endIcon={<ArrowForward />} onClick={() => navigate('/enterprise/quantum')}>
              Open Quantum Readiness
            </Button>
          </Stack>
          <Stack spacing={1.25}>
            {migrationQueue.map((asset, i) => (
              <Paper
                key={asset.id}
                elevation={0}
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  border: 1,
                  borderColor: 'divider',
                  display: 'flex',
                  gap: 2,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <Chip label={`#${i + 1}`} size="small" color="warning" sx={{ fontWeight: 700 }} />
                <Box sx={{ flex: 1, minWidth: 200 }}>
                  <Typography fontWeight={700}>{asset.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {asset.algorithm || asset.crypto_algorithm} · {String(asset.cloud_provider || asset.cloudProvider || 'Estate').toUpperCase()}
                  </Typography>
                </Box>
                <Chip label={String(asset.risk_level || asset.riskLevel || 'MEDIUM').toUpperCase()} size="small" color={getRiskColor(asset.risk_level || asset.riskLevel)} />
                <Chip label="Target: ML-KEM-768 / ML-DSA-65" size="small" variant="outlined" color="primary" />
                <Button size="small" variant="outlined" endIcon={<ArrowForward />} onClick={() => navigate(`/assets/${asset.id}`)}>
                  Migration Plan
                </Button>
              </Paper>
            ))}
            {!migrationQueue.length && <Typography color="text.secondary">All discovered assets are PQC-ready.</Typography>}
          </Stack>
        </TabPanel>

        {/* TAB 4: RISK QUEUE */}
        <TabPanel value={tab} index={4}>
          <Stack spacing={1.5}>
            {highRiskQueue.slice(0, 12).map((asset) => {
              const risk = String(asset.risk_level || asset.riskLevel || 'HIGH').toUpperCase();
              return (
                <Paper
                  key={asset.id}
                  elevation={0}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    bgcolor: 'action.hover',
                    border: 1,
                    borderColor: 'divider',
                    borderLeft: 4,
                    borderLeftColor: risk === 'CRITICAL' ? 'error.main' : 'warning.main',
                  }}
                >
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.4 }}>
                        <Chip label={risk} size="small" color={getRiskColor(risk)} sx={{ fontWeight: 700 }} />
                        <Typography fontWeight={700}>{asset.name}</Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        Algorithm: <strong>{asset.algorithm || asset.crypto_algorithm}</strong> · Cloud: {String(asset.cloud_provider || asset.cloudProvider || '—').toUpperCase()} · Owner: {asset.owner || 'Security Team'}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" variant="outlined" onClick={() => setInspectAsset(asset)}>
                        Inspect
                      </Button>
                      <Button size="small" variant="contained" onClick={() => navigate(`/assets/${asset.id}`)}>
                        Remediate
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
            {!highRiskQueue.length && (
              <EmptyState icon={<CheckCircle />} title="No critical or high-risk assets" description="All tracked cryptographic assets meet baseline policy." />
            )}
          </Stack>
        </TabPanel>
      </GlassCard>

      {/* Quick Asset Inspector Dialog */}
      <Dialog open={Boolean(inspectAsset)} onClose={() => setInspectAsset(null)} maxWidth="sm" fullWidth>
        {inspectAsset && (
          <>
            <DialogTitle sx={{ fontWeight: 800 }}>{inspectAsset.name}</DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip
                    label={String(inspectAsset.risk_level || inspectAsset.riskLevel || 'MEDIUM').toUpperCase()}
                    color={getRiskColor(inspectAsset.risk_level || inspectAsset.riskLevel)}
                    size="small"
                    sx={{ fontWeight: 700 }}
                  />
                  <Chip
                    label={inspectAsset.quantum_safe || inspectAsset.quantumSafe ? 'Quantum Safe (PQC Ready)' : 'Transition Required (PQC)'}
                    color={inspectAsset.quantum_safe || inspectAsset.quantumSafe ? 'success' : 'warning'}
                    size="small"
                    variant="outlined"
                  />
                  <Chip
                    label={String(inspectAsset.cloud_provider || inspectAsset.cloudProvider || 'Estate').toUpperCase()}
                    size="small"
                    variant="outlined"
                  />
                </Stack>
                <Divider />
                <Grid container spacing={1.5}>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" display="block">Algorithm</Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ fontFamily: tokens.typography.mono }}>
                      {inspectAsset.algorithm || inspectAsset.crypto_algorithm || 'Unknown'}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" display="block">Key Size</Typography>
                    <Typography variant="body2" fontWeight={700}>
                      {inspectAsset.key_size || inspectAsset.keySize ? `${inspectAsset.key_size || inspectAsset.keySize} bits` : 'N/A'}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" display="block">Category</Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ textTransform: 'capitalize' }}>
                      {inspectAsset.category || 'cryptographic'}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" display="block">Owner</Typography>
                    <Typography variant="body2" fontWeight={700}>{inspectAsset.owner || 'Platform Security'}</Typography>
                  </Grid>
                </Grid>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', border: 1, borderColor: 'divider' }}>
                  <Typography variant="caption" fontWeight={700} color="primary.main" display="block">
                    RECOMMENDED POST-QUANTUM ACTION
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {inspectAsset.quantum_safe || inspectAsset.quantumSafe
                      ? 'Asset already conforms to post-quantum security targets. Continue periodic key-rotation monitoring.'
                      : 'Schedule hybrid migration to NIST FIPS 203 (ML-KEM-768) for key encapsulation or FIPS 204 (ML-DSA-65) for digital signatures.'}
                  </Typography>
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setInspectAsset(null)}>Close</Button>
              <Button
                variant="contained"
                endIcon={<ArrowForward />}
                onClick={() => {
                  const id = inspectAsset.id;
                  setInspectAsset(null);
                  navigate(`/assets/${id}`);
                }}
              >
                Open Full Blueprint
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </PageFrame>
  );
};

export default Assets;
