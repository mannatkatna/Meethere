import { Routes, Route } from "react-router-dom";
import VideoRoom from "./VideoRoom";

function App() {
  return (
    <Routes>
      <Route path="/" element={<VideoRoom />} />
      <Route path="/room/:roomId" element={<VideoRoom />} />
    </Routes>
  );
}

export default App;
