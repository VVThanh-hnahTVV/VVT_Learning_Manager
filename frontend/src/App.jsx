import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import Box from "@mui/material/Box";
import Snackbar from "@mui/material/Snackbar";

import { AppContext } from "./AppContext.jsx";
import { buildTheme, getInitialMode } from "./theme.js";
import { getSeason, getSeasonByKey } from "./season.js";
import { api } from "./api.js";
import Topbar from "./components/Topbar.jsx";
import Dashboard from "./views/Dashboard.jsx";
import CourseView from "./views/CourseView.jsx";
import SeasonalOverlay from "./components/SeasonalOverlay.jsx";

function loadPanes() {
  let left = "open",
    right = "open";
  try {
    if (localStorage.getItem("ch_left") === "closed") left = "closed";
    if (localStorage.getItem("ch_right") === "closed") right = "closed";
  } catch (e) {}
  return { left, right };
}

export default function App() {
  const [mode, setMode] = useState(getInitialMode);
  const [config, setConfig] = useState(null);
  const [route, setRoute] = useState({ view: "dashboard" });
  const [crumb, setCrumb] = useState([]);
  const [panes, setPanes] = useState(loadPanes);
  const [toastMsg, setToastMsg] = useState("");
  const [toastOpen, setToastOpen] = useState(false);

  const [seasonKey, setSeasonKey] = useState(() => {
    try {
      return localStorage.getItem("ch_season") || "auto";
    } catch (e) {
      return "auto";
    }
  });
  const season = useMemo(
    () => (seasonKey === "auto" ? getSeason(new Date()) : getSeasonByKey(seasonKey) || getSeason(new Date())),
    [seasonKey]
  );
  const setSeasonPreview = useCallback((key) => {
    setSeasonKey(key);
    try {
      localStorage.setItem("ch_season", key);
    } catch (e) {}
  }, []);
  const theme = useMemo(() => buildTheme(mode, season), [mode, season]);

  const toast = useCallback((msg) => {
    setToastMsg(msg);
    setToastOpen(true);
  }, []);

  const navigate = useCallback((r) => {
    setRoute(r);
    window.scrollTo?.(0, 0);
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((m) => {
      const next = m === "light" ? "dark" : "light";
      try {
        localStorage.setItem("ch_theme", next);
      } catch (e) {}
      document.documentElement.setAttribute("data-theme", next);
      return next;
    });
  }, []);

  const togglePane = useCallback((side) => {
    setPanes((p) => {
      const next = { ...p, [side]: p[side] === "open" ? "closed" : "open" };
      try {
        localStorage.setItem(side === "left" ? "ch_left" : "ch_right", next[side]);
      } catch (e) {}
      return next;
    });
  }, []);

  useEffect(() => {
    api("/api/config")
      .then(setConfig)
      .catch(() => toast("Không kết nối được server"));
  }, [toast]);

  useEffect(() => {
    const onKey = (e) => {
      if (route.view !== "course") return;
      if (e.altKey && e.key === "1") {
        e.preventDefault();
        togglePane("left");
      } else if (e.altKey && e.key === "2") {
        e.preventDefault();
        togglePane("right");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [route.view, togglePane]);

  const ctx = {
    config,
    mode,
    toggleTheme,
    toast,
    route,
    navigate,
    crumb,
    setCrumb,
    panes,
    togglePane,
    season,
    seasonKey,
    setSeasonPreview,
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppContext.Provider value={ctx}>
        <Box sx={{ display: "flex", flexDirection: "column", height: "100vh" }}>
          <Topbar />
          <Box component="main" sx={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
            {route.view === "dashboard" && <Dashboard />}
            {(route.view === "course" || route.view === "knowledge") && (
              <CourseView
                key={route.courseId}
                courseId={route.courseId}
                initialLessonId={route.view === "course" ? route.lessonId : null}
                showKnowledgeFull={route.view === "knowledge"}
              />
            )}
          </Box>
        </Box>
        {route.view === "dashboard" && <SeasonalOverlay season={season} />}
        <Snackbar
          open={toastOpen}
          autoHideDuration={2400}
          onClose={() => setToastOpen(false)}
          anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
          message={toastMsg}
        />
      </AppContext.Provider>
    </ThemeProvider>
  );
}
