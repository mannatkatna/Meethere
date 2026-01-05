//importing tools
console.log("Index.js is running");

const express = require("express"); // importing express, create server
const http = require("http"); //need a raw HTTP server

const cors = require("cors"); // frontend  talk to backend

const {Server} = require("socket.io"); //imports socket.io (allows real time messages , join room , user connected)
const {ExpressPeerServer}= require("peer")  // create Peerjs signaling server


const app= express(); 
app.use(cors()); // enable cors fro all routes


const server = http.createServer(app); //converts express into HTTP server

const io = new Server(server,{
    cors:{
        origin : "*",
        methods: ["GET","POST"]
    }
});  // creates Socket.IO server


const peerServer = ExpressPeerServer(server,{
    debug: true   //coonection logs
});

app.use("/peerjs",peerServer);

io.on("connection", socket=>{  //socket that user's connection
    socket.on("join-room", (roomId, peerId)=>{ 
        socket.join(roomId);
        socket.to(roomId).emit("user-connected", peerId); //newuser joined nd its peerId
    });
    socket.on("send-message", ({ roomId, message }) => {
        socket.to(roomId).emit("receive-message", message);
    });
     socket.on("draw", data => {  //listens for a draw event from front
    socket.to(data.roomId).emit("draw", data);  //share this drawing to everyone ekse
  });

  socket.on("clear-canvas", roomId => {  //someone clicked clear canvas
    socket.to(roomId).emit("clear-canvas");  //clear canvas for everyone
  });


});

// start server
server.listen(5000,()=>{
    console.log("Backend running on http://localhost:5000"); //start backend 
});
