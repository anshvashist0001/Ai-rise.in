import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./admin.css";
import AdminPage from "./AdminPage.jsx";

createRoot(document.getElementById("admin-root")).render(
  <React.StrictMode>
    <AdminPage />
  </React.StrictMode>
);
