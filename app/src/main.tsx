import React from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import App from "./App";
import Customise from "./components/Customise";
import Widget from "./components/Widget";

// Every window loads this same file. The window's label says which one we
// are in: "main" and "widget" are set in tauri.conf.json, and "customise"
// in src-tauri/src/customise.rs.
const label = getCurrentWindow().label;

if (label === "widget") {
  document.documentElement.classList.add("widget-window");
}

function Root() {
  if (label === "widget") {
    return <Widget />;
  }
  if (label === "customise") {
    return <Customise />;
  }
  return <App />;
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
