
import React, { useState } from "react";
import { Box, Paper, Tabs, Tab } from "@mui/material";

import MrpAnterior from "./MrpAnterior";
import MrpNuevo from "./nuevo/MrpNuevo";

const Mrp = () => {
  const [tab, setTab] = useState(0);

  const handleChange = (_, newValue) => {
    setTab(newValue);
  };

  return (
    <Box sx={{ width: "100%" }}>
      <Paper
        elevation={0}
        sx={{
          mx: "30px",
          mt: 3,
          mb: 2,
          borderRadius: 3,
          border: "1px solid #e0e0e0",
          backgroundColor: "#ffffff",
          overflow: "hidden",
        }}
      >
        <Tabs
          value={tab}
          onChange={handleChange}
          variant="fullWidth"
          sx={{
            "& .MuiTab-root": {
              textTransform: "none",
              fontWeight: 600,
              fontSize: "0.95rem",
              minHeight: 52,
              color: "#78909c",
            },
            "& .Mui-selected": {
              color: "#1565c0 !important",
              backgroundColor: "#f5f9ff",
            },
            "& .MuiTabs-indicator": {
              backgroundColor: "#1e88e5",
              height: 3,
            },
          }}
        >
          <Tab label="MRP anterior" />
          <Tab label="Nuevo MRP (Demo)" />
        </Tabs>
      </Paper>

      {tab === 0 && <MrpAnterior />}
      {tab === 1 && <MrpNuevo />}
    </Box>
  );
};

export default Mrp;
