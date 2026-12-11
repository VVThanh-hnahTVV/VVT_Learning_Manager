import { useEffect, useMemo, useState } from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Stack from "@mui/material/Stack";
import LinearProgress from "@mui/material/LinearProgress";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Avatar from "@mui/material/Avatar";
import CircularProgress from "@mui/material/CircularProgress";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import SearchIcon from "@mui/icons-material/Search";
import ViewModuleIcon from "@mui/icons-material/ViewModule";
import ViewListIcon from "@mui/icons-material/ViewList";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import AutorenewOutlinedIcon from "@mui/icons-material/AutorenewOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import LibraryBooksOutlinedIcon from "@mui/icons-material/LibraryBooksOutlined";
import { Gauge, gaugeClasses } from "@mui/x-charts/Gauge";
import { BarChart } from "@mui/x-charts/BarChart";

import { useApp } from "../AppContext.jsx";
import { api } from "../api.js";
import { baseTitle } from "../util.js";
import { SEASONS } from "../season.js";

function statusOf(c) {
  if (c.progress_pct >= 100) return "done";
  if (c.progress_pct > 0 || c.continue_lesson) return "doing";
  return "todo";
}

function StatTile({ icon, value, label, color }) {
  return (
    <Card variant="outlined" sx={{ p: 2, display: "flex", alignItems: "center", gap: 1.5 }}>
      <Avatar variant="rounded" sx={{ bgcolor: (color || "primary") + ".main", color: "#fff", width: 40, height: 40 }}>
        {icon}
      </Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1 }}>{value}</Typography>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
      </Box>
    </Card>
  );
}

function CourseCard({ c, onOpen }) {
  return (
    <Card variant="outlined" sx={{ height: "100%" }}>
      <CardActionArea onClick={onOpen} sx={{ p: 2, height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch", gap: 1.2 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
          <Typography sx={{ fontWeight: 600, fontSize: 15, lineHeight: 1.3 }}>{c.name}</Typography>
          <Typography sx={{ fontWeight: 700, color: "success.main" }}>{c.progress_pct}%</Typography>
        </Box>
        <LinearProgress variant="determinate" value={c.progress_pct} color="success" sx={{ height: 7, borderRadius: 5, bgcolor: "action.hover" }} />
        <Box sx={{ mt: "auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Typography variant="caption" color="text.secondary">{c.completed_lessons}/{c.total_lessons} bài</Typography>
          <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 600 }}>
            {c.continue_lesson ? "Tiếp tục" : c.progress_pct ? "Xem tiếp" : "Bắt đầu"}
          </Typography>
        </Box>
      </CardActionArea>
    </Card>
  );
}

function HomeSidebar({ section, onSection, season, seasonKey, onSeasonPreview }) {
  const items = [
    { key: "stats", label: "Thống kê", icon: <InsightsOutlinedIcon /> },
    { key: "courses", label: "Khóa học", icon: <LibraryBooksOutlinedIcon /> },
  ];
  return (
    <Box
      sx={{
        width: { xs: 190, md: 230 },
        flexShrink: 0,
        borderRight: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        display: "flex",
        flexDirection: "column",
        p: 1.5,
        gap: 1.5,
      }}
    >
      <Card variant="outlined" sx={{ p: 1.5, display: "flex", alignItems: "center", gap: 1.2, bgcolor: season.accent + "22", borderColor: season.accent + "66" }}>
        <Box sx={{ fontSize: 26, lineHeight: 1 }}>{season.emoji}</Box>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{season.label}</Typography>
          <Typography variant="caption" color="text.secondary">{season.note}</Typography>
        </Box>
      </Card>

      <List sx={{ py: 0 }}>
        {items.map((it) => (
          <ListItemButton
            key={it.key}
            selected={section === it.key}
            onClick={() => onSection(it.key)}
            sx={{ borderRadius: 1.5, mb: 0.5 }}
          >
            <ListItemIcon sx={{ minWidth: 38, color: section === it.key ? "primary.main" : "text.secondary" }}>{it.icon}</ListItemIcon>
            <ListItemText primaryTypographyProps={{ fontWeight: section === it.key ? 700 : 500 }}>{it.label}</ListItemText>
          </ListItemButton>
        ))}
      </List>

      <Box sx={{ mt: "auto" }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.8 }}>
          Xem trước mùa
        </Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={seasonKey}
          onChange={(e, v) => v && onSeasonPreview(v)}
          sx={{ flexWrap: "wrap", gap: 0.5, "& .MuiToggleButton-root": { borderRadius: 1.5, px: 1, border: 1, borderColor: "divider" } }}
        >
          {SEASONS.map((s) => (
            <ToggleButton key={s.key} value={s.key} title={s.label} sx={{ fontSize: 16, minWidth: 38 }}>
              {s.emoji}
            </ToggleButton>
          ))}
          <ToggleButton value="auto" sx={{ fontSize: 11, fontWeight: 600 }}>
            Tự động
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>
    </Box>
  );
}

function StatsSection({ stats, chartData, primary }) {
  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>Thống kê học tập</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Tổng quan tiến độ trên tất cả khóa học.</Typography>

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "280px 1fr" } }}>
        <Card variant="outlined" sx={{ p: 2, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1 }}>
          <Typography variant="overline" color="text.secondary">Hoàn thành chung</Typography>
          <Gauge
            width={190}
            height={160}
            value={stats.pct}
            startAngle={-110}
            endAngle={110}
            text={({ value }) => `${value}%`}
            sx={{ [`& .${gaugeClasses.valueText}`]: { fontSize: 26, fontWeight: 700 }, [`& .${gaugeClasses.valueArc}`]: { fill: primary } }}
          />
          <Typography variant="caption" color="text.secondary">{stats.done}/{stats.totalLessons} bài trên tất cả khóa</Typography>
        </Card>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(5, 1fr)" } }}>
            <StatTile icon={<SchoolOutlinedIcon />} value={stats.totalCourses} label="Khóa học" color="primary" />
            <StatTile icon={<MenuBookOutlinedIcon />} value={stats.totalLessons} label="Tổng số bài" color="primary" />
            <StatTile icon={<CheckCircleOutlinedIcon />} value={stats.done} label="Bài đã học" color="success" />
            <StatTile icon={<AutorenewOutlinedIcon />} value={stats.inProgress} label="Đang học" color="secondary" />
            <StatTile icon={<CheckCircleOutlinedIcon />} value={stats.finished} label="Đã xong" color="success" />
          </Box>
          <Card variant="outlined" sx={{ p: 2, flex: 1 }}>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Tiến độ theo khóa (%)</Typography>
            {chartData.length > 0 && (
              <BarChart
                dataset={chartData}
                height={280}
                xAxis={[{ scaleType: "band", dataKey: "name", tickLabelStyle: { angle: -25, textAnchor: "end", fontSize: 11 } }]}
                yAxis={[{ min: 0, max: 100 }]}
                series={[{ dataKey: "pct", label: "% hoàn thành", color: primary }]}
                margin={{ left: 40, right: 10, top: 10, bottom: 70 }}
                slotProps={{ legend: { hidden: true } }}
              />
            )}
          </Card>
        </Box>
      </Box>
    </Box>
  );
}

function CoursesSection({ courses, resuming, openCourse }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("progress");
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState("grid");

  const shown = useMemo(() => {
    let cs = [...courses];
    const ql = q.trim().toLowerCase();
    if (ql) cs = cs.filter((c) => c.name.toLowerCase().includes(ql));
    if (filter !== "all") cs = cs.filter((c) => statusOf(c) === filter);
    cs.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "lessons") return b.total_lessons - a.total_lessons;
      return b.progress_pct - a.progress_pct;
    });
    return cs;
  }, [courses, q, filter, sort]);

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>Khóa học</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Chọn chỗ bạn dừng lại, hoặc mở một khóa mới.</Typography>

      {resuming.length > 0 && (
        <Box sx={{ mb: 4 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1.2 }}>Tiếp tục học</Typography>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(auto-fill, minmax(360px, 1fr))" } }}>
            {resuming.map((c) => (
              <Card key={c.id} variant="outlined" sx={{ borderLeft: 4, borderColor: "primary.main" }}>
                <CardActionArea onClick={() => openCourse(c)} sx={{ p: 2, display: "flex", gap: 2, alignItems: "center" }}>
                  <Avatar sx={{ bgcolor: "primary.main", width: 46, height: 46 }}><PlayArrowIcon /></Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 600 }}>{c.name}</Typography>
                    <Typography sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>{baseTitle(c.continue_lesson)}</Typography>
                    <Typography variant="caption" color="text.secondary">Hoàn thành {c.completed_lessons}/{c.total_lessons} bài</Typography>
                  </Box>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </Box>
      )}

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center", mb: 2 }}>
        <Typography variant="subtitle2" color="text.secondary" sx={{ mr: "auto" }}>Thư viện ({shown.length})</Typography>
        <TextField
          size="small"
          placeholder="Tìm khóa học…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          InputProps={{ startAdornment: (<InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>) }}
          sx={{ width: 220 }}
        />
        <Select size="small" value={sort} onChange={(e) => setSort(e.target.value)}>
          <MenuItem value="progress">Sắp xếp: Tiến độ</MenuItem>
          <MenuItem value="name">Sắp xếp: Tên</MenuItem>
          <MenuItem value="lessons">Sắp xếp: Số bài</MenuItem>
        </Select>
        <Select size="small" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <MenuItem value="all">Tất cả</MenuItem>
          <MenuItem value="doing">Đang học</MenuItem>
          <MenuItem value="done">Đã xong</MenuItem>
          <MenuItem value="todo">Chưa bắt đầu</MenuItem>
        </Select>
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(e, v) => v && setView(v)}>
          <ToggleButton value="grid"><ViewModuleIcon fontSize="small" /></ToggleButton>
          <ToggleButton value="list"><ViewListIcon fontSize="small" /></ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {shown.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 4, textAlign: "center" }}>Không có khóa học khớp bộ lọc.</Typography>
      ) : view === "grid" ? (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
          {shown.map((c) => (
            <CourseCard key={c.id} c={c} onOpen={() => openCourse(c)} />
          ))}
        </Box>
      ) : (
        <Stack spacing={1}>
          {shown.map((c) => (
            <Card key={c.id} variant="outlined">
              <CardActionArea onClick={() => openCourse(c)} sx={{ px: 2, py: 1.2, display: "flex", alignItems: "center", gap: 2 }}>
                <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>{c.name}</Typography>
                <Box sx={{ width: { xs: 120, sm: 240 } }}>
                  <LinearProgress variant="determinate" value={c.progress_pct} color="success" sx={{ height: 7, borderRadius: 5, bgcolor: "action.hover" }} />
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ width: 64, textAlign: "right" }}>{c.completed_lessons}/{c.total_lessons}</Typography>
                <Typography sx={{ width: 44, textAlign: "right", fontWeight: 700, color: "success.main" }}>{c.progress_pct}%</Typography>
              </CardActionArea>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}

export default function Dashboard() {
  const { navigate, setCrumb, toast, season, seasonKey, setSeasonPreview } = useApp();
  const theme = useTheme();
  const [courses, setCourses] = useState(null);
  const [err, setErr] = useState("");
  const [section, setSection] = useState("stats");

  useEffect(() => { setCrumb([]); }, [setCrumb]);

  useEffect(() => {
    api("/api/courses")
      .then((d) => setCourses(d.courses))
      .catch((e) => { setErr(e.message); toast("Lỗi: " + e.message); });
  }, [toast]);

  const stats = useMemo(() => {
    const cs = courses || [];
    const totalLessons = cs.reduce((s, c) => s + (c.total_lessons || 0), 0);
    const done = cs.reduce((s, c) => s + (c.completed_lessons || 0), 0);
    return {
      totalCourses: cs.length,
      totalLessons,
      done,
      pct: totalLessons ? Math.round((done / totalLessons) * 100) : 0,
      inProgress: cs.filter((c) => statusOf(c) === "doing").length,
      finished: cs.filter((c) => statusOf(c) === "done").length,
    };
  }, [courses]);

  const resuming = useMemo(() => (courses || []).filter((c) => c.continue_lesson), [courses]);
  const chartData = useMemo(() => (courses || []).map((c) => ({ name: c.name, pct: c.progress_pct })), [courses]);
  const openCourse = (c) => navigate({ view: "course", courseId: c.id, lessonId: c.continue_lesson || null });

  if (courses === null && !err) {
    return <Box sx={{ height: "100%", display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  }

  return (
    <Box sx={{ height: "100%", display: "flex", minHeight: 0 }}>
      <HomeSidebar section={section} onSection={setSection} season={season} seasonKey={seasonKey} onSeasonPreview={setSeasonPreview} />
      <Box sx={{ flex: 1, overflowY: "auto", minWidth: 0, px: { xs: 2, md: 5 }, py: 4, pb: 8 }}>
        {err ? (
          <Typography color="error">Lỗi: {err}</Typography>
        ) : section === "stats" ? (
          <StatsSection stats={stats} chartData={chartData} primary={theme.palette.primary.main} />
        ) : (
          <CoursesSection courses={courses} resuming={resuming} openCourse={openCourse} />
        )}
      </Box>
    </Box>
  );
}
