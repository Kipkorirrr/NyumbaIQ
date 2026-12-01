import React, { useState } from "react";
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Stack,
  Alert,
  CircularProgress
} from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import api from "../../api";

// Styled card wrapper
const Card = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(4),
  backgroundColor: theme => theme.palette.background.paper,
  borderRadius: theme.shape.borderRadius,
  maxWidth: 600,
  margin: "auto"
}));

// Photo thumbnail
const Thumb = styled("img")(({ theme }) => ({
  width: 72,
  height: 72,
  objectFit: "cover",
  borderRadius: 4,
  boxShadow: `0 1px 4px ${alpha(theme.palette.common.black, 0.2)}`
}));

export default function MaintenanceForm() {
  const [form, setForm] = useState({ description: "", photos: [] });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    if (name === "photos") {
      setForm((prev) => ({ ...prev, photos: Array.from(files) }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const data = new FormData();
    data.append("description", form.description);
    form.photos.forEach((file) => data.append("photos", file));

    try {
      // Axios interceptor will attach Authorization header
      await api.post("/maintenance", data);
      setMessage("Issue reported successfully!");
      setTimeout(() => navigate("/tenant"), 1200);
    } catch (err) {
      console.error(err);
      const errMsg =
        err.response?.data?.error ||
        err.message ||
        "Unable to submit—please retry.";
      setMessage(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card elevation={3}>
      <Typography variant="h6" gutterBottom>
        Tell us what’s wrong
      </Typography>

      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2}>
          <TextField
            name="description"
            label="Issue Description"
            variant="outlined"
            multiline
            rows={4}
            required
            value={form.description}
            onChange={handleChange}
            fullWidth
          />

          <Button variant="outlined" component="label">
            Upload Photos
            <input
              hidden
              name="photos"
              type="file"
              accept="image/*"
              multiple
              onChange={handleChange}
            />
          </Button>

          {form.photos.length > 0 && (
            <Stack direction="row" spacing={1} flexWrap="wrap">
              {form.photos.map((file, i) => (
                <Thumb key={i} src={URL.createObjectURL(file)} alt={`preview-${i}`} />
              ))}
            </Stack>
          )}

          <Box sx={{ position: "relative" }}>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              disabled={loading}
            >
              {loading ? "Submitting..." : "Submit Request"}
            </Button>
            {loading && (
              <CircularProgress
                size={24}
                sx={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  mt: "-12px",
                  ml: "-12px"
                }}
              />
            )}
          </Box>

          {message && (
            <Alert severity={message.includes("success") ? "success" : "error"}>
              {message}
            </Alert>
          )}
        </Stack>
      </Box>
    </Card>
  );
}