// React ke zaroori hooks import kar rahe hain
import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const [isCallActive, setIsCallActive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Text mode box kholne ya band karne ke liye state
  const [showTextInput, setShowTextInput] = useState(false);
  const [typedMessage, setTypedMessage] = useState('');

  const [headingText, setHeadingText] = useState('How Can I Help You Today?');
  const [statusText, setStatusText] = useState('Ek baar Mic dabakar live baat shuru karein...');

  // References (Mobile aur Laptop dono par exact sync ke liye)
  const recognitionRef = useRef(null);
  const isCallActiveRef = useRef(false);
  const isProcessingRef = useRef(false);
  const gotResultRef = useRef(false); // Mobile Chrome bug fix
  const chatHistoryRef = useRef([]);

  // Live Backend URL
  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';

  // Browser tab aur mobile icon ke liye Glowing Orb PNG logo banana
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(22, 20, 4, 32, 32, 30);
    grad.addColorStop(0, '#67e8f9');
    grad.addColorStop(0.5, '#7e22ce');
    grad.addColorStop(1, '#1e1b4b');

    ctx.beginPath();
    ctx.arc(32, 32, 29, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#a855f7';
    ctx.stroke();

    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = canvas.toDataURL('image/png');
  }, []);

  // 1. Mic ko shuru karne wala function (Mobile Chrome ke liye optimized)
  const startListening = () => {
    if (!isCallActiveRef.current || isProcessingRef.current) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Aapka browser voice support nahi karta. Kripya Google Chrome use karein.');
      return;
    }

    gotResultRef.current = false;

    const recognition = new SpeechRecognition();
    recognition.lang = 'hi-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setIsSpeaking(false);
      setHeadingText('Main Sun Raha Hoon...');
      setStatusText('Boliye dost, main sun raha hoon...');
    };

    // Jab mobile ya laptop mic user ki baat pakad le
    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript;
      if (spokenText && spokenText.trim() !== '') {
        gotResultRef.current = true;
        isProcessingRef.current = true;
        setIsListening(false);
        sendToBackend(spokenText);
      }
    };

    recognition.onerror = (event) => {
      console.log('Mic error:', event.error);
      setIsListening(false);
    };

    // Mobile Chrome mein onend pehle chalta hai, isliye 500ms ruk kar check karenge
    recognition.onend = () => {
      setIsListening(false);
      setTimeout(() => {
        if (isCallActiveRef.current && !isProcessingRef.current && !gotResultRef.current) {
          startListening();
        }
      }, 500);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (e) {}
  };

  // 2. AI ke jawab ko bol kar sunane wala function
  const speakReply = (replyText) => {
    window.speechSynthesis.cancel();

    let hasRestarted = false;
    const goToNextTurn = () => {
      if (hasRestarted) return;
      hasRestarted = true;
      setIsSpeaking(false);
      isProcessingRef.current = false;
      gotResultRef.current = false;

      if (isCallActiveRef.current) {
        startListening();
      } else {
        setHeadingText('How Can I Help You Today?');
      }
    };

    setTimeout(() => {
      const speech = new SpeechSynthesisUtterance(replyText);
      speech.lang = 'hi-IN';
      speech.rate = 1.05;
      speech.pitch = 1.0;

      const estimatedTime = Math.max(3500, replyText.length * 85);
      const fallbackTimer = setTimeout(() => {
        goToNextTurn();
      }, estimatedTime);

      speech.onstart = () => {
        setIsSpeaking(true);
        setHeadingText('Dost Bol Raha Hai...');
      };

      speech.onend = () => {
        clearTimeout(fallbackTimer);
        goToNextTurn();
      };

      speech.onerror = () => {
        clearTimeout(fallbackTimer);
        goToNextTurn();
      };

      window.speechSynthesis.speak(speech);
    }, 100);
  };
  // 3. Message ko Backend ke paas bhejne wala function
  const sendToBackend = async (userMessageText) => {
    try {
      setHeadingText('Soch Raha Hoon...');
      setStatusText(`"${userMessageText}"`);

      const response = await axios.post(`${BACKEND_URL}/api/chat`, {
        userMessage: userMessageText,
        history: chatHistoryRef.current.slice(-10),
      });

      const aiReply = response.data.reply;

      chatHistoryRef.current = [
        ...chatHistoryRef.current,
        { role: 'user', parts: [{ text: userMessageText }] },
        { role: 'model', parts: [{ text: aiReply }] },
      ];

      setStatusText(aiReply);
      speakReply(aiReply);

    } catch (error) {
      console.error('Backend Error:', error);
      setHeadingText('Thoda Rukein...');
      const serverError = error.response?.data?.error || 'Server wake up ho raha hai, 10 sec baad bolein...';
      setStatusText(serverError);

      setTimeout(() => {
        isProcessingRef.current = false;
        gotResultRef.current = false;
        if (isCallActiveRef.current) {
          startListening();
        }
      }, 3000);
    }
  };

  // 4. Mic button dabane par Live Call shuru ya band karne wala function
  const handleMicToggle = () => {
    setShowTextInput(false);
    if (!isCallActive) {
      // Mobile browser ke speaker ko user click par unlock karna
      const unlockSpeech = new SpeechSynthesisUtterance('');
      window.speechSynthesis.speak(unlockSpeech);

      isCallActiveRef.current = true;
      isProcessingRef.current = false;
      gotResultRef.current = false;
      setIsCallActive(true);
      startListening();
    } else {
      stopEverything('Call band kar di gayi hai. Dobara baat karne ke liye Mic dabayein.');
    }
  };

  // 5. Type karke message bhejne wala function
  const handleTypedSubmit = (e) => {
    e.preventDefault();
    if (!typedMessage.trim()) return;
    const unlockSpeech = new SpeechSynthesisUtterance('');
    window.speechSynthesis.speak(unlockSpeech);

    const msg = typedMessage;
    setTypedMessage('');
    setShowTextInput(false);
    sendToBackend(msg);
  };

  // 6. Sab kuch rokne wala helper function
  const stopEverything = (message, clearMemory = false) => {
    isCallActiveRef.current = false;
    isProcessingRef.current = false;
    gotResultRef.current = false;
    setIsCallActive(false);
    setIsListening(false);
    setIsSpeaking(false);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    window.speechSynthesis.cancel();

    if (clearMemory) {
      chatHistoryRef.current = [];
    }

    setHeadingText('How Can I Help You Today?');
    setStatusText(message);
  };

  return (
    <div className="page-wrapper">
      <div className="app-container">
        
        {/* Upar ka Header */}
        <div className="header">
          <span className="badge">
            {isCallActive && <span className="live-dot"></span>}
            {isCallActive ? 'Live Voice Active' : 'AI Dost 1.0'}
          </span>
        </div>

        {/* Beech ka 3D Glowing Orb + Energy Waves */}
        <div className="orb-wrapper">
          <div className="orb-ring"></div>
          <div className={`orb-wave ${isListening || isSpeaking ? 'active' : ''}`}></div>
          <div
            className={`orb ${isListening ? 'listening' : ''} ${isSpeaking ? 'speaking' : ''}`}
          ></div>
        </div>

        {/* Beech ka Heading aur Live Captions */}
        <div className="text-area">
          <h1>{headingText}</h1>
          <div className="caption-box">
            <p>{statusText}</p>
          </div>
        </div>

        {/* Agar 💬 button dabaya ho toh type karne ka box dikhega */}
        {showTextInput && (
          <form className="text-input-bar" onSubmit={handleTypedSubmit}>
            <input
              type="text"
              placeholder="Yahan type karke poochein..."
              value={typedMessage}
              onChange={(e) => setTypedMessage(e.target.value)}
              autoFocus
            />
            <button type="submit">Send</button>
          </form>
        )}

        {/* Neeche ke 3 Glass Control Buttons */}
        <div className="controls">
          <button
            className="side-btn"
            onClick={() => setShowTextInput(!showTextInput)}
            title="Type karke baat karein"
          >
            💬
          </button>

          <button
            className={`mic-btn ${isCallActive ? 'active' : ''}`}
            onClick={handleMicToggle}
            title={isCallActive ? 'Call Band Karein' : 'Live Baat Shuru Karein'}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <rect x="9" y="2" width="6" height="11" rx="3" fill="white" />
              <line x1="9" y1="6" x2="11.5" y2="6" stroke="#7e22ce" strokeWidth="1.2" />
              <line x1="9" y1="8.5" x2="11.5" y2="8.5" stroke="#7e22ce" strokeWidth="1.2" />
              <path
                d="M5 10V11C5 14.866 8.13401 18 12 18C15.866 18 19 14.866 19 11V10"
                stroke="white"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <line x1="12" y1="18" x2="12" y2="22" stroke="white" strokeWidth="2.2" />
              <line x1="8" y1="22" x2="16" y2="22" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>

          <button
            className="side-btn"
            onClick={() => stopEverything('Nayi baat shuru karne ke liye Mic dabayein.', true)}
            title="Call Band Karein aur Memory Saaf Karein"
          >
            ✕
          </button>
        </div>

      </div>
    </div>
  );
}

export default App;
