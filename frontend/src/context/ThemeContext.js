import React, { createContext, useContext, useMemo, useState } from "react";
import { CssBaseline, ThemeProvider as MuiThemeProvider, createTheme } from "@mui/material";
import { alpha } from "@mui/material/styles";

const ThemeContext = createContext();

export function AppThemeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem("nyumbaiq-theme") || "light");

  const toggleMode = () => {
    setMode((current) => {
      const next = current === "light" ? "dark" : "light";
      localStorage.setItem("nyumbaiq-theme", next);
      return next;
    });
  };

  const theme = useMemo(() => {
    const palette = {
      mode,
      primary: {
        main: mode === "light" ? "#10B981" : "#059669",
        dark: mode === "light" ? "#047857" : "#10B981",
        contrastText: mode === "light" ? "#042F2E" : "#FFFFFF"
      },
      secondary: { main: mode === "light" ? "#23383d" : "#8aa5a4" },
      background: {
        default: mode === "light" ? "#F8FAFC" : "#090D16",
        paper: mode === "light" ? "#FFFFFF" : "#111827"
      },
      text: {
        primary: mode === "light" ? "#0F172A" : "#F8FAFC",
        secondary: mode === "light" ? "#475569" : "#94A3B8"
      },
      divider: mode === "light" ? "rgba(15, 23, 42, 0.10)" : "rgba(148, 163, 184, 0.16)"
    };

    return createTheme({
      palette,
      shape: { borderRadius: 12 },
      typography: { fontFamily: "Inter, Segoe UI, Arial, sans-serif" },
      components: {
        MuiCssBaseline: {
          styleOverrides: {
            ":root": {
              "--nyumbaiq-background-default": palette.background.default,
              "--nyumbaiq-background-paper": palette.background.paper,
              "--nyumbaiq-text-primary": palette.text.primary,
              "--nyumbaiq-primary-main": palette.primary.main,
              "--nyumbaiq-primary-contrast": palette.primary.contrastText
            }
          }
        },
        MuiButton: {
          styleOverrides: {
            root: { textTransform: "none", fontWeight: 700 },
            outlinedPrimary: { color: mode === "dark" ? "#10B981" : "#047857", borderColor: mode === "dark" ? "#10B981" : "#047857" },
            textPrimary: { color: mode === "dark" ? "#10B981" : "#047857" }
          },
        },
        MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
        MuiOutlinedInput: {
          styleOverrides: {
            root: {
              "& .MuiOutlinedInput-notchedOutline": { borderColor: mode === "dark" ? "rgba(148, 163, 184, 0.28)" : "rgba(15, 23, 42, 0.23)" },
              "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: mode === "dark" ? "#CBD5E1" : "#64748B" },
              "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: mode === "dark" ? "#10B981" : "#047857" }
            },
            input: {
              color: mode === "dark" ? "#F8FAFC" : "#0F172A",
              "&::placeholder": { color: mode === "dark" ? "#94A3B8" : "#475569", opacity: 1 }
            }
          }
        },
        MuiInputLabel: {
          styleOverrides: {
            root: {
              color: mode === "dark" ? "#94A3B8" : "#475569",
              "&.Mui-focused": { color: mode === "dark" ? "#10B981" : "#047857" }
            }
          }
        },
        MuiTableCell: {
          styleOverrides: {
            root: {
              borderBottomColor: mode === "dark" ? "rgba(148, 163, 184, 0.16)" : "rgba(15, 23, 42, 0.10)",
              verticalAlign: "middle"
            },
            head: {
              color: mode === "dark" ? "#F8FAFC" : "#0F172A",
              backgroundColor: mode === "dark" ? "#1E293B" : "#F1F5F9",
              fontWeight: 700
            }
          }
        },
        MuiTableRow: {
          styleOverrides: {
            root: { "&:hover": { backgroundColor: mode === "dark" ? "rgba(148, 163, 184, 0.08)" : "rgba(15, 23, 42, 0.04)" } }
          }
        },
        MuiTab: {
          styleOverrides: {
            root: { color: mode === "dark" ? "#94A3B8" : "#475569", "&.Mui-selected": { color: mode === "dark" ? "#10B981" : "#047857" } }
          }
        },
        MuiChip: {
          styleOverrides: {
            root: { whiteSpace: "nowrap" }
          }
        },
        MuiDialogTitle: {
          styleOverrides: {
            root: { padding: "20px" }
          }
        },
        MuiDialogContent: {
          styleOverrides: {
            root: { paddingTop: "16px" }
          }
        },
        MuiDialogActions: {
          styleOverrides: {
            root: { padding: "16px", gap: "8px" }
          }
        },
        MuiDialog: {
          styleOverrides: {
            paper: {
              border: "1px solid",
              borderColor: mode === "dark" ? "rgba(148, 163, 184, 0.16)" : "rgba(15, 23, 42, 0.10)"
            }
          }
        },
        MuiBackdrop: {
          styleOverrides: {
            root: {
              backgroundColor: alpha(
                mode === "dark" ? palette.background.default : palette.text.primary,
                mode === "dark" ? 0.72 : 0.42
              )
            }
          }
        }
      }
    });
  }, [mode]);

  return (
    <ThemeContext.Provider value={{ mode, toggleMode }}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  );
}

export const useAppTheme = () => useContext(ThemeContext);
