import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

export default function Ring({ value = 0, size = 44, thickness = 4.5, color = "success" }) {
  return (
    <Box sx={{ position: "relative", display: "inline-flex", flexShrink: 0 }}>
      <CircularProgress
        variant="determinate"
        value={100}
        size={size}
        thickness={thickness}
        sx={{ color: "action.selected" }}
      />
      <CircularProgress
        variant="determinate"
        value={value}
        size={size}
        thickness={thickness}
        color={color}
        sx={{ position: "absolute", left: 0, [`& .MuiCircularProgress-circle`]: { strokeLinecap: "round" } }}
      />
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Typography sx={{ fontSize: size * 0.26, fontWeight: 700 }}>{value}%</Typography>
      </Box>
    </Box>
  );
}
