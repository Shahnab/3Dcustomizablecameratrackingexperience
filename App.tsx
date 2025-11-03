import React, { useState, useEffect, useRef, useCallback, memo } from 'react';

// TypeScript declarations for MediaPipe globals from CDN
declare global {
  interface Window {
    FaceMesh: any;
    Camera: any;
    drawingUtils: any;
    // Fix: The 'requestPermission' method is a non-standard static method on DeviceOrientationEvent.
    // The original type definition was incorrect as it applied to instances.
    // This augments the constructor type on the window object.
    DeviceOrientationEvent: typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
  }
}

// --- HELPERS ---
const isMobileDevice = () => /Mobi|Android/i.test(navigator.userAgent);

// --- TYPE DEFINITIONS ---
interface Transform {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
}

interface NeutralPose {
  x: number;
  y: number;
  eyeDist: number;
  roll: number;
  pitch: number;
  yaw: number;
}

// --- UI HELPER COMPONENTS ---

const BackButton: React.FC<{ onClick: () => void }> = memo(({ onClick }) => (
  <button
    onClick={onClick}
    className="absolute top-4 left-4 z-30 p-2 bg-gray-800/50 backdrop-blur-sm rounded-full text-white hover:bg-gray-700/70 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-teal-500"
    aria-label="Go back to customization"
  >
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
  </button>
));

const GridBackground: React.FC = memo(() => (
  <div className="grid-container-3d">
    <div className="grid-wrapper-3d">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className="grid-plane-3d"
          style={{ animationDelay: `-${i * 2}s` }}
        />
      ))}
    </div>
  </div>
));

interface LandingPageUIProps {
  onGenerate: (shoeFile: File | null, logoFile: File | null, slogan: string) => void;
  isGenerating: boolean;
}

const ImageUpload: React.FC<{
  id: string;
  label: string;
  onFileChange: (file: File | null) => void;
}> = memo(({ id, label, onFileChange }) => {
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
        onFileChange(file);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleClear = () => {
    setPreview(null);
    onFileChange(null);
    if (fileInputRef.current) {
        fileInputRef.current.value = "";
    }
  };
  
  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <label htmlFor={id} className="text-white font-semibold">{label}</label>
      <input
        type="file"
        id={id}
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept="image/*"
        aria-hidden="true"
      />
      <div onClick={handleUploadClick} className="w-56 h-48 bg-gray-800/50 backdrop-blur-sm border-2 border-dashed border-gray-600 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-700/50 hover:border-gray-500 cursor-pointer transition-colors overflow-hidden">
        {preview ? (
          <img src={preview} alt="Preview" className="w-full h-full object-contain" />
        ) : (
          <div className="text-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Click to upload
          </div>
        )}
      </div>
       {preview && <button type="button" onClick={handleClear} className="text-sm text-gray-400 hover:text-white">Remove</button>}
    </div>
  );
});

const LandingPageUI: React.FC<LandingPageUIProps> = memo(({ onGenerate, isGenerating }) => {
  const [shoeFile, setShoeFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [slogan, setSlogan] = useState('');
  const lightRef = useRef<HTMLDivElement>(null);
  const targetLightPos = useRef({ x: 50, y: 50 });
  const currentLightPos = useRef({ x: 50, y: 50 });
  const animationFrameId = useRef<number | undefined>(undefined);

  useEffect(() => {
    const animateLight = () => {
      const alpha = 0.08;
      currentLightPos.current.x += (targetLightPos.current.x - currentLightPos.current.x) * alpha;
      currentLightPos.current.y += (targetLightPos.current.y - currentLightPos.current.y) * alpha;

      if (lightRef.current) {
        const { x, y } = currentLightPos.current;
        const lightStyle = `radial-gradient(circle 800px at ${x}% ${y}%, rgba(255, 240, 220, 0.15) 0%, rgba(173, 216, 230, 0.1) 30%, transparent 60%)`;
        lightRef.current.style.backgroundImage = lightStyle;
      }
      animationFrameId.current = requestAnimationFrame(animateLight);
    };
    animationFrameId.current = requestAnimationFrame(animateLight);
    return () => {
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    targetLightPos.current = {
      x: (e.clientX - rect.left) / rect.width * 100,
      y: (e.clientY - rect.top) / rect.height * 100,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGenerate(shoeFile, logoFile, slogan);
  };

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center bg-black z-30 p-4 animate-[fadeIn_0.5s_ease-out] overflow-y-auto"
      onMouseMove={handleMouseMove}
    >
      <GridBackground />
      <div 
        ref={lightRef} 
        className="absolute inset-0 z-5 pointer-events-none"
      />
      <div className="relative z-10 flex flex-col items-center w-full py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white mb-2">Immersive Product Experience</h1>
          <p className="text-base sm:text-lg md:text-xl text-gray-400">Motion Controlled Experience</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col items-center gap-8">
          <div className="flex flex-col lg:flex-row flex-wrap justify-center items-start gap-8">
            <ImageUpload id="shoe-upload" label="Upload Product Image" onFileChange={setShoeFile} />
            <ImageUpload id="logo-upload" label="Upload Your Logo" onFileChange={setLogoFile} />
            <div className="flex flex-col items-center gap-2">
              <label htmlFor="slogan-input" className="text-white font-semibold">Enter Your Slogan</label>
              <input
                id="slogan-input"
                type="text"
                value={slogan}
                onChange={(e) => setSlogan(e.target.value)}
                placeholder="e.g., Just Build It."
                className="w-56 bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!shoeFile || isGenerating}
            className="bg-teal-500 text-white font-bold py-3 px-8 rounded-lg hover:bg-teal-600 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all text-lg"
            aria-label="Generate Experience"
          >
            {isGenerating ? 'Generating...' : 'Generate Experience'}
          </button>
        </form>
      </div>
    </div>
  );
});

// NEW: Visual indicator for the grab state
const GrabIndicator: React.FC<{ isLocked: boolean }> = memo(({ isLocked }) => {
  const UnlockedIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  );
  const LockedIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  );

  return (
    <div className={`absolute bottom-4 left-4 z-20 flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-800/50 backdrop-blur-sm transition-all duration-300 ${isLocked ? 'text-teal-400' : 'text-gray-300'}`}>
      {isLocked ? LockedIcon : UnlockedIcon}
      <span className="font-medium text-sm select-none">{isLocked ? 'Grab Locked' : 'Grab Unlocked'}</span>
    </div>
  );
});

interface ControlsProps {
  onToggle: (enabled: boolean) => void;
  isEnabled: boolean;
  isStarting: boolean;
  isMobile: boolean;
  onToggleCameraFeed: (enabled: boolean) => void;
  isCameraFeedVisible: boolean;
}

const Controls: React.FC<ControlsProps> = memo(({ 
  onToggle, 
  isEnabled, 
  isStarting, 
  isMobile,
  onToggleCameraFeed,
  isCameraFeedVisible
}) => (
  <div className="w-full flex items-center justify-center gap-4 p-4 z-10">
    <div className="flex items-center justify-center flex-wrap gap-x-6 gap-y-2 bg-gray-800/50 backdrop-blur-sm p-3 rounded-lg">
      <div className="flex items-center space-x-3">
        <span className={`font-medium transition-colors ${isEnabled ? 'text-teal-400' : 'text-gray-400'}`}>
          {isMobile ? 'Gyro Control' : '3D Tracking Mode'}
        </span>
        <button
          onClick={() => onToggle(!isEnabled)}
          disabled={isStarting}
          className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${isEnabled ? 'bg-teal-500' : 'bg-gray-600'}`}
          aria-pressed={isEnabled}
        >
          <span
            className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform duration-300 ${isEnabled ? 'translate-x-6' : 'translate-x-1'}`}
          />
        </button>
      </div>
      
      {!isMobile && isEnabled && (
        <div className="flex items-center space-x-3">
          <span className={`font-medium transition-colors ${isCameraFeedVisible ? 'text-teal-400' : 'text-gray-400'}`}>
            Camera Feed
          </span>
          <button
            onClick={() => onToggleCameraFeed(!isCameraFeedVisible)}
            className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-blue-500 ${isCameraFeedVisible ? 'bg-teal-500' : 'bg-gray-600'}`}
            aria-pressed={isCameraFeedVisible}
          >
            <span
              className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform duration-300 ${isCameraFeedVisible ? 'translate-x-6' : 'translate-x-1'}`}
            />
          </button>
        </div>
      )}
    </div>
  </div>
));

const StatusIndicator: React.FC<{ message: string; isLoading?: boolean }> = memo(({ message, isLoading = false }) => (
    <div className="flex items-center justify-center space-x-3 bg-gray-800/50 backdrop-blur-sm p-3 rounded-lg text-gray-300 z-20">
      {isLoading && <div className="w-5 h-5 border-2 border-t-blue-400 border-gray-600 rounded-full animate-spin"></div>}
      <span>{message}</span>
    </div>
));

interface CameraFeedProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
}

const CameraFeed: React.FC<CameraFeedProps> = memo(({ canvasRef }) => (
  <div className="absolute top-4 right-4 w-32 h-32 md:w-48 md:h-48 rounded-full overflow-hidden border-2 border-gray-600 shadow-lg z-20 bg-black">
    <canvas 
      ref={canvasRef} 
      className="w-full h-full object-cover" 
      style={{ transform: 'scaleX(-1)' }}
      width="640" 
      height="480"
    ></canvas>
  </div>
));

interface SceneViewerProps {
  sceneRef: React.RefObject<HTMLDivElement>;
  shoeRef: React.RefObject<HTMLImageElement>;
  lightRefs: {
    back: React.RefObject<HTMLDivElement>;
    floor: React.RefObject<HTMLDivElement>;
    ceiling: React.RefObject<HTMLDivElement>;
    left: React.RefObject<HTMLDivElement>;
    right: React.RefObject<HTMLDivElement>;
  };
  appState: 'initial' | 'generating' | 'ready';
  productImage: string;
  logoImage: string;
  slogan: string;
}

const SceneViewer: React.FC<SceneViewerProps> = memo(({ sceneRef, shoeRef, lightRefs, appState, productImage, logoImage, slogan }) => {
  const isGenerating = appState === 'generating';
  const isVisible = appState === 'generating' || appState === 'ready';

  const sceneStyle: React.CSSProperties = {
    transformStyle: 'preserve-3d',
    width: '100%',
    height: '100%',
  };

  const gridStyle: React.CSSProperties = {
    width: '1000px',
    height: '1000px',
    backgroundSize: '50px 50px',
    backgroundImage: `linear-gradient(to right, #374151 1px, transparent 1px), linear-gradient(to bottom, #374151 1px, transparent 1px)`,
  };
  
  const wallBase: React.CSSProperties = {
      position: 'absolute',
      top: '50%', left: '50%',
      width: '1000px', height: '1000px',
      marginLeft: '-500px', marginTop: '-500px',
  };
  
  const backWallGeneratingStyle: React.CSSProperties = isGenerating ? {
    opacity: 0,
    animation: `fadeIn 1s ease-out 0s forwards`,
  } : {};

  const floorWallGeneratingStyle: React.CSSProperties = isGenerating ? {
    opacity: 0,
    animation: `unfold-floor 1s ease-in-out 0.2s forwards`,
  } : { transform: 'translateY(500px) rotateX(90deg)' };

  const ceilingWallGeneratingStyle: React.CSSProperties = isGenerating ? {
    opacity: 0,
    animation: `unfold-ceiling 1s ease-in-out 0.2s forwards`,
  } : { transform: 'translateY(-500px) rotateX(-90deg)' };

  const leftWallGeneratingStyle: React.CSSProperties = isGenerating ? {
    opacity: 0,
    animation: `unfold-left 1s ease-in-out 0.2s forwards`,
  } : { transform: 'translateX(-500px) rotateY(90deg)' };

  const rightWallGeneratingStyle: React.CSSProperties = isGenerating ? {
    opacity: 0,
    animation: `unfold-right 1s ease-in-out 0.2s forwards`,
  } : { transform: 'translateX(500px) rotateY(-90deg)' };
  
  const textAndLogoGeneratingStyle: React.CSSProperties = isGenerating ? {
    opacity: 0,
    animation: `materialize-text 1.2s ease-out 1.0s forwards`
  } : {};

  const shoeGeneratingStyle: React.CSSProperties = isGenerating ? {
    opacity: 0,
    animation: `materialize-shoe 1.2s cubic-bezier(0.4, 0, 0.2, 1) 1.5s forwards`
  } : {};

  const sloganSideBaseStyle: React.CSSProperties = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: '1000px',
    textAlign: 'center',
    color: 'white',
    fontSize: 'clamp(40px, 8vw, 80px)',
    fontWeight: '900',
    fontStyle: 'italic',
    textShadow: '0 0 10px rgba(255, 255, 255, 0.8), 0 0 20px rgba(255, 255, 255, 0.6)',
    whiteSpace: 'nowrap',
    letterSpacing: '0.05em',
    marginLeft: '-500px',
    marginTop: '-50px',
  };

  const sloganLeftStyle: React.CSSProperties = { ...sloganSideBaseStyle, transform: 'translateX(-500px) rotateY(90deg)', ...textAndLogoGeneratingStyle };
  const sloganRightStyle: React.CSSProperties = { ...sloganSideBaseStyle, transform: 'translateX(500px) rotateY(-90deg)', ...textAndLogoGeneratingStyle };
  
  const logoSideBaseStyle: React.CSSProperties = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: '120px',
    height: '120px',
    objectFit: 'contain',
    marginLeft: '-60px',
    marginTop: '-150px',
  };

  const logoLeftStyle: React.CSSProperties = { ...logoSideBaseStyle, transform: 'translateX(-500px) rotateY(90deg)', ...textAndLogoGeneratingStyle };
  const logoRightStyle: React.CSSProperties = { ...logoSideBaseStyle, transform: 'translateX(500px) rotateY(-90deg)', ...textAndLogoGeneratingStyle };

  const shoeStyle: React.CSSProperties = {
    position: 'absolute', top: '50%', left: '50%',
    width: 'clamp(250px, 70vw, 450px)',
    height: 'clamp(250px, 70vw, 450px)',
    objectFit: 'contain',
    transform: `translate3d(0, 0, 0) translateX(-50%) translateY(-50%) rotateY(-20deg)`,
    filter: 'drop-shadow(0 45px 35px rgb(0 0 0 / 0.4)) drop-shadow(0 10px 8px rgb(0 0 0 / 0.2)) drop-shadow(0 0 15px rgba(6, 182, 212, 0.3)) drop-shadow(0 0 5px rgba(207, 250, 254, 0.5))',
    ...shoeGeneratingStyle,
  };
  
  const animatedContainerStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    transformStyle: 'preserve-3d',
    transform: 'translateZ(200px)',
    opacity: isVisible ? 1 : 0,
    transformOrigin: 'center center',
    scale: isVisible ? '1' : '0.95',
    transition: 'opacity 0.5s ease-out, scale 0.5s ease-out',
  };
  
  const perspectiveContainerStyle: React.CSSProperties = {
      perspective: '1200px',
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      position: 'relative',
  };

  const perspectiveContainerGeneratingStyle: React.CSSProperties = isGenerating ? {
    animation: `camera-dolly-zoom 3s cubic-bezier(0.4, 0, 0.2, 1) forwards`,
  } : {};

  const lightOverlayBaseStyle: React.CSSProperties = {
    ...wallBase,
    backgroundColor: 'rgba(10, 20, 40, 0.2)',
    willChange: 'background-image',
    transition: 'opacity 0.4s ease-out',
  };

  return (
    <div 
      style={{...perspectiveContainerStyle, ...perspectiveContainerGeneratingStyle}}
      className={`scene-container ${isGenerating ? 'generating' : ''}`}
    >
        <div ref={sceneRef} style={sceneStyle}>
            <div style={animatedContainerStyle}>
                <div style={{...wallBase, ...gridStyle, transform: 'translateZ(-500px)', ...backWallGeneratingStyle }}></div>
                <div style={{...wallBase, ...gridStyle, ...floorWallGeneratingStyle }}></div>
                <div style={{...wallBase, ...gridStyle, ...ceilingWallGeneratingStyle }}></div>
                <div style={{...wallBase, ...gridStyle, ...leftWallGeneratingStyle }}></div>
                <div style={{...wallBase, ...gridStyle, ...rightWallGeneratingStyle }}></div>
                
                <div ref={lightRefs.back} style={{...lightOverlayBaseStyle, transform: 'translateZ(-500px)', ...backWallGeneratingStyle}}></div>
                <div ref={lightRefs.floor} style={{...lightOverlayBaseStyle, ...floorWallGeneratingStyle}}></div>
                <div ref={lightRefs.ceiling} style={{...lightOverlayBaseStyle, ...ceilingWallGeneratingStyle}}></div>
                <div ref={lightRefs.left} style={{...lightOverlayBaseStyle, ...leftWallGeneratingStyle}}></div>
                <div ref={lightRefs.right} style={{...lightOverlayBaseStyle, ...rightWallGeneratingStyle}}></div>

                {logoImage && <img style={logoLeftStyle} src={logoImage} alt="Brand Logo" />}
                {slogan && <div style={sloganLeftStyle}>{slogan}</div>}
                {logoImage && <img style={logoRightStyle} src={logoImage} alt="Brand Logo" />}
                {slogan && <div style={sloganRightStyle}>{slogan}</div>}
                {productImage && <img ref={shoeRef} style={shoeStyle} src={productImage} alt="Product" />}
            </div>
        </div>
    </div>
  );
});

export default function App() {
  const [isMobile] = useState(isMobileDevice());
  const [appState, setAppState] = useState<'initial' | 'generating' | 'ready'>('initial');
  const [isMotionControlEnabled, setIsMotionControlEnabled] = useState(false);
  const [isCameraFeedVisible, setIsCameraFeedVisible] = useState(true);
  const [status, setStatus] = useState(isMobile ? 'Gyro off' : 'Camera off');
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [isGrabLocked, setIsGrabLocked] = useState(false);

  const [productImage, setProductImage] = useState<string>('');
  const [logoImage, setLogoImage] = useState<string>('');
  const [slogan, setSlogan] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const faceMeshRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const neutralPoseRef = useRef<NeutralPose | null>(null);
  const smoothedTransformRef = useRef<Transform>({ x: 0, y: 0, z: 1, pitch: 0, yaw: 0, roll: 0 });
  const targetZoomRef = useRef<number>(1);
  
  const sceneRef = useRef<HTMLDivElement>(null);
  const shoeRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameId = useRef<number | undefined>(undefined);
  
  const isGrabLockedRef = useRef(false);
  const lastMousePositionRef = useRef({ x: 0, y: 0 });
  const productRotationRef = useRef({ x: 0, y: -20 });

  const lightRefs = {
    back: useRef<HTMLDivElement>(null),
    floor: useRef<HTMLDivElement>(null),
    ceiling: useRef<HTMLDivElement>(null),
    left: useRef<HTMLDivElement>(null),
    right: useRef<HTMLDivElement>(null),
  };
  
  const neutralOrientationRef = useRef<{ beta: number; gamma: number } | null>(null);

  const isMotionControlEnabledRef = useRef(isMotionControlEnabled);
  isMotionControlEnabledRef.current = isMotionControlEnabled;

  const handleGenerate = useCallback((
    productFile: File | null,
    logoFile: File | null,
    sloganText: string
  ) => {
    if (productFile) setProductImage(URL.createObjectURL(productFile));
    if (logoFile) setLogoImage(URL.createObjectURL(logoFile));
    setSlogan(sloganText.trim().toUpperCase());

    setAppState('generating');
    setTimeout(() => {
      setAppState('ready');
    }, 3000);
  }, []);
  
  const handleGoBack = useCallback(() => {
    setAppState('initial');
    setIsMotionControlEnabled(false);
    
    if (productImage) URL.revokeObjectURL(productImage);
    if (logoImage) URL.revokeObjectURL(logoImage);

    setProductImage('');
    setLogoImage('');
    setSlogan('');
  }, [productImage, logoImage]);

  const onResults = useCallback((results: any) => {
    const canvasElement = canvasRef.current;
    if (canvasElement) {
      const canvasCtx = canvasElement.getContext('2d');
      if (canvasCtx) {
        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
        canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);
        if (results.multiFaceLandmarks && window.drawingUtils && window.FaceMesh) {
          for (const landmarks of results.multiFaceLandmarks) {
            window.drawingUtils.drawConnectors(canvasCtx, landmarks, window.FaceMesh.FACEMESH_FACE_OVAL, {
              color: '#C0C0C070',
              lineWidth: 2,
            });
          }
        }
        canvasCtx.restore();
      }
    }
    
    if (results.multiFaceLandmarks && results.multiFaceLandmarks[0]) {
      const landmarks = results.multiFaceLandmarks[0];
      const p133 = landmarks[133], p362 = landmarks[362], p168 = landmarks[168], p1 = landmarks[1];
      const eyeDist = Math.sqrt((p362.x - p133.x)**2 + (p362.y - p133.y)**2);
      const roll = Math.atan2(p362.y - p133.y, p362.x - p133.x);
      const pitch = (p1.y - p168.y);
      const yaw = (p1.x - p168.x);

      if (!neutralPoseRef.current) {
        neutralPoseRef.current = { x: p168.x, y: p168.y, eyeDist, roll, pitch, yaw };
      }
      const neutral = neutralPoseRef.current;
      const t = smoothedTransformRef.current;
      const SENSITIVITY_POS = 180, SENSITIVITY_ROT = 25, SENSITIVITY_SCALE = 1.5;
      const MAX_TRANSLATE = 60, MAX_ROTATE = 12, MIN_SCALE = 0.7, MAX_SCALE = 1.6;

      const target: Omit<Transform, 'z'> = {
        x: Math.max(-MAX_TRANSLATE, Math.min(MAX_TRANSLATE, (p168.x - neutral.x) * SENSITIVITY_POS)),
        y: Math.max(-MAX_TRANSLATE, Math.min(MAX_TRANSLATE, (p168.y - neutral.y) * SENSITIVITY_POS)),
        pitch: Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, (pitch - neutral.pitch) * SENSITIVITY_ROT * 1.5)),
        yaw: Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, (yaw - neutral.yaw) * SENSITIVITY_ROT * 2)),
        roll: Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, (roll - neutral.roll) * SENSITIVITY_ROT)),
      };
      targetZoomRef.current = Math.max(MIN_SCALE, Math.min(MAX_SCALE, 1 + (eyeDist / neutral.eyeDist - 1) * SENSITIVITY_SCALE));
      const alpha = 0.3;
      t.x = alpha * target.x + (1 - alpha) * t.x;
      t.y = alpha * target.y + (1 - alpha) * t.y;
      t.pitch = alpha * target.pitch + (1 - alpha) * t.pitch;
      t.yaw = alpha * target.yaw + (1 - alpha) * t.yaw;
      t.roll = alpha * target.roll + (1 - alpha) * t.roll;
    } else {
        targetZoomRef.current = 1;
    }
  }, []);

  const animate = useCallback(() => {
    const t = smoothedTransformRef.current;
    const effectEnabled = isMotionControlEnabledRef.current;
    const transform: Transform = { x: 0, y: 0, z: 1, pitch: 0, yaw: 0, roll: 0 };
    
    if (isMobile && effectEnabled) {
      transform.pitch = t.pitch;
      transform.yaw = t.yaw;
    } else if (effectEnabled) {
      const alphaSmooth = 0.1;
      t.z = alphaSmooth * targetZoomRef.current + (1 - alphaSmooth) * t.z;
      transform.x = t.x; transform.y = t.y; transform.z = t.z;
      transform.pitch = t.pitch; transform.yaw = t.yaw; transform.roll = t.roll;
    }

    if (!isGrabLockedRef.current) {
        const RETURN_SMOOTHING = 0.08;
        const DEFAULT_ROTATION_X = 0;
        const DEFAULT_ROTATION_Y = -20;
        if (Math.abs(productRotationRef.current.x - DEFAULT_ROTATION_X) > 0.01 || Math.abs(productRotationRef.current.y - DEFAULT_ROTATION_Y) > 0.01) {
            productRotationRef.current.x += (DEFAULT_ROTATION_X - productRotationRef.current.x) * RETURN_SMOOTHING;
            productRotationRef.current.y += (DEFAULT_ROTATION_Y - productRotationRef.current.y) * RETURN_SMOOTHING;
        } else {
             productRotationRef.current.x = DEFAULT_ROTATION_X;
             productRotationRef.current.y = DEFAULT_ROTATION_Y;
        }
    }

    if (sceneRef.current) {
      const sceneStyle = sceneRef.current.style;
      if (effectEnabled) {
        if (sceneStyle.transition !== 'none') sceneStyle.transition = 'none';
        sceneStyle.transform = `rotateX(${-transform.pitch}deg) rotateY(${transform.yaw}deg) rotateZ(${-transform.roll}deg) translateX(${transform.x}px) translateY(${transform.y}px) scale(${transform.z})`;
      } else {
        if (!sceneStyle.transition || sceneStyle.transition === 'none') sceneStyle.transition = 'transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1)';
        sceneStyle.transform = 'rotateX(0deg) rotateY(0deg) rotateZ(0deg) translateX(0px) translateY(0px) scale(1)';
      }
    }
    
    if (shoeRef.current) {
      const rotationTransform = `rotateX(${productRotationRef.current.x}deg) rotateY(${productRotationRef.current.y}deg)`;
      const shoeBaseTransform = `translateX(-50%) translateY(-50%) ${rotationTransform}`;
      const parallaxFactor = 0.35;
      const shoeStyle = shoeRef.current.style;

      if(effectEnabled) {
          if (shoeStyle.transition.includes('transform')) shoeStyle.transition = 'none';
          const parallaxX = -transform.x * parallaxFactor;
          const parallaxY = -transform.y * parallaxFactor;
          const animationTime = Date.now() / 6000;
          const floatOffsetY = -25 * ((Math.sin(animationTime * 2 * Math.PI - Math.PI / 2) + 1) / 2);
          shoeStyle.transform = `translate3d(${parallaxX}px, ${parallaxY + floatOffsetY}px, 0px) ${shoeBaseTransform}`;
      } else {
          if (!shoeStyle.transition.includes('transform')) shoeStyle.transition = 'transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1)';
          shoeStyle.transform = `translate3d(0px, 0px, 0px) ${shoeBaseTransform}`;
      }
    }
    
    if (effectEnabled) {
      const MAX_ROTATE = isMobile ? 15 : 12;
      const lightX = 50 - (transform.yaw / MAX_ROTATE) * 40;
      const lightY = 50 - (transform.pitch / MAX_ROTATE) * 40;
      const lightStyle = `radial-gradient(circle 1000px at ${lightX}% ${lightY}%, rgba(255, 240, 220, 0.2) 0%, rgba(173, 216, 230, 0.15) 40%, transparent 70%)`;
      Object.values(lightRefs).forEach(ref => {
        if(ref.current) {
          ref.current.style.backgroundImage = lightStyle;
          if (ref.current.style.opacity !== '1') ref.current.style.opacity = '1';
        }
      });
    } else {
      Object.values(lightRefs).forEach(ref => {
        if(ref.current && ref.current.style.opacity !== '0') ref.current.style.opacity = '0';
      });
    }

    animationFrameId.current = requestAnimationFrame(animate);
  }, [isMobile]);

  useEffect(() => {
    if (!isMobile) {
      if (window.FaceMesh) {
        faceMeshRef.current = new window.FaceMesh({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
        });
        faceMeshRef.current.setOptions({ maxNumFaces: 1, refineLandmarks: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
        faceMeshRef.current.onResults(onResults);
      } else {
        console.error("MediaPipe FaceMesh library failed to load.");
      }
    }
    animationFrameId.current = requestAnimationFrame(animate);
    return () => {
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
      if (faceMeshRef.current) try { faceMeshRef.current.close(); } catch(e) { console.warn('FaceMesh already closed.'); }
    };
  }, [onResults, animate, isMobile]);

  useEffect(() => {
    if (isMotionControlEnabled && !isMobile) {
      const videoElement = videoRef.current;
      const startCamera = async () => {
        if (!window.FaceMesh || !window.Camera || !faceMeshRef.current) {
            setStatus("Tracking library failed to load.");
            return;
        }
        if (cameraRef.current || !videoElement) return;
        
        setIsCameraStarting(true);
        setStatus('Initializing...');
        try {
          cameraRef.current = new window.Camera(videoElement, {
            onFrame: async () => faceMeshRef.current.send({ image: videoElement }),
            width: 640, height: 480,
          });
          await cameraRef.current.start();
          setStatus('Ready');
        } catch (err: any) {
          console.error("Failed to start camera:", err);
          if (err.name === 'NotAllowedError') {
              setStatus("Camera permission denied.");
          } else if (err.name === 'NotFoundError') {
              setStatus("No camera found on this device.");
          } else {
              setStatus("Failed to start the camera.");
          }
          cameraRef.current = null;
        } finally {
          setIsCameraStarting(false);
        }
      };
      startCamera();
    }
    return () => {
      if (cameraRef.current) {
        try { cameraRef.current.stop(); } catch (e) { console.warn('Camera already stopped'); }
        cameraRef.current = null;
        setStatus('Camera off');
      }
    };
  }, [isMotionControlEnabled, isMobile]);

  useEffect(() => {
    if (!isMobile || !isMotionControlEnabled) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
        if (event.beta === null || event.gamma === null) return;
        if (!neutralOrientationRef.current) neutralOrientationRef.current = { beta: event.beta, gamma: event.gamma };
        const neutral = neutralOrientationRef.current;
        const beta = event.beta - neutral.beta;
        const gamma = event.gamma - neutral.gamma;

        const SENSITIVITY = 0.7, MAX_ROTATE = 15;
        const target = {
            pitch: Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, beta * SENSITIVITY)),
            yaw: Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, gamma * SENSITIVITY)),
        };
        const t = smoothedTransformRef.current, alpha = 0.09;
        t.pitch = alpha * target.pitch + (1 - alpha) * t.pitch;
        t.yaw = alpha * target.yaw + (1 - alpha) * t.yaw;
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [isMobile, isMotionControlEnabled]);

  const handleToggleMotionControl = (enabled: boolean) => {
    if (isMobile && enabled) {
        if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
            window.DeviceOrientationEvent.requestPermission().then(state => {
                if (state === 'granted') {
                    setIsMotionControlEnabled(true);
                    setStatus('Gyro enabled');
                } else {
                    setStatus('Gyro permission denied.');
                }
            }).catch(() => setStatus('Error requesting permission.'));
        } else {
            setIsMotionControlEnabled(true);
            setStatus('Gyro enabled');
        }
    } else {
        setIsMotionControlEnabled(enabled);
        if (!enabled) {
            neutralOrientationRef.current = null;
            setStatus(isMobile ? 'Gyro off' : 'Camera off');
        }
    }
  };

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    const newGrabState = !isGrabLockedRef.current;
    isGrabLockedRef.current = newGrabState;
    setIsGrabLocked(newGrabState); // Trigger UI update for the indicator
    
    if (newGrabState) {
      lastMousePositionRef.current = { x: e.clientX, y: e.clientY };
    }
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isGrabLockedRef.current) return;
    const deltaX = e.clientX - lastMousePositionRef.current.x;
    const deltaY = e.clientY - lastMousePositionRef.current.y;
    const SENSITIVITY = 0.2, MAX_TILT_X = 40, MAX_TILT_Y_RANGE = 45, DEFAULT_Y = -20;
    productRotationRef.current.y += deltaX * SENSITIVITY;
    productRotationRef.current.x -= deltaY * SENSITIVITY;
    productRotationRef.current.x = Math.max(-MAX_TILT_X, Math.min(MAX_TILT_X, productRotationRef.current.x));
    productRotationRef.current.y = Math.max(DEFAULT_Y - MAX_TILT_Y_RANGE, Math.min(DEFAULT_Y + MAX_TILT_Y_RANGE, productRotationRef.current.y));
    lastMousePositionRef.current = { x: e.clientX, y: e.clientY };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen overflow-hidden bg-black relative touch-none">
      <video ref={videoRef} className="hidden" playsInline></video>

      {appState === 'initial' && 
        <LandingPageUI onGenerate={handleGenerate} isGenerating={false} />
      }

      {appState === 'ready' && <BackButton onClick={handleGoBack} />}
      
      <div 
        className="flex-grow w-full h-full relative"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        style={{ cursor: 'crosshair' }}
      >
        <SceneViewer sceneRef={sceneRef} shoeRef={shoeRef} lightRefs={lightRefs} appState={appState} productImage={productImage} logoImage={logoImage} slogan={slogan} />
      </div>

      {appState !== 'initial' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-full px-4">
          <Controls 
            onToggle={handleToggleMotionControl} 
            isEnabled={isMotionControlEnabled} 
            isStarting={isCameraStarting} 
            isMobile={isMobile}
            onToggleCameraFeed={setIsCameraFeedVisible}
            isCameraFeedVisible={isCameraFeedVisible}
          />
        </div>
      )}
      
      {appState === 'ready' && <GrabIndicator isLocked={isGrabLocked} />}

      {appState === 'ready' && isMotionControlEnabled && !isMobile && isCameraFeedVisible && <CameraFeed canvasRef={canvasRef} />}
      
      {(appState === 'ready' && (isCameraStarting || (isMotionControlEnabled && status !== 'Ready' && status !== 'Gyro enabled' && status !== 'Gyro off' && status !== 'Camera off'))) && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <StatusIndicator message={status} isLoading={isCameraStarting} />
        </div>
      )}
      {appState === 'generating' && (
         <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <StatusIndicator message="Generating your experience..." isLoading={true} />
        </div>
      )}
    </div>
  );
}
