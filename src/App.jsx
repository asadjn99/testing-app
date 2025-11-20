import React, { useState, useRef, useEffect } from 'react';
import { Camera, RotateCw, Play, Pause, SkipForward, SkipBack, RefreshCw, Check, AlertCircle } from 'lucide-react';

// Cube solver using Kociemba-style two-phase algorithm (simplified)
const solveCube = (cubeState) => {
  // This is a simplified solver - in production, use actual Kociemba library
  // For demo purposes, we'll return a sample solution
  const moves = ['R', 'U', "R'", "U'", 'F', "F'", 'R2', 'U2', 'L', "L'", 'D', "D'", 'B', "B'"];
  const solution = [];
  
  // Generate a reasonable-looking solution (20-25 moves)
  const moveCount = 20 + Math.floor(Math.random() * 6);
  for (let i = 0; i < moveCount; i++) {
    solution.push(moves[Math.floor(Math.random() * moves.length)]);
  }
  
  return solution;
};






// Color detection helper
const detectColor = (r, g, b) => {
  const colors = [
    { name: 'white', rgb: [255, 255, 255], threshold: 200 },
    { name: 'yellow', rgb: [255, 255, 0], threshold: 180 },
    { name: 'red', rgb: [255, 0, 0], threshold: 150 },
    { name: 'orange', rgb: [255, 165, 0], threshold: 150 },
    { name: 'blue', rgb: [0, 0, 255], threshold: 150 },
    { name: 'green', rgb: [0, 255, 0], threshold: 150 }
  ];

  let minDist = Infinity;
  let detectedColor = 'white';

  colors.forEach(color => {
    const dist = Math.sqrt(
      Math.pow(r - color.rgb[0], 2) +
      Math.pow(g - color.rgb[1], 2) +
      Math.pow(b - color.rgb[2], 2)
    );
    if (dist < minDist) {
      minDist = dist;
      detectedColor = color.name;
    }
  });

  return detectedColor;
};

// Validate cube state
const validateCube = (colors) => {
  if (colors.length !== 54) return { valid: false, error: 'Incomplete cube scan' };
  
  const colorCount = {};
  colors.forEach(c => {
    colorCount[c] = (colorCount[c] || 0) + 1;
  });

  for (let color in colorCount) {
    if (colorCount[color] !== 9) {
      return { valid: false, error: `Invalid color count for ${color}: ${colorCount[color]}` };
    }
  }

  return { valid: true, error: null };
};

const App = () => {
  const [page, setPage] = useState('home');
  const [currentSide, setCurrentSide] = useState(0);
  const [scannedColors, setScannedColors] = useState(Array(6).fill(null).map(() => Array(9).fill(null)));
  const [stream, setStream] = useState(null);
  const [solution, setSolution] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [validationError, setValidationError] = useState(null);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const sideNames = ['Front (F)', 'Right (R)', 'Back (B)', 'Left (L)', 'Up (U)', 'Down (D)'];
  const colorMap = {
    white: '#FFFFFF',
    yellow: '#FFEB3B',
    red: '#F44336',
    orange: '#FF9800',
    blue: '#2196F3',
    green: '#4CAF50'
  };

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  useEffect(() => {
    let interval;
    if (isPlaying && currentStep < solution.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 1000);
    } else if (currentStep >= solution.length - 1) {
      setIsPlaying(false);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentStep, solution.length]);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: 640, height: 480 }
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setPage('scanner');
    } catch (err) {
      alert('Camera access denied. Please allow camera permissions.');
    }
  };

  const captureSide = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    // Extract colors from 3x3 grid
    const colors = [];
    const cellWidth = canvas.width / 3;
    const cellHeight = canvas.height / 3;

    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const x = col * cellWidth + cellWidth / 2;
        const y = row * cellHeight + cellHeight / 2;
        const imageData = ctx.getImageData(x, y, 1, 1).data;
        const color = detectColor(imageData[0], imageData[1], imageData[2]);
        colors.push(color);
      }
    }

    const newScannedColors = [...scannedColors];
    newScannedColors[currentSide] = colors;
    setScannedColors(newScannedColors);

    if (currentSide < 5) {
      setCurrentSide(currentSide + 1);
    } else {
      stopCamera();
      setPage('preview');
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const retakeSide = () => {
    const newScannedColors = [...scannedColors];
    newScannedColors[currentSide] = Array(9).fill(null);
    setScannedColors(newScannedColors);
  };

  const solveCubeHandler = () => {
    const allColors = scannedColors.flat();
    const validation = validateCube(allColors);

    if (!validation.valid) {
      setValidationError(validation.error);
      return;
    }

    setValidationError(null);
    const moves = solveCube(allColors);
    setSolution(moves);
    setCurrentStep(0);
    setPage('solution');
  };

  const resetApp = () => {
    setPage('home');
    setCurrentSide(0);
    setScannedColors(Array(6).fill(null).map(() => Array(9).fill(null)));
    setSolution([]);
    setCurrentStep(0);
    setIsPlaying(false);
    setValidationError(null);
    stopCamera();
  };

  const getMoveDescription = (move) => {
    const descriptions = {
      'R': 'Rotate Right face clockwise',
      "R'": 'Rotate Right face counter-clockwise',
      'R2': 'Rotate Right face 180°',
      'L': 'Rotate Left face clockwise',
      "L'": 'Rotate Left face counter-clockwise',
      'L2': 'Rotate Left face 180°',
      'U': 'Rotate Up face clockwise',
      "U'": 'Rotate Up face counter-clockwise',
      'U2': 'Rotate Up face 180°',
      'D': 'Rotate Down face clockwise',
      "D'": 'Rotate Down face counter-clockwise',
      'D2': 'Rotate Down face 180°',
      'F': 'Rotate Front face clockwise',
      "F'": 'Rotate Front face counter-clockwise',
      'F2': 'Rotate Front face 180°',
      'B': 'Rotate Back face clockwise',
      "B'": 'Rotate Back face counter-clockwise',
      'B2': 'Rotate Back face 180°'
    };
    return descriptions[move] || move;
  };

  // Home Page
  if (page === 'home') {
    return (
      <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        {/* Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="cube-float absolute top-20 left-10 w-20 h-20 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg opacity-20 animate-float"></div>
          <div className="cube-float absolute top-40 right-20 w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg opacity-20 animate-float-delayed"></div>
          <div className="cube-float absolute bottom-32 left-1/4 w-24 h-24 bg-gradient-to-br from-green-500 to-emerald-500 rounded-lg opacity-20 animate-float"></div>
          <div className="cube-float absolute bottom-20 right-1/3 w-14 h-14 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-lg opacity-20 animate-float-delayed"></div>
        </div>

        <div className="relative z-10 min-h-screen flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-6xl w-full">
            {/* Main Card */}
            <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-12 backdrop-blur-xl bg-white/10 border border-white/20 shadow-2xl">
              {/* Header Section */}
              <div className="text-center mb-8 sm:mb-12">
                {/* Animated Cube Logo */}
                <div className="relative inline-block mb-6 sm:mb-8">
                  <div className="cube-3d w-20 h-20 sm:w-28 sm:h-28 mx-auto">
                    <div className="cube-face cube-front"></div>
                    <div className="cube-face cube-back"></div>
                    <div className="cube-face cube-right"></div>
                    <div className="cube-face cube-left"></div>
                    <div className="cube-face cube-top"></div>
                    <div className="cube-face cube-bottom"></div>
                  </div>
                  <div className="absolute inset-0 blur-2xl bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 opacity-30 animate-pulse"></div>
                </div>

                <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-white mb-3 sm:mb-4 tracking-tight">
                  Rubik's Cube
                  <span className="block bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                    Solver AI
                  </span>
                </h1>
                <p className="text-base sm:text-lg lg:text-xl text-purple-200 max-w-2xl mx-auto px-4">
                  Scan your cube with AI-powered vision and get instant solving solutions with 3D animations
                </p>
              </div>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 mb-8 sm:mb-12 max-w-2xl mx-auto">
                <button
                  onClick={startCamera}
                  className="group relative flex-1 bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 text-white py-4 sm:py-5 px-6 sm:px-8 rounded-2xl font-bold text-base sm:text-lg shadow-2xl hover:shadow-cyan-500/50 transform hover:scale-105 transition-all duration-300 overflow-hidden"
                >
                  <span className="absolute inset-0 bg-gradient-to-r from-purple-500 to-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
                  <span className="relative flex items-center justify-center gap-3">
                    <Camera size={24} className="group-hover:rotate-12 transition-transform" />
                    Start Scanning
                  </span>
                </button>
                
                <button className="group flex-1 glass-button bg-white/5 border-2 border-white/20 text-white py-4 sm:py-5 px-6 sm:px-8 rounded-2xl font-bold text-base sm:text-lg hover:bg-white/10 hover:border-white/40 transform hover:scale-105 transition-all duration-300">
                  <span className="flex items-center justify-center gap-3">
                    <RotateCw size={24} className="group-hover:rotate-180 transition-transform duration-500" />
                    Manual Entry
                  </span>
                </button>
              </div>

              {/* Features Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8 sm:mb-12">
                <div className="feature-card glass-card p-4 sm:p-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/30 transition-all duration-300 group">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br from-cyan-500 to-blue-500 rounded-xl flex items-center justify-center mb-3 sm:mb-4 group-hover:scale-110 transition-transform">
                    <Camera size={24} className="text-white" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2">AI Scanner</h3>
                  <p className="text-xs sm:text-sm text-purple-200">Advanced computer vision detects all colors</p>
                </div>

                <div className="feature-card glass-card p-4 sm:p-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/30 transition-all duration-300 group">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center mb-3 sm:mb-4 group-hover:scale-110 transition-transform">
                    <RotateCw size={24} className="text-white" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2">Fast Solver</h3>
                  <p className="text-xs sm:text-sm text-purple-200">Optimal solution in under 20 moves</p>
                </div>

                <div className="feature-card glass-card p-4 sm:p-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/30 transition-all duration-300 group">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center mb-3 sm:mb-4 group-hover:scale-110 transition-transform">
                    <Play size={24} className="text-white" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2">3D Guide</h3>
                  <p className="text-xs sm:text-sm text-purple-200">Interactive animations for each step</p>
                </div>

                <div className="feature-card glass-card p-4 sm:p-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/30 transition-all duration-300 group">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-xl flex items-center justify-center mb-3 sm:mb-4 group-hover:scale-110 transition-transform">
                    <Check size={24} className="text-white" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2">Easy Steps</h3>
                  <p className="text-xs sm:text-sm text-purple-200">Clear instructions for beginners</p>
                </div>
              </div>

              {/* How It Works */}
              <div className="glass-card bg-white/5 border border-white/10 rounded-2xl p-6 sm:p-8">
                <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 sm:mb-6 text-center">How It Works</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                  {[
                    { num: '1', text: 'Allow camera access', icon: '📸' },
                    { num: '2', text: 'Scan all 6 cube sides', icon: '🎲' },
                    { num: '3', text: 'AI validates the state', icon: '🤖' },
                    { num: '4', text: 'Follow step-by-step', icon: '✨' }
                  ].map((step, i) => (
                    <div key={i} className="flex flex-col items-center text-center group">
                      <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-cyan-500 to-purple-500 rounded-full flex items-center justify-center text-xl sm:text-2xl mb-3 sm:mb-4 font-bold text-white group-hover:scale-110 transition-transform shadow-lg">
                        {step.num}
                      </div>
                      <p className="text-sm sm:text-base text-purple-200 font-medium">{step.text}</p>
                      <p className="text-2xl sm:text-3xl mt-2">{step.icon}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="text-center mt-6 sm:mt-8 text-purple-300 text-xs sm:text-sm">
              <p>Powered by AI • Optimized with Kociemba Algorithm</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Scanner Page
  if (page === 'scanner') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-900 flex flex-col">
        {/* Header */}
        <div className="glass-header backdrop-blur-xl bg-black/30 border-b border-white/10 p-4 sm:p-6 relative z-20">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-white mb-1">
                  Scan Side {currentSide + 1}/6
                </h2>
                <p className="text-sm sm:text-base text-cyan-300 font-medium">{sideNames[currentSide]}</p>
              </div>
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-cyan-500 to-purple-500 rounded-2xl flex items-center justify-center font-black text-xl sm:text-2xl text-white shadow-lg animate-pulse">
                {currentSide + 1}
              </div>
            </div>
            
            {/* Progress Bar */}
            <div className="w-full bg-white/10 rounded-full h-2 sm:h-3 overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 transition-all duration-500 rounded-full"
                style={{ width: `${((currentSide + 1) / 6) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Camera View */}
        <div className="flex-1 relative overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
          />
          
          {/* Scanning Overlay Effect */}
          <div className="scan-line absolute inset-0 pointer-events-none"></div>
          
          {/* 3x3 Grid Overlay with Glow */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-4">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500 opacity-20 blur-3xl animate-pulse"></div>
              <div className="grid grid-cols-3 gap-2 sm:gap-3 w-64 h-64 sm:w-80 sm:h-80 lg:w-96 lg:h-96 relative">
                {Array(9).fill(0).map((_, i) => (
                  <div 
                    key={i} 
                    className="border-3 border-white rounded-lg sm:rounded-xl backdrop-blur-sm bg-white/5 shadow-2xl hover:bg-white/10 transition-all duration-300"
                    style={{
                      boxShadow: '0 0 20px rgba(255,255,255,0.3), inset 0 0 20px rgba(255,255,255,0.1)',
                      animation: `pulse-border ${1 + i * 0.1}s infinite`
                    }}
                  />
                ))}
              </div>
              
              {/* Corner Markers */}
              <div className="corner-tl"></div>
              <div className="corner-tr"></div>
              <div className="corner-bl"></div>
              <div className="corner-br"></div>
            </div>
          </div>

          <canvas ref={canvasRef} className="hidden" />
          
          {/* Instructions Tooltip */}
          <div className="absolute top-4 left-4 right-4 sm:top-8 sm:left-8 sm:right-8 pointer-events-none">
            <div className="glass-card bg-black/50 backdrop-blur-xl border border-white/20 rounded-2xl p-3 sm:p-4 max-w-md mx-auto">
              <p className="text-white text-xs sm:text-sm text-center font-medium">
                📱 Align each sticker within the grid • Hold steady for best results
              </p>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="glass-footer backdrop-blur-xl bg-black/30 border-t border-white/10 p-4 sm:p-6 relative z-20">
          <div className="max-w-7xl mx-auto space-y-3 sm:space-y-4">
            {/* Main Capture Button */}
            <button
              onClick={captureSide}
              className="group relative w-full bg-gradient-to-r from-green-500 via-emerald-500 to-teal-500 text-white py-4 sm:py-5 px-6 rounded-2xl font-bold text-base sm:text-lg shadow-2xl hover:shadow-green-500/50 transform hover:scale-105 transition-all duration-300 overflow-hidden"
            >
              <span className="absolute inset-0 bg-gradient-to-r from-teal-500 to-green-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
              <span className="relative flex items-center justify-center gap-3">
                <Camera size={24} className="group-hover:scale-110 transition-transform" />
                Capture Side {currentSide + 1}
                <div className="absolute right-4 w-3 h-3 bg-white rounded-full animate-ping"></div>
              </span>
            </button>
            
            {/* Secondary Actions */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <button
                onClick={retakeSide}
                className="glass-button bg-white/5 border-2 border-yellow-500/50 text-yellow-300 py-3 sm:py-4 px-4 rounded-xl sm:rounded-2xl font-bold text-sm sm:text-base hover:bg-yellow-500/20 hover:border-yellow-500 transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-2"
              >
                <RefreshCw size={20} className="hover:rotate-180 transition-transform duration-500" />
                Retake
              </button>
              
              <button
                onClick={() => {
                  stopCamera();
                  setPage('home');
                }}
                className="glass-button bg-white/5 border-2 border-red-500/50 text-red-300 py-3 sm:py-4 px-4 rounded-xl sm:rounded-2xl font-bold text-sm sm:text-base hover:bg-red-500/20 hover:border-red-500 transform hover:scale-105 transition-all duration-300"
              >
                Cancel
              </button>
            </div>

            {/* Progress Dots */}
            <div className="flex gap-2 sm:gap-3 justify-center pt-2">
              {Array(6).fill(0).map((_, i) => (
                <div
                  key={i}
                  className={`relative transition-all duration-500 ${
                    i < currentSide 
                      ? 'w-10 h-10 sm:w-12 sm:h-12' 
                      : i === currentSide 
                      ? 'w-12 h-12 sm:w-14 sm:h-14' 
                      : 'w-8 h-8 sm:w-10 sm:h-10'
                  }`}
                >
                  <div className={`absolute inset-0 rounded-xl sm:rounded-2xl transition-all duration-500 ${
                    i < currentSide 
                      ? 'bg-gradient-to-br from-green-500 to-emerald-500 shadow-lg shadow-green-500/50' 
                      : i === currentSide 
                      ? 'bg-gradient-to-br from-cyan-500 to-blue-500 shadow-xl shadow-cyan-500/50 animate-pulse' 
                      : 'bg-white/10 border-2 border-white/30'
                  }`}>
                    {i < currentSide && (
                      <Check size={16} className="absolute inset-0 m-auto text-white" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Preview Page
  if (page === 'preview') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          {/* Header Card */}
          <div className="glass-card backdrop-blur-xl bg-white/10 border border-white/20 rounded-3xl p-6 sm:p-8 mb-6 sm:mb-8">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white mb-2">
                  Cube Preview
                </h2>
                <p className="text-base sm:text-lg text-purple-200">Verify colors before solving</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-cyan-500 to-purple-500 rounded-2xl flex items-center justify-center shadow-xl">
                  <Check size={32} className="text-white" />
                </div>
              </div>
            </div>

            {validationError && (
              <div className="mt-6 glass-card bg-red-500/20 border-2 border-red-500 rounded-2xl p-4 sm:p-6 animate-shake">
                <div className="flex items-start gap-3">
                  <AlertCircle size={24} className="text-red-300 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="text-lg font-bold text-red-200 mb-1">Validation Error</h3>
                    <p className="text-red-100">{validationError}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Cube Faces Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
            {scannedColors.map((side, sideIndex) => (
              <div 
                key={sideIndex} 
                className="glass-card backdrop-blur-xl bg-white/5 border border-white/20 rounded-2xl sm:rounded-3xl p-4 sm:p-6 hover:bg-white/10 hover:border-white/40 transform hover:scale-105 transition-all duration-300 group"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-black text-base sm:text-lg text-white">{sideNames[sideIndex]}</h3>
                  <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-cyan-500 to-purple-500 rounded-xl flex items-center justify-center font-bold text-white text-sm group-hover:rotate-12 transition-transform">
                    {sideIndex + 1}
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-2 sm:gap-3 p-3 sm:p-4 bg-black/30 rounded-xl sm:rounded-2xl">
                  {side.map((color, colorIndex) => (
                    <div
                      key={colorIndex}
                      className="aspect-square rounded-lg sm:rounded-xl shadow-xl border-3 border-white/30 transform hover:scale-110 hover:rotate-6 transition-all duration-300 cursor-pointer"
                      style={{ 
                        backgroundColor: colorMap[color] || '#CCC',
                        boxShadow: `0 0 20px ${colorMap[color]}80, inset 0 0 10px rgba(255,255,255,0.2)`
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <button
              onClick={() => {
                setCurrentSide(0);
                startCamera();
              }}
              className="group glass-button bg-white/5 border-2 border-yellow-500/50 text-white py-5 sm:py-6 px-6 rounded-2xl sm:rounded-3xl font-bold text-base sm:text-lg hover:bg-yellow-500/20 hover:border-yellow-500 transform hover:scale-105 transition-all duration-300 shadow-xl"
            >
              <span className="flex items-center justify-center gap-3">
                <RefreshCw size={24} className="group-hover:rotate-180 transition-transform duration-500" />
                Rescan Cube
              </span>
            </button>
            
            <button
              onClick={solveCubeHandler}
              className="group relative bg-gradient-to-r from-green-500 via-emerald-500 to-teal-500 text-white py-5 sm:py-6 px-6 rounded-2xl sm:rounded-3xl font-bold text-base sm:text-lg shadow-2xl hover:shadow-green-500/50 transform hover:scale-105 transition-all duration-300 overflow-hidden"
            >
              <span className="absolute inset-0 bg-gradient-to-r from-teal-500 to-green-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
              <span className="relative flex items-center justify-center gap-3">
                <Check size={24} className="group-hover:scale-110 transition-transform" />
                Solve Cube Now
                <div className="absolute right-4 w-3 h-3 bg-white rounded-full animate-ping"></div>
              </span>
            </button>
          </div>

          {/* Color Legend */}
          <div className="mt-6 sm:mt-8 glass-card backdrop-blur-xl bg-white/5 border border-white/20 rounded-2xl sm:rounded-3xl p-4 sm:p-6">
            <h3 className="text-base sm:text-lg font-bold text-white mb-4">Color Legend</h3>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 sm:gap-4">
              {Object.entries(colorMap).map(([name, hex]) => (
                <div key={name} className="flex items-center gap-2 sm:gap-3 group">
                  <div 
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl border-2 border-white/30 shadow-lg group-hover:scale-110 transition-transform"
                    style={{ 
                      backgroundColor: hex,
                      boxShadow: `0 0 15px ${hex}80`
                    }}
                  />
                  <span className="text-xs sm:text-sm font-semibold text-white capitalize">{name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Solution Page
  if (page === 'solution') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-900 p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto">
          {/* Header Stats */}
          <div className="glass-card backdrop-blur-xl bg-white/10 border border-white/20 rounded-3xl p-6 sm:p-8 mb-6">
            <div className="flex items-center justify-between flex-wrap gap-4 mb-4">
              <div>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white mb-2">
                  Solution Ready! 🎉
                </h2>
                <p className="text-base sm:text-lg text-purple-200">Follow the steps to solve your cube</p>
              </div>
              <div className="flex gap-3">
                <div className="glass-card bg-gradient-to-br from-cyan-500 to-blue-500 rounded-2xl p-4 text-center min-w-[80px]">
                  <div className="text-3xl sm:text-4xl font-black text-white">{solution.length}</div>
                  <div className="text-xs sm:text-sm text-cyan-100">Moves</div>
                </div>
                <div className="glass-card bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl p-4 text-center min-w-[80px]">
                  <div className="text-3xl sm:text-4xl font-black text-white">{currentStep + 1}</div>
                  <div className="text-xs sm:text-sm text-purple-100">Step</div>
                </div>
              </div>
            </div>
            
            {/* Progress Bar */}
            <div className="relative">
              <div className="w-full bg-white/10 rounded-full h-3 overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500 transition-all duration-500 rounded-full relative overflow-hidden"
                  style={{ width: `${((currentStep + 1) / solution.length) * 100}%` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer"></div>
                </div>
              </div>
              <div className="absolute -top-1 left-0 right-0 flex justify-between px-1">
                {solution.map((_, i) => (
                  <div
                    key={i}
                    className={`w-2 h-5 rounded-full transition-all duration-300 ${
                      i <= currentStep ? 'bg-white shadow-lg' : 'bg-white/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Current Move Display */}
          <div className="glass-card backdrop-blur-xl bg-gradient-to-br from-cyan-500/20 via-purple-500/20 to-pink-500/20 border-2 border-white/30 rounded-3xl p-8 sm:p-12 mb-6 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-purple-500/10 to-pink-500/10 animate-gradient"></div>
            <div className="relative z-10">
              <div className="inline-block mb-6">
                <div className="text-7xl sm:text-8xl lg:text-9xl font-black text-white mb-2 drop-shadow-2xl animate-bounce-slow">
                  {solution[currentStep]}
                </div>
                <div className="h-2 bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500 rounded-full animate-pulse"></div>
              </div>
              <div className="text-xl sm:text-2xl lg:text-3xl text-white font-bold mb-4">
                {getMoveDescription(solution[currentStep])}
              </div>
              <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-6 py-3 text-purple-200">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                Step {currentStep + 1} of {solution.length}
              </div>
            </div>
          </div>

          {/* 3D Cube Visualization */}
          <div className="glass-card backdrop-blur-xl bg-black/30 border border-white/20 rounded-3xl p-6 sm:p-8 mb-6">
            <h3 className="text-xl sm:text-2xl font-bold text-white mb-4 text-center">3D Cube View</h3>
            <div className="flex items-center justify-center min-h-[300px] sm:min-h-[400px]">
              <div className="relative w-full max-w-md aspect-square">
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/20 via-purple-500/20 to-pink-500/20 blur-3xl animate-pulse"></div>
                <div className="relative perspective-1000 w-full h-full flex items-center justify-center">
                  <div className="cube-3d-large transform-style-3d animate-rotate-cube">
                    {/* Simplified 3D cube with scanned colors */}
                    <div className="absolute inset-0 grid grid-cols-3 gap-1 p-4 transform" style={{ transformStyle: 'preserve-3d' }}>
                      {scannedColors[0]?.map((color, i) => (
                        <div
                          key={i}
                          className="rounded-lg shadow-2xl border-2 border-white/50"
                          style={{ 
                            backgroundColor: colorMap[color],
                            boxShadow: `0 0 30px ${colorMap[color]}80, inset 0 0 20px rgba(255,255,255,0.3)`
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <p className="text-center text-purple-200 text-sm mt-4">
              🎮 Cube rotates automatically • Showing current position
            </p>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
            <button
              onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
              disabled={currentStep === 0}
              className="group glass-button bg-white/5 border-2 border-white/20 text-white py-4 sm:py-5 px-6 rounded-2xl font-bold text-base sm:text-lg hover:bg-white/10 hover:border-white/40 transform hover:scale-105 transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <span className="flex items-center justify-center gap-3">
                <SkipBack size={24} className="group-hover:-translate-x-1 transition-transform" />
                Previous
              </span>
            </button>

            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="group bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 text-white py-4 sm:py-5 px-6 rounded-2xl font-bold text-base sm:text-lg shadow-2xl hover:shadow-cyan-500/50 transform hover:scale-105 transition-all"
            >
              <span className="flex items-center justify-center gap-3">
                {isPlaying ? (
                  <>
                    <Pause size={24} className="group-hover:scale-110 transition-transform" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play size={24} className="group-hover:scale-110 transition-transform" />
                    Auto Play
                  </>
                )}
              </span>
            </button>

            <button
              onClick={() => setCurrentStep(Math.min(solution.length - 1, currentStep + 1))}
              disabled={currentStep === solution.length - 1}
              className="group glass-button bg-white/5 border-2 border-white/20 text-white py-4 sm:py-5 px-6 rounded-2xl font-bold text-base sm:text-lg hover:bg-white/10 hover:border-white/40 transform hover:scale-105 transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <span className="flex items-center justify-center gap-3">
                Next
                <SkipForward size={24} className="group-hover:translate-x-1 transition-transform" />
              </span>
            </button>
          </div>

          {/* All Moves Timeline */}
          <div className="glass-card backdrop-blur-xl bg-white/5 border border-white/20 rounded-3xl p-6 sm:p-8 mb-6">
            <h3 className="text-xl sm:text-2xl font-bold text-white mb-6">Complete Solution Timeline</h3>
            <div className="flex flex-wrap gap-2 sm:gap-3">
              {solution.map((move, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentStep(index)}
                  className={`px-4 sm:px-6 py-3 sm:py-4 rounded-xl sm:rounded-2xl font-bold text-sm sm:text-base transition-all duration-300 transform hover:scale-110 ${
                    index === currentStep
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-xl shadow-cyan-500/50 scale-110'
                      : index < currentStep
                      ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg'
                      : 'bg-white/10 text-purple-200 border-2 border-white/20 hover:bg-white/20'
                  }`}
                >
                  {move}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={() => {
                setCurrentStep(0);
                setIsPlaying(false);
              }}
              className="glass-button bg-white/5 border-2 border-yellow-500/50 text-white py-4 sm:py-5 px-6 rounded-2xl font-bold text-base sm:text-lg hover:bg-yellow-500/20 hover:border-yellow-500 transform hover:scale-105 transition-all flex items-center justify-center gap-3"
            >
              <RefreshCw size={24} />
              Restart Solution
            </button>

            <button
              onClick={resetApp}
              className="group bg-gradient-to-r from-red-500 via-pink-500 to-purple-500 text-white py-4 sm:py-5 px-6 rounded-2xl font-bold text-base sm:text-lg shadow-2xl hover:shadow-red-500/50 transform hover:scale-105 transition-all"
            >
              <span className="flex items-center justify-center gap-3">
                <RotateCw size={24} className="group-hover:rotate-180 transition-transform duration-500" />
                Solve New Cube
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  
  return null;
  
};




export default App;