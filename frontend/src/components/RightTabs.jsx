import Box from "@mui/material/Box";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

import { useApp } from "../AppContext.jsx";
import KnowledgePanel from "./KnowledgePanel.jsx";
import AIPanel from "./AIPanel.jsx";
import Bookmarks from "./Bookmarks.jsx";

export default function RightTabs({
  activeTab,
  onTab,
  lesson,
  lessonState,
  knowledgeOps,
  videoRef,
  subPath,
  courseId,
  onSeek,
  onDelBookmark,
}) {
  const { togglePane } = useApp();

  return (
    <Box sx={{ bgcolor: "background.paper", borderLeft: 1, borderColor: "divider", display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
      <Box sx={{ flexShrink: 0, display: "flex", alignItems: "center", borderBottom: 1, borderColor: "divider", pr: 0.5 }}>
        <Tabs value={activeTab} onChange={(e, v) => onTab(v)} variant="scrollable" scrollButtons={false} sx={{ minHeight: 44, flex: 1 }}>
          <Tab value="knowledge" label="🌳 Cây tri thức" sx={{ minHeight: 44, textTransform: "none" }} />
          <Tab value="ai" label="AI" sx={{ minHeight: 44, textTransform: "none" }} />
          <Tab value="bookmarks" label="Đánh dấu" sx={{ minHeight: 44, textTransform: "none" }} />
        </Tabs>
        <IconButton size="small" onClick={() => togglePane("right")} title="Thu gọn">
          <ChevronRightIcon fontSize="small" />
        </IconButton>
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", minHeight: 0, p: 1.8 }}>
        {!lesson ? (
          <Typography color="text.secondary" sx={{ textAlign: "center", py: 4 }}>
            Chọn một bài để bắt đầu.
          </Typography>
        ) : activeTab === "knowledge" ? (
          <KnowledgePanel ops={knowledgeOps} videoRef={videoRef} onSeek={onSeek} />
        ) : activeTab === "ai" ? (
          <AIPanel lesson={lesson} subPath={subPath} courseId={courseId} videoRef={videoRef} />
        ) : (
          <Bookmarks lessonState={lessonState} onSeek={onSeek} onDel={onDelBookmark} />
        )}
      </Box>
    </Box>
  );
}
