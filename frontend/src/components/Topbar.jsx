import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Tooltip from "@mui/material/Tooltip";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import ViewListOutlinedIcon from "@mui/icons-material/ViewListOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

import { useApp } from "../AppContext.jsx";

export default function Topbar() {
  const { config, mode, toggleTheme, route, navigate, crumb, panes, togglePane } = useApp();
  const inCourse = route.view === "course";

  return (
    <Box
      sx={{
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        px: 2,
        py: 1,
        bgcolor: "background.paper",
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <Button
        onClick={() => navigate({ view: "dashboard" })}
        sx={{ px: 0.5, minWidth: 0, color: "text.primary", fontSize: 17, fontWeight: 700 }}
        title="Về trang chủ"
      >
        <Box
          component="img"
          src="/logo.png"
          alt="VVT Learning"
          sx={{ width: 28, height: 28, mr: 1, borderRadius: 1.2, bgcolor: "action.hover", p: "1px" }}
        />
        VVT&nbsp;<Box component="span" sx={{ color: "primary.main" }}>Learning</Box>
      </Button>

      <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, minWidth: 0, color: "text.secondary", fontSize: 13 }}>
        {crumb.map((p, i) => (
          <Box key={i} sx={{ display: "flex", alignItems: "center", gap: 0.8, minWidth: 0 }}>
            {i > 0 && <ChevronRightIcon sx={{ fontSize: 16, color: "text.disabled" }} />}
            {p.onClick ? (
              <Box
                component="a"
                onClick={p.onClick}
                sx={{ cursor: "pointer", color: "text.secondary", "&:hover": { color: "text.primary" } }}
              >
                {p.text}
              </Box>
            ) : (
              <Box
                component="span"
                sx={{
                  color: "text.primary",
                  fontWeight: 500,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: "40vw",
                }}
              >
                {p.text}
              </Box>
            )}
          </Box>
        ))}
      </Box>

      <Box sx={{ flex: 1 }} />

      {inCourse && (
        <Box sx={{ display: "flex", gap: 0.5 }}>
          <Button
            size="small"
            startIcon={<ViewListOutlinedIcon />}
            onClick={() => togglePane("left")}
            sx={{
              color: panes.left === "open" ? "text.primary" : "text.secondary",
              bgcolor: panes.left === "open" ? "action.hover" : "transparent",
            }}
            title="Ẩn/hiện danh sách bài (Alt+1)"
          >
            Bài học
          </Button>
          <Button
            size="small"
            endIcon={<AccountTreeOutlinedIcon />}
            onClick={() => togglePane("right")}
            sx={{
              color: panes.right === "open" ? "text.primary" : "text.secondary",
              bgcolor: panes.right === "open" ? "action.hover" : "transparent",
            }}
            title="Ẩn/hiện cây tri thức (Alt+2)"
          >
            Cây tri thức
          </Button>
        </Box>
      )}

      <Chip
        size="small"
        label={config?.ai_enabled ? "AI sẵn sàng" : "AI tắt"}
        color={config?.ai_enabled ? "success" : "default"}
        variant={config?.ai_enabled ? "filled" : "outlined"}
        title={
          config?.ai_enabled
            ? "AI: " + config.ai_model
            : "Thêm ANTHROPIC_API_KEY vào .env để bật AI"
        }
      />

      <Tooltip title="Đổi sáng/tối">
        <IconButton onClick={toggleTheme} size="small">
          {mode === "light" ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
        </IconButton>
      </Tooltip>
    </Box>
  );
}
