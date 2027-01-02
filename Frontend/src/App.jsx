// React ke zaroori hooks import kar rahe hain
import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [showTextInput, setShowTextInput] = useState(false);
  const [typedMessage, setTypedMessage] = useState('');

  const [headingText, setHeadingText] = useState('How Can I Help You Today?');
  const [statusText, setStatusText] = useState('Mic dabakar apni baat bolein...');

  const recognitionRef = useRef(null);
  const chatHistoryRef = useRef([]);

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

  // 1. AI ke jawab ko bol kar sunane wala function
  const speakReply = (replyText) => {
    window.speechSynthesis.cancel();

    setTimeout(() => {
      const speech = new SpeechSynthesisUtterance(replyText);
      speech.lang = 'hi-IN';
      speech.rate = 1.05;
      speech.pitch = 1.0;

      speech.onstart = () => {
        setIsSpeaking(true);
        setHeadingText('Dost Bol Raha Hai...');
      };

      speech.onend = () => {
        setIsSpeaking(false);
        setHeadingText('How Can I Help You Today?');
      };

      speech.onerror = () => {
        setIsSpeaking(false);
        setHeadingText('How Can I Help You Today?');
      };

      window.speechSynthesis.speak(speech);
    }, 100);
  };

  // 2. Message ko Backend (Render Server) ke paas bhejne wala function
  const sendToBackend = async (userMessageText) => {
    try {
      setHeadingText('Soch Raha Hoon...');
      setStatusText(`Aapne kaha: "${userMessageText}"`);

      const response = await axios.post(`${BACKEND_URL}/api/chat`, {
        userMessage: userMessageText,
        history: chatHistoryRef.current.slice(-10),
      });

      const aiReply = response.data.reply;

      // Purani memory mein save karein
      chatHistoryRef.current = [
        ...chatHistoryRef.current,
        { role: 'user', parts: [{ text: userMessageText }] },
        { role: 'model', parts: [{ text: aiReply }] },
      ];

      setStatusText(aiReply);
      speakReply(aiReply);

    } catch (error) {
      console.error('Backend Error:', error);
      setHeadingText('Connection Error');
      const serverError =
        error.response?.data?.error ||
        'Render server sleep mode se jag raha hai, 20 second baad phir se bolein.';
      setStatusText(serverError);
    }
  };
  // 3. Mic button dabane par ek baar saaf aawaz sunne wala function (No Tidu-Tidu Beep!)
  const handleMicClick = () => {
    setShowTextInput(false);

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Aapka browser voice support nahi karta. Kripya Google Chrome use karein.');
      return;
    }

    // Agar pehle se sun raha hai toh band karein
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    // Mobile speaker ko touch par unlock karein aur purani aawaz rokein
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    const unlockSpeech = new SpeechSynthesisUtterance('');
    window.speechSynthesis.speak(unlockSpeech);

    const recognition = new SpeechRecognition();
    recognition.lang = 'hi-IN';
    recognition.continuous = false;     // Ek vakya sun kar apne aap rukega (No loop beep!)
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setHeadingText('Main Sun Raha Hoon...');
      setStatusText('Boliye dost, kya baat karni hai?');
    };

    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript;
      setIsListening(false);
      if (spokenText && spokenText.trim() !== '') {
        sendToBackend(spokenText);
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setHeadingText('How Can I Help You Today?');
      if (event.error === 'no-speech') {
        setStatusText('Kuch sunai nahi diya, Mic dabakar phir bolein.');
      } else if (event.error === 'not-allowed') {
        setStatusText('Phone settings se Chrome ko Mic ki permission dein.');
      } else {
        setStatusText('Mic dabakar dobara koshish karein.');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (e) {}
  };

  // 4. Type karke message bhejne wala function
  const handleTypedSubmit = (e) => {
    e.preventDefault();
    if (!typedMessage.trim()) return;

    window.speechSynthesis.cancel();
    const unlockSpeech = new SpeechSynthesisUtterance('');
    window.speechSynthesis.speak(unlockSpeech);

    const msg = typedMessage;
    setTypedMessage('');
    setShowTextInput(false);
    sendToBackend(msg);
  };

  // 5. 'X' button dabane par sab kuch rokne aur memory saaf karne wala function
  const handleStopClick = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    window.speechSynthesis.cancel();
    setIsListening(false);
    setIsSpeaking(false);
    chatHistoryRef.current = [];
    setHeadingText('How Can I Help You Today?');
    setStatusText('Nayi baat shuru karne ke liye Mic dabayein.');
  };

  return (
    <div className="page-wrapper">
      <div className="app-container">
        
        {/* Upar ka Header */}
        <div className="header">
          <span className="badge">
            {isListening && <span className="live-dot"></span>}
            {isListening ? 'Listening...' : 'AI Dost 1.0'}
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
            className={`mic-btn ${isListening ? 'active' : ''}`}
            onClick={handleMicClick}
            title="Baat Karein"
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
            onClick={handleStopClick}
            title="Band Karein aur Memory Saaf Karein"
          >
            ✕
          </button>
        </div>

      </div>
    </div>
  );
}

export default App;
