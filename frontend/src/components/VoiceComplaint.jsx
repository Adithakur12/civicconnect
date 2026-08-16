import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { categorizeFromText } from '@/lib/voiceTriage';

export default function VoiceComplaint({ onResult }) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [supported, setSupported] = useState(true);
  const recRef = useRef(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSupported(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let text = '';
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      setTranscript(text);
      if (e.results[0].isFinal) {
        const triage = categorizeFromText(text);
        onResult?.({ transcript: text, ...triage });
        setListening(false);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
  }, [onResult]);

  function toggle() {
    if (!recRef.current) return;
    if (listening) {
      recRef.current.stop();
      setListening(false);
    } else {
      setTranscript('');
      recRef.current.start();
      setListening(true);
    }
  }

  if (!supported) {
    return <p className="text-xs text-ink/50">Voice input needs Chrome/Edge with Web Speech API.</p>;
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-forest/10 bg-white/60 px-3 py-2 dark:bg-white/5 dark:border-white/10">
      <Button type="button" size="icon" variant={listening ? 'danger' : 'secondary'} onClick={toggle}>
        {listening ? <MicOff size={16} /> : <Mic size={16} />}
      </Button>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-moss dark:text-leaf">
          {listening ? 'Listening…' : 'Voice to complaint'}
        </p>
        <p className="truncate text-sm text-ink/70 dark:text-white/70">
          {transcript || 'Describe the issue out loud'}
        </p>
      </div>
    </div>
  );
}
