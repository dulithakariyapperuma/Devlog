import { createRoot } from "react-dom/client";
import App from "./app/App";
import "./index.css";
import { captureInvite } from "./lib/invite";

captureInvite();
createRoot(document.getElementById("root")!).render(<App />);
