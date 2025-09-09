"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
  Container,
  Typography,
  Card,
  CardContent,
  Box,
  Alert,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  CircularProgress,
  Grid,
  Divider,
} from "@mui/material";
import {
  Refresh as RefreshIcon,
  Home as HomeIcon,
  Launch as LaunchIcon,
} from "@mui/icons-material";
import { getUrlStats, UrlStats } from "../../services/api";
import { logInteraction, logError } from "../../lib/logger";

export default function StatsPage() {
  const searchParams = useSearchParams();
  const [stats, setStats] = useState<UrlStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shortcode, setShortcode] = useState<string>("");

  useEffect(() => {
    const code = searchParams.get("code");
    if (code) {
      setShortcode(code);
      fetchStats(code);
    }
    logInteraction("Stats page loaded", code || "no code");
  }, [searchParams]);

  const fetchStats = async (code: string) => {
    if (!code) return;
    
    setLoading(true);
    setError(null);
    
    try {
      await logInteraction("Fetching stats", code);
      const data = await getUrlStats(code);
      setStats(data);
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || err.message || "Failed to fetch stats";
      setError(errorMsg);
      await logError(errorMsg, "fetchStats");
    } finally {
      setLoading(false);
    }
  };

  const refreshStats = () => {
    if (shortcode) {
      fetchStats(shortcode);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const copyShortLink = async () => {
    if (stats) {
      const shortLink = `http://localhost:4000/${stats.shortcode}`;
      try {
        await navigator.clipboard.writeText(shortLink);
        await logInteraction("Copied short link", shortLink);
      } catch (err) {
        await logError("Failed to copy short link", "copyShortLink");
      }
    }
  };

  if (!shortcode) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Alert severity="warning">
          No shortcode provided. Please provide a shortcode in the URL parameter.
        </Alert>
        <Box sx={{ mt: 2 }}>
          <Button variant="contained" href="/" startIcon={<HomeIcon />}>
            Go Home
          </Button>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
        <Typography variant="h3" component="h1">
          URL Analytics
        </Typography>
        <Box sx={{ display: "flex", gap: 2 }}>
          <Button
            variant="outlined"
            onClick={refreshStats}
            disabled={loading}
            startIcon={loading ? <CircularProgress size={20} /> : <RefreshIcon />}
          >
            Refresh
          </Button>
          <Button variant="contained" href="/" startIcon={<HomeIcon />}>
            Home
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {loading && !stats ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress />
        </Box>
      ) : stats ? (
        <>
          {/* Overview Card */}
          <Card elevation={3} sx={{ mb: 4 }}>
            <CardContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Typography variant="h5" gutterBottom>
                    Short URL Overview
                  </Typography>
                  <Typography variant="h6" color="primary" gutterBottom>
                    http://localhost:4000/{stats.shortcode}
                  </Typography>
                  <Typography variant="body1" color="text.secondary" sx={{ wordBreak: "break-all" }}>
                    → {stats.originalURL}
                  </Typography>
                  <Box sx={{ mt: 2, display: "flex", gap: 1 }}>
                    <Button size="small" onClick={copyShortLink}>
                      Copy Link
                    </Button>
                    <Button 
                      size="small" 
                      component="a" 
                      href={`http://localhost:4000/${stats.shortcode}`}
                      target="_blank"
                      startIcon={<LaunchIcon />}
                    >
                      Visit
                    </Button>
                  </Box>
                </Grid>
                
                <Grid item xs={12} md={6}>
                  <Typography variant="h5" gutterBottom>
                    Quick Stats
                  </Typography>
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    <Chip 
                      label={`Total Clicks: ${stats.totalClicks}`} 
                      color="primary" 
                      size="medium"
                    />
                    <Chip 
                      label={`Created: ${formatTimestamp(stats.createdAt)}`} 
                      color="info" 
                      size="medium"
                    />
                    <Chip 
                      label={`Expires: ${formatTimestamp(stats.expiry)}`} 
                      color={stats.isExpired ? "error" : "success"} 
                      size="medium"
                    />
                    {stats.isExpired && (
                      <Chip label="EXPIRED" color="error" variant="filled" />
                    )}
                  </Box>
                </Grid>
              </Grid>
            </CardContent>
          </Card>

          {/* Click Details */}
          <Paper elevation={3} sx={{ p: 3 }}>
            <Typography variant="h5" gutterBottom>
              Click Details ({stats.clicks.length})
            </Typography>
            
            {stats.clicks.length === 0 ? (
              <Alert severity="info">
                No clicks recorded yet. Share your short URL to start tracking!
              </Alert>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Timestamp</TableCell>
                      <TableCell>Referrer</TableCell>
                      <TableCell>Location</TableCell>
                      <TableCell>User Agent</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {stats.clicks.map((click, index) => (
                      <TableRow key={click.id} hover>
                        <TableCell>
                          <Typography variant="body2">
                            {formatTimestamp(click.timestamp)}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip 
                            label={click.referrer} 
                            size="small" 
                            color={click.referrer === "Direct" ? "default" : "primary"}
                          />
                        </TableCell>
                        <TableCell>
                          <Chip label={click.location} size="small" color="secondary" />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ 
                            maxWidth: 200, 
                            overflow: "hidden", 
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap"
                          }}>
                            {click.userAgent}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </>
      ) : null}

      {/* Footer */}
      <Box sx={{ mt: 4, textAlign: "center" }}>
        <Divider sx={{ mb: 2 }} />
        <Typography variant="body2" color="text.secondary">
          Real-time analytics powered by URL Shortener Service
        </Typography>
      </Box>
    </Container>
  );
}
