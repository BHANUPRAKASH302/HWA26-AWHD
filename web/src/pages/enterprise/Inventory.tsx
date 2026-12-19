import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  Add,
  ArrowForward,
  CheckCircle,
  Cloud,
  Delete,
  Download,
  GitHub,
  Memory,
  Refresh,
  Search,
  Security,
  Storage,
  Visibility,
  Warning,
} from '@mui/icons-material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { inventoryService, syncAPIBaseURL } from '../../services/api';
import { getEditionFromBackend } from '../../config/editions';
import PageFrame from '../../components/PageFrame';
import StatCard from '../../components/dashboard/StatCard';
import DashboardPanel from '../../components/dashboard/DashboardPanel';
import { EmptyState, GlassCard } from '../../components/ui';
import { categoryColor, chartGridStroke, chartTickFill, providerColor } from '../../theme/chartTheme';
import { tokens } from '../../theme/tokens';
import { downloadJSON } from '../../utils/reportExport';
import { normalizeAssets, normalizeSummary } from '../../data/workspaceDemo';

interface InventoryAsset {
  id: string;
  asset_id: string;
  name: string;
  category: string;
  algorithm: string;
  key_size?: number;
  cloud_provider: string;
  region: string;
  owner: string;
  risk_level: string;
  quantum_safe: boolean;
}

const TAB_CATEGORIES = ['', 'cryptographic', 'ai', 'hardware', 'software', 'infrastructure'];

const Inventory: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const gridStroke = chartGridStroke(theme);
  const tickFill = chartTickFill(theme);

  const [activeTab, setActiveTab] = useState(0);
  const [assets, setAssets] = useState<InventoryAsset[]>([]);
  const [rawSummary, setRawSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [cloudFilter, setCloudFilter] = useState('');
  const [pqcFilter, setPqcFilter] = useState<'all' | 'safe' | 'migrate'>('all');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [inspectAsset, setInspectAsset] = useState<InventoryAsset | null>(null);
  const [notice, setNotice] = useState('');
  const [newAsset, setNewAsset] = useState({
    name: '',
    category: 'cryptographic',
    algorithm: 'ML-KEM-768',
    cloud_provider: 'aws',
    region: 'us-east-1',
    quantum_safe: true,
  });

  const toInventoryRows = (raw: any): InventoryAsset[] => {
    const normalized = normalizeAssets(raw);
    return normalized.map((a: any, idx: number) => ({
      id: String(a.id || `asset-${idx + 1}`),
      asset_id: String(a.asset_id || a.id || `CBOM-${String(idx + 1).padStart(4, '0')}`),
      name: String(a.name || `Crypto Asset ${idx + 1}`),
      category: String(a.category || 'cryptographic').toLowerCase(),
      algorithm: String(a.algorithm || a.crypto_algorithm || 'RSA-2048'),
      key_size: a.key_size || a.keySize,
      cloud_provider: String(a.cloud_provider || a.cloudProvider || 'aws').toLowerCase(),
      region: String(a.region || 'us-east-1'),
      owner: String(a.owner || 'Platform Security'),
      risk_level: String(a.risk_level || a.riskLevel || 'MEDIUM').toUpperCase(),
      quantum_safe: Boolean(a.quantum_safe ?? a.quantumSafe),
    }));
  };

  const loadData = async () => {
    setLoading(true);
    try {
      await getEditionFromBackend().catch(() => null);
      syncAPIBaseURL();
      const [assetsResp, summaryResp] = await Promise.all([
        inventoryService.getAssets().catch(() => null),
        inventoryService.getInventorySummary().catch(() => null),
      ]);
      setAssets(toInventoryRows(assetsResp?.data));
      setRawSummary(summaryResp?.data || null);
    } catch {
      setAssets(toInventoryRows(null));
      setRawSummary(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summary = useMemo(() => {
    const base = normalizeSummary(rawSummary);
    const total = assets.length || base.total_assets;
    const safeCount = assets.length ? assets.filter((a) => a.quantum_safe).length : base.quantum_safe_count;
    const atRisk = assets.length
      ? assets.filter((a) => ['CRITICAL', 'HIGH'].includes(a.risk_level) || !a.quantum_safe).length
      : base.vulnerable_assets;

    const byCat: Record<string, number> = {};
    const byCloud: Record<string, number> = {};
    assets.forEach((a) => {
      byCat[a.category] = (byCat[a.category] || 0) + 1;
      byCloud[a.cloud_provider] = (byCloud[a.cloud_provider] || 0) + 1;
    });

    return {
      total_assets: total,
      quantum_safe_count: safeCount,
      quantum_safe_pct: total > 0 ? Math.round((safeCount / total) * 100) : 0,
      at_risk_count: atRisk,
      by_category: Object.keys(byCat).length ? byCat : base.by_category,
      by_cloud_provider: Object.keys(byCloud).length ? byCloud : base.by_cloud_provider,
    };
  }, [assets, rawSummary]);

  const effectiveCategory = TAB_CATEGORIES[activeTab] || '';

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((asset) => {
      if (effectiveCategory && asset.category !== effectiveCategory) return false;
      if (cloudFilter && !asset.cloud_provider.includes(cloudFilter)) return false;
      if (pqcFilter === 'safe' && !asset.quantum_safe) return false;
      if (pqcFilter === 'migrate' && asset.quantum_safe) return false;
      if (!q) return true;
      return (
        asset.name.toLowerCase().includes(q) ||
        asset.asset_id.toLowerCase().includes(q) ||
        asset.algorithm.toLowerCase().includes(q) ||
        asset.region.toLowerCase().includes(q) ||
        asset.owner.toLowerCase().includes(q)
      );
    });
  }, [assets, effectiveCategory, cloudFilter, pqcFilter, searchQuery]);

  const categoryChartData = useMemo(
    () =>
      Object.entries(summary.by_category).map(([name, value]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        key: name,
        value,
      })),
    [summary]
  );

  const cloudChartData = useMemo(
    () =>
      Object.entries(summary.by_cloud_provider)
        .filter(([, value]) => Number(value) > 0)
        .map(([name, value]) => ({
          name: name.toUpperCase().replace('_', ' '),
          raw: name,
          value: Number(value),
        })),
    [summary]
  );

  const handleDeleteAsset = async (id: string) => {
    setAssets((prev) => prev.filter((a) => a.id !== id));
    setNotice('Asset removed from inventory.');
    window.setTimeout(() => setNotice(''), 2500);
    try {
      await inventoryService.deleteAsset(id);
    } catch {
      /* optimistic delete */
    }
  };

  const handleCreateAsset = async () => {
    if (!newAsset.name.trim()) return;
    const created: InventoryAsset = {
      id: `custom-${Date.now().toString(36)}`,
      asset_id: `CBOM-${Math.floor(1000 + Math.random() * 9000)}`,
      name: newAsset.name.trim(),
      category: newAsset.category,
      algorithm: newAsset.algorithm,
      cloud_provider: newAsset.cloud_provider || 'aws',
      region: newAsset.region.trim() || 'us-east-1',
      owner: 'Enterprise Security',
      risk_level: newAsset.quantum_safe ? 'LOW' : 'HIGH',
      quantum_safe: newAsset.quantum_safe,
    };
    setAssets((prev) => [created, ...prev]);
    setCreateDialogOpen(false);
    setNewAsset({ name: '', category: 'cryptographic', algorithm: 'ML-KEM-768', cloud_provider: 'aws', region: 'us-east-1', quantum_safe: true });
    setNotice(`Added "${created.name}" to Enterprise Inventory.`);
    window.setTimeout(() => setNotice(''), 3000);

    try {
      await inventoryService.createAsset({
        name: created.name,
        category: created.category,
        algorithm: created.algorithm,
        cloud_provider: created.cloud_provider,
        region: created.region,
        quantum_safe: created.quantum_safe,
      });
    } catch {
      /* kept in UI state cleanly */
    }
  };

  const handleExportInventory = () => {
    downloadJSON(`rivicq-enterprise-cbom-inventory-${new Date().toISOString().slice(0, 10)}.json`, {
      bomFormat: 'CycloneDX',
      specVersion: '1.6',
      exported_at: new Date().toISOString(),
      summary,
      assets: filteredAssets,
    });
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'cryptographic': return <Security fontSize="small" color="primary" />;
      case 'ai': return <Memory fontSize="small" color="secondary" />;
      case 'hardware': return <Storage fontSize="small" />;
      case 'software': return <GitHub fontSize="small" />;
      case 'infrastructure': return <Cloud fontSize="small" color="info" />;
      default: return <Storage fontSize="small" />;
    }
  };

  const getRiskColor = (risk: string): 'error' | 'warning' | 'success' | 'default' => {
    if (risk === 'CRITICAL' || risk === 'HIGH') return 'error';
    if (risk === 'MEDIUM') return 'warning';
    if (risk === 'LOW') return 'success';
    return 'default';
  };

  return (
    <PageFrame
      eyebrow="Enterprise Inventory"
      title="Enterprise Asset Inventory"
      subtitle="Unified CBOM catalog spanning cryptographic keys, AI provenance models, hardware HSMs, software SBOMs, and cloud estates."
      badge={`${summary.total_assets} tracked`}
      action={
        <Button variant="contained" startIcon={<Add />} onClick={() => setCreateDialogOpen(true)}>
          Add Asset
        </Button>
      }
      secondaryAction={
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<Download />} onClick={handleExportInventory}>
            Export CBOM
          </Button>
          <Button variant="outlined" startIcon={<Refresh />} onClick={() => void loadData()}>
            Refresh
          </Button>
        </Stack>
      }
    >
      {notice && (
        <Alert severity="success" icon={<CheckCircle />} sx={{ mb: 2.5, borderRadius: 2 }} onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      {/* 1. Executive KPI Strip */}
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Total Enterprise Assets"
            value={summary.total_assets}
            icon={<Storage sx={{ fontSize: 20 }} />}
            accent={tokens.colors.rivicq[500]}
            delay={0}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Quantum Safe Estate"
            value={`${summary.quantum_safe_pct}%`}
            icon={<Security sx={{ fontSize: 20 }} />}
            accent={tokens.colors.crypto.low}
            trend={{ value: `${summary.quantum_safe_count} assets ready`, positive: true }}
            delay={1}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Needs PQC Migration"
            value={summary.at_risk_count}
            icon={<Warning sx={{ fontSize: 20 }} />}
            accent={tokens.colors.crypto.critical}
            delay={2}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard
            label="Cloud & HSM Providers"
            value={cloudChartData.length || 4}
            icon={<Cloud sx={{ fontSize: 20 }} />}
            accent={tokens.colors.crypto.quantum}
            delay={3}
          />
        </Grid>
      </Grid>

      {/* 2. Organized Analytics Charts Row */}
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={12} md={6}>
          <DashboardPanel title="Assets by Category" subtitle="Distribution across cryptographic, AI, hardware, software & cloud classes" delay={0}>
            <Box sx={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                  <RechartsTooltip />
                  <Bar dataKey="value" name="Assets" radius={[6, 6, 0, 0]}>
                    {categoryChartData.map((entry, idx) => (
                      <Cell key={entry.key} fill={categoryColor(entry.key, idx)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </DashboardPanel>
        </Grid>

        <Grid item xs={12} md={6}>
          <DashboardPanel title="Multi-Cloud & HSM Estate Distribution" subtitle="Active cryptographic footprint across AWS, GCP, Azure, and IBM Cloud" delay={1}>
            <Box sx={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={cloudChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {cloudChartData.map((entry) => (
                      <Cell key={entry.raw} fill={providerColor(entry.raw)} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Box>
          </DashboardPanel>
        </Grid>
      </Grid>

      {/* 3. Filterable Enterprise Inventory Table */}
      <GlassCard hover={false} padding={0} delay={2}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2, pt: 1 }}>
          <Tabs
            value={activeTab}
            onChange={(_, v) => setActiveTab(v)}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab label={`All Assets (${assets.length})`} />
            <Tab label={`Cryptographic (${summary.by_category.cryptographic || 0})`} />
            <Tab label={`AI Models (${summary.by_category.ai || 0})`} />
            <Tab label={`Hardware (${summary.by_category.hardware || 0})`} />
            <Tab label={`Software (${summary.by_category.software || 0})`} />
            <Tab label={`Infrastructure (${summary.by_category.infrastructure || 0})`} />
          </Tabs>
        </Box>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          alignItems={{ md: 'center' }}
          justifyContent="space-between"
          sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}
        >
          <TextField
            size="small"
            placeholder="Search by name, asset ID, algorithm, region, or owner…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
            }}
            sx={{ flex: 1, minWidth: 240 }}
          />

          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Cloud</InputLabel>
              <Select value={cloudFilter} label="Cloud" onChange={(e) => setCloudFilter(e.target.value)}>
                <MenuItem value="">All Clouds</MenuItem>
                <MenuItem value="aws">AWS</MenuItem>
                <MenuItem value="gcp">GCP</MenuItem>
                <MenuItem value="azure">Azure</MenuItem>
                <MenuItem value="ibm">IBM Cloud</MenuItem>
              </Select>
            </FormControl>

            {(['all', 'safe', 'migrate'] as const).map((status) => (
              <Chip
                key={status}
                size="small"
                label={status === 'all' ? 'All PQC' : status === 'safe' ? 'Quantum Safe' : 'Needs Migration'}
                color={pqcFilter === status ? 'primary' : 'default'}
                variant={pqcFilter === status ? 'filled' : 'outlined'}
                onClick={() => setPqcFilter(status)}
                sx={{ fontWeight: 600, cursor: 'pointer' }}
              />
            ))}
          </Stack>
        </Stack>

        {loading && <LinearProgress />}

        {filteredAssets.length === 0 ? (
          <Box sx={{ p: 4 }}>
            <EmptyState
              icon={<Storage />}
              title="No matching inventory assets"
              description="Try adjusting your category tab, cloud filter, or add a new cryptographic asset."
              action={{ label: 'Add Asset', onClick: () => setCreateDialogOpen(true) }}
            />
          </Box>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell><strong>Asset ID</strong></TableCell>
                  <TableCell><strong>Name</strong></TableCell>
                  <TableCell><strong>Category</strong></TableCell>
                  <TableCell><strong>Algorithm</strong></TableCell>
                  <TableCell><strong>Cloud / Region</strong></TableCell>
                  <TableCell><strong>Risk</strong></TableCell>
                  <TableCell><strong>PQC Status</strong></TableCell>
                  <TableCell align="right"><strong>Actions</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredAssets.map((asset) => (
                  <TableRow key={asset.id} hover>
                    <TableCell>
                      <Typography variant="caption" sx={{ fontFamily: tokens.typography.mono, color: 'text.secondary' }}>
                        {asset.asset_id}
                      </Typography>
                    </TableCell>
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
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        {getCategoryIcon(asset.category)}
                        <Typography variant="caption" sx={{ textTransform: 'capitalize', fontWeight: 600 }}>
                          {asset.category}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ fontFamily: tokens.typography.mono, fontWeight: 600 }}>
                        {asset.algorithm}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" fontWeight={600} display="block">
                        {asset.cloud_provider.toUpperCase().replace('_', ' ')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {asset.region}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={asset.risk_level} color={getRiskColor(asset.risk_level)} size="small" sx={{ fontWeight: 700, fontSize: '0.67rem' }} />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={asset.quantum_safe ? 'Quantum Safe' : 'Migrate'}
                        color={asset.quantum_safe ? 'success' : 'warning'}
                        variant="outlined"
                        size="small"
                        sx={{ fontWeight: 700, fontSize: '0.67rem' }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                        <Tooltip title="Inspect Asset">
                          <IconButton size="small" onClick={() => setInspectAsset(asset)}>
                            <Visibility fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Asset">
                          <IconButton size="small" color="error" onClick={() => void handleDeleteAsset(asset.id)}>
                            <Delete fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </GlassCard>

      {/* Add Asset Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 800 }}>Register Enterprise Crypto Asset</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Asset Name"
              placeholder="e.g. prod-payments-mlkem-root-key"
              value={newAsset.name}
              onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
              fullWidth
              size="small"
              required
            />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Category</InputLabel>
                  <Select
                    value={newAsset.category}
                    label="Category"
                    onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}
                  >
                    <MenuItem value="cryptographic">Cryptographic</MenuItem>
                    <MenuItem value="ai">AI Models</MenuItem>
                    <MenuItem value="hardware">Hardware (HSM)</MenuItem>
                    <MenuItem value="software">Software (SBOM)</MenuItem>
                    <MenuItem value="infrastructure">Infrastructure</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Algorithm</InputLabel>
                  <Select
                    value={newAsset.algorithm}
                    label="Algorithm"
                    onChange={(e) => {
                      const alg = e.target.value;
                      const safe = alg.includes('ML-') || alg.includes('SLH-') || alg.includes('AES-256');
                      setNewAsset({ ...newAsset, algorithm: alg, quantum_safe: safe });
                    }}
                  >
                    <MenuItem value="ML-KEM-768">ML-KEM-768 (FIPS 203 — PQC Safe)</MenuItem>
                    <MenuItem value="ML-DSA-65">ML-DSA-65 (FIPS 204 — PQC Safe)</MenuItem>
                    <MenuItem value="AES-256-GCM">AES-256-GCM (Quantum Resilient)</MenuItem>
                    <MenuItem value="RSA-2048">RSA-2048 (Transition Planned)</MenuItem>
                    <MenuItem value="ECDSA-P256">ECDSA P-256 (Transition Planned)</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Cloud Provider</InputLabel>
                  <Select
                    value={newAsset.cloud_provider}
                    label="Cloud Provider"
                    onChange={(e) => setNewAsset({ ...newAsset, cloud_provider: e.target.value })}
                  >
                    <MenuItem value="aws">AWS</MenuItem>
                    <MenuItem value="gcp">GCP</MenuItem>
                    <MenuItem value="azure">Azure</MenuItem>
                    <MenuItem value="ibm_cloud">IBM Cloud</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Region"
                  value={newAsset.region}
                  onChange={(e) => setNewAsset({ ...newAsset, region: e.target.value })}
                  fullWidth
                  size="small"
                />
              </Grid>
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
          <Button onClick={() => void handleCreateAsset()} variant="contained" disabled={!newAsset.name.trim()}>
            Create Asset
          </Button>
        </DialogActions>
      </Dialog>

      {/* Asset Inspect Dialog */}
      <Dialog open={Boolean(inspectAsset)} onClose={() => setInspectAsset(null)} fullWidth maxWidth="sm">
        {inspectAsset && (
          <>
            <DialogTitle sx={{ fontWeight: 800 }}>{inspectAsset.name}</DialogTitle>
            <DialogContent dividers>
              <Stack spacing={1.75}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip label={inspectAsset.asset_id} size="small" variant="outlined" />
                  <Chip label={inspectAsset.risk_level} color={getRiskColor(inspectAsset.risk_level)} size="small" sx={{ fontWeight: 700 }} />
                  <Chip label={inspectAsset.quantum_safe ? 'Quantum Safe' : 'Needs PQC Migration'} color={inspectAsset.quantum_safe ? 'success' : 'warning'} size="small" variant="outlined" />
                </Stack>
                <Grid container spacing={1.5}>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" display="block">Algorithm</Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ fontFamily: tokens.typography.mono }}>{inspectAsset.algorithm}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" display="block">Cloud &amp; Region</Typography>
                    <Typography variant="body2" fontWeight={700}>{inspectAsset.cloud_provider.toUpperCase()} · {inspectAsset.region}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" display="block">Category</Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ textTransform: 'capitalize' }}>{inspectAsset.category}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary" display="block">Owner</Typography>
                    <Typography variant="body2" fontWeight={700}>{inspectAsset.owner}</Typography>
                  </Grid>
                </Grid>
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
                Migration Blueprint
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </PageFrame>
  );
};

export default Inventory;
