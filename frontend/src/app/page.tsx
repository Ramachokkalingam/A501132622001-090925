"use client";

import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Container,
  Typography,
  Button,
  TextField,
  Grid,
  Card,
  CardContent,
  Box,
  Alert,
  Chip,
  IconButton,
  Paper,
  Divider,
  Link as MuiLink,
  CircularProgress,
} from "@mui/material";
import {
  Add as AddIcon,
  Remove as RemoveIcon,
  ContentCopy as CopyIcon,
  Launch as LaunchIcon,
  Analytics as AnalyticsIcon,
} from "@mui/icons-material";
import { createShortUrl, CreateUrlResponse } from "../services/api";
import { logInteraction, logError } from "../lib/logger";

// Validation schema for the form
const UrlRowSchema = z.object({
  url: z.string().url("Please enter a valid URL"),
  validity: z.union([
    z.string().transform((val) => parseInt(val, 10)),
    z.number()
  ]).optional(),
  shortcode: z.string()
    .regex(/^[a-zA-Z0-9]*$/, "Shortcode can only contain letters and numbers")
    .min(0)
    .max(20, "Shortcode must be 20 characters or less")
    .optional()
    .or(z.literal(""))
});

const FormSchema = z.object({
  items: z.array(UrlRowSchema).min(1, "At least one URL is required").max(5, "Maximum 5 URLs allowed")
});

type FormData = z.infer<typeof FormSchema>;

export default function Home() {
  const [results, setResults] = useState<CreateUrlResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FormData>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      items: [{ url: "", validity: 30, shortcode: "" }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items"
  });

  useEffect(() => {
    logInteraction("Page loaded", "URL Shortener");
    
    // Load saved results from localStorage
    const saved = localStorage.getItem("shortener_results");
    if (saved) {
      try {
        setResults(JSON.parse(saved));
      } catch (e) {
        // Ignore invalid JSON
      }
    }
  }, []);

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    setError(null);
    
    try {
      await logInteraction("Submit form", `${data.items.length} URLs`);
      
      // Process all URLs
      const promises = data.items.map(item => 
        createShortUrl({
          url: item.url,
          validity: item.validity || 30,
          shortcode: item.shortcode || undefined
        })
      );

      const responses = await Promise.all(promises);
      setResults(responses);
      
      // Save to localStorage
      localStorage.setItem("shortener_results", JSON.stringify(responses));
      
      await logInteraction("URLs created successfully", `${responses.length} URLs`);
      
      // Reset form
      form.reset({
        items: [{ url: "", validity: 30, shortcode: "" }]
      });
      
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || err.message || "Failed to create short URLs";
      setError(errorMsg);
      await logError(errorMsg, "Form submission");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      await logInteraction("Copied to clipboard", text);
    } catch (err) {
      await logError("Failed to copy to clipboard", "copyToClipboard");
    }
  };

  const clearResults = () => {
    setResults([]);
    localStorage.removeItem("shortener_results");
    logInteraction("Cleared results");
  };

  const addNewRow = () => {
    if (fields.length < 5) {
      append({ url: "", validity: 30, shortcode: "" });
      logInteraction("Added new URL row");
    }
  };

  const removeRow = (index: number) => {
    if (fields.length > 1) {
      remove(index);
      logInteraction("Removed URL row", `Index: ${index}`);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ textAlign: "center", mb: 4 }}>
        <Typography variant="h3" component="h1" gutterBottom>
          URL Shortener
        </Typography>
        <Typography variant="h6" color="text.secondary" gutterBottom>
          Create up to 5 short URLs with custom validity and optional shortcodes
        </Typography>
      </Box>

      {/* URL Creation Form */}
      <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
        <Typography variant="h5" gutterBottom>
          Create Short URLs
        </Typography>
        
        <Box component="form" onSubmit={form.handleSubmit(onSubmit)}>
          {fields.map((field, index) => (
            <Card key={field.id} variant="outlined" sx={{ mb: 2, p: 2 }}>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Long URL"
                    placeholder="https://example.com/very/long/url"
                    {...form.register(`items.${index}.url`)}
                    error={!!form.formState.errors.items?.[index]?.url}
                    helperText={form.formState.errors.items?.[index]?.url?.message}
                    required
                  />
                </Grid>
                
                <Grid item xs={6} md={2}>
                  <TextField
                    fullWidth
                    label="Validity (min)"
                    type="number"
                    inputProps={{ min: 1, max: 10080 }}
                    {...form.register(`items.${index}.validity`)}
                    error={!!form.formState.errors.items?.[index]?.validity}
                    helperText={form.formState.errors.items?.[index]?.validity?.message || "Default: 30"}
                  />
                </Grid>
                
                <Grid item xs={6} md={3}>
                  <TextField
                    fullWidth
                    label="Custom Shortcode"
                    placeholder="mycode123"
                    {...form.register(`items.${index}.shortcode`)}
                    error={!!form.formState.errors.items?.[index]?.shortcode}
                    helperText={form.formState.errors.items?.[index]?.shortcode?.message || "Optional"}
                  />
                </Grid>
                
                <Grid item xs={12} md={1}>
                  <IconButton
                    color="error"
                    onClick={() => removeRow(index)}
                    disabled={fields.length === 1}
                    aria-label="Remove URL"
                  >
                    <RemoveIcon />
                  </IconButton>
                </Grid>
              </Grid>
            </Card>
          ))}

          <Box sx={{ mt: 2, display: "flex", gap: 2, flexWrap: "wrap" }}>
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={addNewRow}
              disabled={fields.length >= 5}
            >
              Add URL ({fields.length}/5)
            </Button>
            
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={loading}
              startIcon={loading ? <CircularProgress size={20} /> : null}
            >
              {loading ? "Creating..." : "Create Short URLs"}
            </Button>
            
            {results.length > 0 && (
              <Button
                variant="outlined"
                color="secondary"
                onClick={clearResults}
              >
                Clear Results
              </Button>
            )}
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </Paper>

      {/* Results Section */}
      {results.length > 0 && (
        <Paper elevation={3} sx={{ p: 3 }}>
          <Typography variant="h5" gutterBottom>
            Created Short URLs ({results.length})
          </Typography>
          
          {results.map((result, index) => (
            <Card key={index} variant="outlined" sx={{ mb: 2 }}>
              <CardContent>
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} md={6}>
                    <Typography variant="h6" color="primary" gutterBottom>
                      {result.shortLink}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-all" }}>
                      → {result.originalUrl}
                    </Typography>
                  </Grid>
                  
                  <Grid item xs={12} md={3}>
                    <Chip 
                      label={`Expires: ${new Date(result.expiry).toLocaleString()}`}
                      color="info"
                      size="small"
                    />
                  </Grid>
                  
                  <Grid item xs={12} md={3}>
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <IconButton
                        size="small"
                        onClick={() => copyToClipboard(result.shortLink)}
                        title="Copy to clipboard"
                      >
                        <CopyIcon />
                      </IconButton>
                      
                      <IconButton
                        size="small"
                        component="a"
                        href={result.shortLink}
                        target="_blank"
                        title="Open in new tab"
                      >
                        <LaunchIcon />
                      </IconButton>
                      
                      <IconButton
                        size="small"
                        component="a"
                        href={`/stats?code=${result.shortcode}`}
                        title="View analytics"
                      >
                        <AnalyticsIcon />
                      </IconButton>
                    </Box>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          ))}
        </Paper>
      )}

      {/* Footer */}
      <Box sx={{ mt: 4, textAlign: "center" }}>
        <Divider sx={{ mb: 2 }} />
        <Typography variant="body2" color="text.secondary">
          URL Shortener Service • Built by Ramachokkalingam S A
        </Typography>
      </Box>
    </Container>
  );
}
