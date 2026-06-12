import { Routes, Route } from "react-router-dom";
import ProjectList from "./pages/ProjectList";
import Workbench from "./pages/Workbench";
import DevSse from "./pages/DevSse";
import DevLayouts from "./pages/DevLayouts";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ProjectList />} />
      <Route path="/project/:id" element={<Workbench />} />
      <Route path="/dev/sse" element={<DevSse />} />
      <Route path="/dev/layouts" element={<DevLayouts />} />
    </Routes>
  );
}
