import { useEffect, useRef, useState } from "react";  //ref store video elements
import Peer from "peerjs";
import io from "socket.io-client";
import { useParams } from "react-router-dom";

function VideoRoom(){
  
  const drawing = useRef(false);
  const canvasRef = useRef(null);
  const peersRef = useRef({});
  const streamRef= useRef(null);
  const videoRef = useRef(null);
  const myvideoRef = useRef(document.createElement("video"));
  const socketRef = useRef(null);
  const initialized = useRef(false);
  const {roomId} = useParams();

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [showChat , setShowchat] = useState(false);
  const [ drawMode , setDrawmode] = useState(false);
  const [drawColor, setDrawColor] = useState("#ff0000"); // REQUIRED
  const [brushSize, setBrushSize] = useState(3);

  function sendMessage() {
    if (!text) return;
    socketRef.current.emit("send-message", { roomId, message: text });
    setMessages(prev => [...prev, { self: true, text }]);
    setText("");
  }

  useEffect(()=>{
    if (initialized.current) return;
    initialized.current = true;

    socketRef.current = io("http://localhost:5000");
    const socket = socketRef.current;

    const peer = new Peer(undefined,{
      host: "localhost",
      port : 5000,
      path:"/peerjs"
    });

    navigator.mediaDevices
    .getUserMedia({
      video: true,
      audio: true
    }).then(stream=>{   //stream = live video/audio
      
      streamRef.current=stream;
      myvideoRef.current.srcObject = stream;
      myvideoRef.current.muted = true; //to avoid echo 
      addVideo(myvideoRef.current); //add to pg

      peer.on("call",call =>{
        call.answer(stream);

        const video = document.createElement("video");
        call.on("stream", userVideoStream => {
          video.srcObject = userVideoStream;
          addVideo(video); //receive video
        });
      });

      socket.on("user-connected", peerId=>{
        connectToNewUser(peerId,stream,peer);  //to start a call when someone joined
      });

      socket.on("receive-message", msg => {
        setMessages(prev => [...prev, { self: false, text: msg }]);
      });
    });

    peer.on("open", peerId=>{
      socket.emit("join-room", roomId || "default", peerId);
    });

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    ctx.lineCap = "round";

    function startDraw(e){
      if(!drawMode) return;
      drawing.current = true;
      const rect = canvas.getBoundingClientRect();
      ctx.beginPath();
      ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    }

    function draw(e){
      if(!drawing.current) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      ctx.strokeStyle = drawColor;
      ctx.lineWidth = brushSize;
      ctx.lineTo(x, y);
      ctx.stroke();

      socket.emit("draw", {
        roomId,
        x,
        y,
        color: drawColor,
        size: brushSize
      });
    }

    function stopDraw(){
      drawing.current=false;
      ctx.closePath();
    }

    socket.on("draw", data => {
      ctx.strokeStyle = data.color;
      ctx.lineWidth = data.size;
      ctx.lineTo(data.x, data.y);
      ctx.stroke();
    });

    socket.on("clear-canvas", () => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
    });

    canvas.addEventListener("mousedown",startDraw);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopDraw);
    canvas.addEventListener("mouseleave", stopDraw);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      socket.disconnect();
    };

  },[roomId, drawMode, drawColor, brushSize]);

  function addVideo(video){
    video.playsInline = true;
    video.autoplay = true;
    if (videoRef.current) {
      videoRef.current.append(video);
    }
  }

  function toggleMute(){
    const audioTrack = streamRef.current.getAudioTracks()[0];
    audioTrack.enabled = !audioTrack.enabled;
  }

  function toggleCamera(){
    const videoTrack = streamRef.current.getVideoTracks()[0];
    videoTrack.enabled = !videoTrack.enabled;
  }

  function clearCanvas(){
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0,0,canvas.width,canvas.height);
    socketRef.current.emit("clear-canvas", roomId);
  }

  function leaveCall(){
    streamRef.current?.getTracks().forEach(track=>track.stop()); //stop media tracks
    Object.values(peersRef.current).forEach(call=>call.close()); //close all peer calls
    if (videoRef.current) videoRef.current.innerHTML="";
    socketRef.current.disconnect(); //disconnect socket
    window.location.href="/";
  }

  function connectToNewUser(peerId,stream,peer){
    const call = peer.call(peerId,stream);
    const video = document.createElement("video");
    call.on("stream", userVideoStream=>{
      video.srcObject=userVideoStream;
      addVideo(video);
    });
    peersRef.current[peerId]=call;
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden
      bg-gradient-to-br from-[#0b0f1a] via-[#0f172a] to-[#020617]">

      {/* VIDEO CARD */}
      <div className="absolute inset-0 flex items-center justify-center z-10">
        <div className="glass rounded-2xl p-3">
          <div ref={videoRef} className="flex items-center justify-center" />
        </div>
      </div>

      {/* DRAW CANVAS */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 z-20 w-full h-full
          ${drawMode ? "pointer-events-auto" : "pointer-events-none"}`}
      />

      {/* CHAT */}
      {showChat && (
        <div className="fixed right-6 top-6 h-[calc(100%-3rem)] w-80
          glass rounded-2xl z-30 flex flex-col text-white">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="font-semibold">Messages</span>
            <button onClick={() => setShowchat(false)}>✕</button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m,i)=>(
              <div key={i} className={m.self ? "text-right" : "text-left"}>
                <span className="inline-block px-3 py-2 rounded-xl bg-white/10 text-sm">
                  {m.text}
                </span>
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-white/10 flex gap-2">
            <input value={text} onChange={e=>setText(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm"/>
            <button onClick={sendMessage} className="bg-blue-600 px-3 rounded-lg">Send</button>
          </div>
        </div>
      )}

      {/* BOTTOM BAR */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2
        glass px-6 py-3 rounded-full flex gap-4 z-40 items-center">

        <button onClick={toggleMute} className="gm-btn">🎤</button>
        <button onClick={toggleCamera} className="gm-btn">📷</button>
        <button onClick={()=>setDrawmode(p=>!p)} className={`gm-btn ${drawMode?"bg-blue-600":""}`}>✏️</button>

        {drawMode && (
          <>
            <input type="color" value={drawColor}
              onChange={e=>setDrawColor(e.target.value)}
              className="w-8 h-8 rounded-full cursor-pointer bg-white"/>
            <input type="range" min="1" max="10" value={brushSize}
              onChange={e=>setBrushSize(Number(e.target.value))}/>
          </>
        )}

        <button onClick={clearCanvas} className="gm-btn">🧹</button>
        <button onClick={()=>setShowchat(true)} className="gm-btn">💬</button>
        <button onClick={leaveCall} className="bg-red-600 w-12 h-12 rounded-full text-white text-xl">✖</button>
      </div>
    </div>
  );
}

export default VideoRoom;
