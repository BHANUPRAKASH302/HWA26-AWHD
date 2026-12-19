import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Chip,
  Grid,
  Button,
  CircularProgress,
  Divider,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Stack,
} from '@mui/material';
import { ArrowBack, ContentCopy, CheckCircle, Shield, Warning } from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import PageFrame from '../components/PageFrame';
import { GlassCard } from '../components/ui';
import { inventoryService } from '../services/api';
import { tokens } from '../theme/tokens';

const AssetDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [targetPqc, setTargetPqc] = React.useState<'ML-KEM-768' | 'ML-DSA-65' | 'SLH-DSA-128s'>('ML-KEM-768');
  const [copiedConfig, setCopiedConfig] = React.useState(false);

  const pqcSnippets: Record<'ML-KEM-768' | 'ML-DSA-65' | 'SLH-DSA-128s', string> = {
    'ML-KEM-768': `# NIST FIPS 203 Hybrid Key Exchange (Nginx / OpenSSL 3.5+)
ssl_protocols TLSv1.3;
ssl_ecdh_curve X25519MLKEM768:X25519:secp384r1;
ssl_ciphers TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256;`,
    'ML-DSA-65': `# NIST FIPS 204 Post-Quantum Certificate & C2PA Signing
openssl genpkey -algorithm ML-DSA-65 -out pqc_signing_key.pem
openssl req -new -x509 -key pqc_signing_key.pem -days 365 -out pqc_cert.pem`,
    'SLH-DSA-128s': `# NIST FIPS 205 Stateless Hash-Based Long-Term Archive Signatures
openssl genpkey -algorithm SLH-DSA-SHA2-128s -out archive_root.pem
# Ideal for firmware, SBOM/CBOM attestation, and 20+ year code signing`,
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ['asset', id],
    queryFn: () => inventoryService.getAsset(id!).then(r => r.data),
    enabled: !!id,
    retry: 1,
  });

  const asset = (data as any)?.asset ?? data;

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight={400}>
        <CircularProgress size={36} thickness={3} />
      </Box>
    );
  }

  if (error || !asset) {
    return (
      <PageFrame
        eyebrow="Inventory"
        title="Asset Details"
        subtitle="Asset record could not be loaded."
        secondaryAction={
          <Button startIcon={<ArrowBack />} onClick={() => navigate('/assets')} variant="outlined">
            Back to Assets
          </Button>
        }
      >
        <GlassCard hover={false} glow={tokens.colors.rivicq[500]}>
          <Typography variant="body2" color="text.secondary">
            Asset not found or backend not connected. Connect the backend to view live asset details.
          </Typography>
        </GlassCard>
      </PageFrame>
    );
  }

  const riskLevel = asset.risk_level || asset.riskLevel || 'UNKNOWN';
  const quantumSafe = asset.quantum_safe || asset.quantumSafe || false;
  const algorithm = asset.algorithm || asset.crypto_algorithm || 'N/A';
  const keySize = asset.key_size || asset.keySize || 'N/A';
  const complianceScore = asset.compliance_score || asset.complianceScore || 75;

  const getRiskColor = (): 'success' | 'warning' | 'error' | 'default' => {
    switch (riskLevel.toUpperCase()) {
      case 'LOW': return 'success';
      case 'MEDIUM': return 'warning';
      case 'HIGH':
      case 'CRITICAL': return 'error';
      default: return 'default';
    }
  };

  return (
    <PageFrame
      eyebrow="Inventory"
      title={asset.name}
      subtitle={`${algorithm} · ${keySize}${typeof keySize === 'number' ? ' bits' : ''}`}
      badge={riskLevel}
      secondaryAction={
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/assets')} variant="outlined">
          Back
        </Button>
      }
    >
      <Box display="flex" gap={1} flexWrap="wrap" sx={{ mb: 0.5 }}>
        <Chip label={riskLevel} color={getRiskColor()} sx={{ fontWeight: 600 }} />
        <Chip
          label={quantumSafe ? 'Quantum Safe' : 'Quantum Vulnerable'}
          color={quantumSafe ? 'success' : 'error'}
          icon={quantumSafe ? <Shield /> : <Warning />}
          sx={{ fontWeight: 600 }}
        />
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <GlassCard hover={false} glow={tokens.colors.rivicq[500]} delay={0}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              Crypto Details
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <List dense disablePadding>
              <ListItem disableGutters>
                <ListItemText primary="Algorithm" secondary={algorithm} primaryTypographyProps={{ fontWeight: 600 }} />
              </ListItem>
              <ListItem disableGutters>
                <ListItemText primary="Key Size" secondary={`${keySize}${typeof keySize === 'number' ? ' bits' : ''}`} primaryTypographyProps={{ fontWeight: 600 }} />
              </ListItem>
              <ListItem disableGutters>
                <ListItemText primary="Cloud Provider" secondary={asset.cloud_provider || asset.cloudProvider || 'N/A'} primaryTypographyProps={{ fontWeight: 600 }} />
              </ListItem>
              <ListItem disableGutters>
                <ListItemText primary="Category" secondary={asset.category || 'N/A'} primaryTypographyProps={{ fontWeight: 600 }} />
              </ListItem>
            </List>
          </GlassCard>
        </Grid>

        <Grid item xs={12} md={6}>
          <GlassCard hover={false} glow={quantumSafe ? tokens.colors.crypto.low : tokens.colors.crypto.critical} delay={1}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              Risk Assessment
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <Box mb={2.5}>
              <Box display="flex" justifyContent="space-between" mb={1}>
                <Typography variant="body2" color="text.secondary">Compliance Score</Typography>
                <Typography variant="body2" fontWeight={700} sx={{ fontFamily: tokens.typography.mono }}>
                  {complianceScore}%
                </Typography>
              </Box>
              <LinearProgress variant="determinate" value={complianceScore} sx={{ height: 8, borderRadius: 4 }} />
            </Box>
            <Typography variant="body2" color="text.secondary" gutterBottom fontWeight={600}>
              Remediation Steps
            </Typography>
            <List dense disablePadding>
              {!quantumSafe && (
                <ListItem disableGutters>
                  <ListItemText primary="Migrate to post-quantum algorithm (CRYSTALS-Kyber or Dilithium)" />
                </ListItem>
              )}
              {algorithm.toUpperCase().includes('RSA') && typeof keySize === 'number' && keySize < 3072 && (
                <ListItem disableGutters>
                  <ListItemText primary="Upgrade RSA key size to at least 3072 bits" />
                </ListItem>
              )}
              <ListItem disableGutters>
                <ListItemText primary="Review key rotation policy" />
              </ListItem>
            </List>
          </GlassCard>
        </Grid>

        {asset.metadata && Object.keys(asset.metadata).length > 0 && (
          <Grid item xs={12}>
            <GlassCard hover={false} delay={2}>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                Metadata
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Grid container spacing={2}>
                {Object.entries(asset.metadata).map(([key, value]) => (
                  <Grid item xs={12} sm={6} md={4} key={key}>
                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      {key}
                    </Typography>
                    <Typography variant="body2" fontWeight={500}>{String(value)}</Typography>
                  </Grid>
                ))}
              </Grid>
            </GlassCard>
          </Grid>
        )}

        <Grid item xs={12}>
          <GlassCard hover={false} glow={tokens.colors.rivicq[500]} delay={3}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1.5} sx={{ mb: 2 }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>Interactive PQC Migration Blueprint</Typography>
                <Typography variant="caption" color="text.secondary">
                  Select a NIST Post-Quantum standard to generate a drop-in migration configuration for {asset.name}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {(['ML-KEM-768', 'ML-DSA-65', 'SLH-DSA-128s'] as const).map((alg) => (
                  <Chip
                    key={alg}
                    label={alg}
                    color={targetPqc === alg ? 'primary' : 'default'}
                    variant={targetPqc === alg ? 'filled' : 'outlined'}
                    onClick={() => setTargetPqc(alg)}
                    sx={{ fontWeight: 700, cursor: 'pointer' }}
                  />
                ))}
              </Stack>
            </Stack>
            <Box
              component="pre"
              sx={{
                p: 2,
                borderRadius: 2,
                bgcolor: (t) => (t.palette.mode === 'dark' ? '#0f172a' : '#f1f5f9'),
                color: tokens.colors.rivicq[600],
                fontFamily: tokens.typography.mono,
                fontSize: 12.5,
                overflowX: 'auto',
                border: 1,
                borderColor: 'divider',
                mb: 1.5,
              }}
            >
              {pqcSnippets[targetPqc]}
            </Box>
            <Button
              size="small"
              variant="outlined"
              startIcon={copiedConfig ? <CheckCircle /> : <ContentCopy />}
              color={copiedConfig ? 'success' : 'primary'}
              onClick={() => {
                navigator.clipboard?.writeText(pqcSnippets[targetPqc]).catch(() => {});
                setCopiedConfig(true);
                setTimeout(() => setCopiedConfig(false), 1800);
              }}
            >
              {copiedConfig ? 'Copied Configuration!' : `Copy ${targetPqc} Config`}
            </Button>
          </GlassCard>
        </Grid>
      </Grid>
    </PageFrame>
  );
};

export default AssetDetails;
