/* ==========================================================================
   RailQ Hands-Free Multilingual AI Voice Assistant (Siri/Gemini Style)
   - Wake phrases: "Hello RailQ" | "హలో రైల్ క్యూ" | "हेलो रेलक्यू"
   - Standby vs Awake state so random chatter doesn't fake wake activation
   - Continuous SpeechRecognition + 2.2s silence debounce (never drops words)
   - Reliable SpeechSynthesis with async voice loading, echo-safe mic pause,
     and honest browser limitation / missing-voice handling
   ========================================================================== */
(function (global) {
  'use strict';

  const LANG_META = {
    auto: { code: 'auto', label: 'Auto Detect' },
    'te-IN': { code: 'te-IN', label: 'తెలుగు' },
    'hi-IN': { code: 'hi-IN', label: 'हिन्दी' },
    'en-IN': { code: 'en-IN', label: 'English' }
  };

  const SILENCE_SUBMIT_MS = 2200;
  const NO_SPEECH_TIMEOUT_MS = 14000;
  const MAX_UNEXPECTED_RESTARTS = 2;

  class RailQVoiceAssistant {
    constructor() {
      const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition || null;
      this.SpeechRecognition = SpeechRec;
      this.recognition = null;
      this.synthesisSupported = typeof global.speechSynthesis !== 'undefined';
      this.recognitionSupported = !!SpeechRec;

      // State machine: 'idle' | 'standby' | 'listening' | 'processing' | 'speaking' | 'error'
      this.state = 'idle';
      this.muted = false;
      this.handsFreeEnabled = false;
      this.awake = false; // false = waiting for wake phrase; true = active conversation
      this.languageMode = 'auto'; // 'auto' | 'te-IN' | 'hi-IN' | 'en-IN'
      this.activeLanguage = 'en-IN';
      this.speechRate = 0.96;

      this.sessionId = 0;
      this.userStopped = false;
      this.sessionStartedAt = 0;
      this.rapidCrashCount = 0;
      this.committedTranscript = '';
      this.sessionFinalText = '';
      this.sessionInterimText = '';
      this.silenceTimer = null;
      this.noSpeechTimer = null;
      this.unexpectedRestartCount = 0;

      this._activeUtterance = null;
      this._speakTimer = null;
      this._speakWatchdog = null;
      this._resumeMicTimer = null;
      this._speakToken = 0;

      this.lastTranscript = '';
      this.lastResponse = '';
      this.lastResponseLang = 'en-IN';
      this.voiceAvailabilityNotice = '';
      this.handsFreeNotice = 'Hands-free inactive — press Enable Hands-Free Voice once to start.';
      this.availableVoices = [];
      this.listeners = [];
      this.onCommandHandler = null;

      if (this.synthesisSupported) {
        this.refreshVoices();
        if (typeof global.speechSynthesis.addEventListener === 'function') {
          global.speechSynthesis.addEventListener('voiceschanged', () => this.refreshVoices());
        } else {
          global.speechSynthesis.onvoiceschanged = () => this.refreshVoices();
        }
      }

      // Pause/inform honestly if browser tab is suspended
      if (typeof global.document !== 'undefined' && typeof global.document.addEventListener === 'function') {
        global.document.addEventListener('visibilitychange', () => {
          if (global.document.hidden && this.handsFreeEnabled && this.recognition) {
            this.handsFreeNotice = 'Tab hidden — browser suspended background microphone. Reactivate when returning.';
            this.disableHandsFree(false);
          }
        });
      }
    }

    refreshVoices() {
      if (!this.synthesisSupported || !global.speechSynthesis.getVoices) return [];
      this.availableVoices = global.speechSynthesis.getVoices() || [];
      this.updateVoiceAvailabilityNotice();
      this.emit();
      return this.availableVoices;
    }

    ensureVoicesLoaded(timeoutMs = 1200) {
      if (!this.synthesisSupported || !global.speechSynthesis.getVoices) {
        return Promise.resolve([]);
      }
      const existing = global.speechSynthesis.getVoices() || [];
      if (existing.length > 0) {
        this.availableVoices = existing;
        return Promise.resolve(existing);
      }

      return new Promise((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          this.availableVoices = global.speechSynthesis.getVoices() || [];
          resolve(this.availableVoices);
        };

        const timer = setTimeout(done, timeoutMs);
        const onVoices = () => {
          const list = global.speechSynthesis.getVoices() || [];
          if (list.length > 0) {
            clearTimeout(timer);
            done();
          }
        };

        if (typeof global.speechSynthesis.addEventListener === 'function') {
          global.speechSynthesis.addEventListener('voiceschanged', onVoices, { once: true });
        }
      });
    }

    getVoiceForLanguage(langCode) {
      if (!this.availableVoices.length && this.synthesisSupported && global.speechSynthesis.getVoices) {
        this.availableVoices = global.speechSynthesis.getVoices() || [];
      }
      const target = (langCode || 'en-IN').toLowerCase();
      const prefix = target.split('-')[0];
      const exact = this.availableVoices.find((v) => v.lang && v.lang.toLowerCase() === target);
      if (exact) return exact;
      return this.availableVoices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix)) || null;
    }

    updateVoiceAvailabilityNotice() {
      const lang = this.getEffectiveLanguage();
      if (!this.synthesisSupported) {
        this.voiceAvailabilityNotice =
          `Recognition locale: ${lang} • Browser speech output unavailable (text guidance active).`;
        return;
      }
      const voice = this.getVoiceForLanguage(lang);
      if (voice) {
        this.voiceAvailabilityNotice = `Recognition: ${lang} • Voice: ${voice.name} (${voice.lang})`;
      } else {
        this.voiceAvailabilityNotice = `Recognition: ${lang} • Audio output: browser ${lang} locale (text always shown).`;
      }
    }

    getEffectiveLanguage() {
      return this.languageMode === 'auto' ? this.activeLanguage : this.languageMode;
    }

    subscribe(fn) {
      this.listeners.push(fn);
    }

    emit() {
      const snapshot = this.getSnapshot();
      for (const fn of this.listeners) fn(snapshot);
    }

    getSnapshot() {
      const effLang = this.getEffectiveLanguage();
      const hasNativeVoice = !!this.getVoiceForLanguage(effLang);
      return {
        state: this.state,
        muted: this.muted,
        handsFreeEnabled: this.handsFreeEnabled,
        awake: this.awake,
        languageMode: this.languageMode,
        activeLanguage: effLang,
        languageLabel: (LANG_META[effLang] && LANG_META[effLang].label) || effLang,
        speechRate: this.speechRate,
        recognitionSupported: this.recognitionSupported,
        synthesisSupported: this.synthesisSupported,
        hasNativeVoice,
        voiceAvailabilityNotice: this.voiceAvailabilityNotice,
        handsFreeNotice: this.handsFreeNotice,
        lastTranscript: this.lastTranscript,
        lastResponse: this.lastResponse
      };
    }

    setLanguageMode(mode) {
      if (!LANG_META[mode]) return;
      this.languageMode = mode;
      if (mode !== 'auto') {
        this.activeLanguage = mode;
      }
      this.updateVoiceAvailabilityNotice();
      this.emit();

      if (this.state === 'listening' || this.state === 'standby') {
        this.pauseRecognitionTemporarily();
        setTimeout(() => {
          if (this.handsFreeEnabled || this.awake) this.beginRecognitionSession();
        }, 200);
      }
    }

    setSpeechRate(rate) {
      this.speechRate = Math.max(0.65, Math.min(1.25, Number(rate) || 0.96));
      this.emit();
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.muted) this.stopSpeaking();
      this.emit();
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    clearTimers() {
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
      if (this.noSpeechTimer) {
        clearTimeout(this.noSpeechTimer);
        this.noSpeechTimer = null;
      }
      if (this._resumeMicTimer) {
        clearTimeout(this._resumeMicTimer);
        this._resumeMicTimer = null;
      }
    }

    /**
     * Automatically starts hands-free standby if microphone permission is already granted.
     */
    async tryAutoStartIfPermitted() {
      if (!this.recognitionSupported || typeof navigator === 'undefined' || !navigator.permissions) {
        return false;
      }
      try {
        const perm = await navigator.permissions.query({ name: 'microphone' });
        if (perm && perm.state === 'granted' && !this.handsFreeEnabled) {
          this.enableHandsFree(true);
          return true;
        }
      } catch (_) {}
      return false;
    }

    /**
     * One-time user-gesture activation for Siri/Gemini-style hands-free voice.
     */
    enableHandsFree(silentStart = false) {
      if (!this.recognitionSupported) {
        this.handsFreeEnabled = false;
        this.state = 'error';
        this.handsFreeNotice =
          'Speech recognition is not supported in this browser. Type commands or use quick chips below.';
        this.emit();
        return false;
      }

      this.handsFreeEnabled = true;
      this.awake = false; // Wait for "Hello RailQ" wake phrase!
      this.userStopped = false;
      this.handsFreeNotice = 'Hands-free active — say "Hello RailQ", "హలో రైల్ క్యూ", or "हेलो रेलक्यू".';
      if (silentStart) {
        this.beginRecognitionSession();
      } else {
        this.speak(
          'Hands-free voice is ready. Say Hello RailQ whenever you need navigation help.',
          'en-IN'
        );
      }
      return true;
    }

    disableHandsFree(speakNote = true) {
      this.handsFreeEnabled = false;
      this.awake = false;
      this.userStopped = true;
      this.sessionId += 1;
      this.teardownRecognition();
      if (this.state === 'listening' || this.state === 'standby') {
        this.state = 'idle';
      }
      if (speakNote) {
        this.handsFreeNotice = 'Hands-free disabled by user.';
      }
      this.emit();
    }

    toggleHandsFree() {
      if (this.handsFreeEnabled) {
        this.disableHandsFree(true);
        return false;
      }
      return this.enableHandsFree();
    }

    stopSpeaking() {
      if (this._speakTimer) {
        clearTimeout(this._speakTimer);
        this._speakTimer = null;
      }
      if (this._speakWatchdog) {
        clearTimeout(this._speakWatchdog);
        this._speakWatchdog = null;
      }
      this._activeUtterance = null;
      if (this.synthesisSupported) {
        try {
          global.speechSynthesis.cancel();
        } catch (_) {}
      }
      if (this.state === 'speaking') {
        this.state = this.handsFreeEnabled ? (this.awake ? 'listening' : 'standby') : 'idle';
      }
      this.emit();
    }

    pauseRecognitionTemporarily() {
      this.sessionId += 1;
      this.committedTranscript = '';
      this.sessionFinalText = '';
      this.sessionInterimText = '';
      this.teardownRecognition();
    }

    async speak(text, langOverride = null, fallbackEnglishText = null) {
      if (!text) return;
      const mySpeakToken = ++this._speakToken;
      const targetLang = langOverride || this.getEffectiveLanguage();
      this.lastResponse = text;
      this.lastResponseLang = targetLang;

      // Prevent self-echo: pause active recognition while speaking
      this.pauseRecognitionTemporarily();

      const scheduleHandsFreeResume = () => {
        if (this.handsFreeEnabled && !this.userStopped && this.recognitionSupported) {
          this._resumeMicTimer = setTimeout(() => {
            if (this.handsFreeEnabled && !this.userStopped && this.state !== 'speaking') {
              this.unexpectedRestartCount = 0;
              this.beginRecognitionSession();
            }
          }, 340);
        }
      };

      if (this.muted || !this.synthesisSupported) {
        this.updateVoiceAvailabilityNotice();
        this.state = this.handsFreeEnabled ? (this.awake ? 'listening' : 'standby') : 'idle';
        this.emit();
        scheduleHandsFreeResume();
        return;
      }

      await this.ensureVoicesLoaded(1200);
      if (mySpeakToken !== this._speakToken) return;
      this.updateVoiceAvailabilityNotice();

      // Always attempt speaking the actual requested language natively first.
      // Never block or reject Telugu/Hindi simply because getVoices() lacked an offline entry.
      const matchedVoice = this.getVoiceForLanguage(targetLang);

      const wasBusy =
        global.speechSynthesis.speaking || global.speechSynthesis.pending || this._activeUtterance;
      this.stopSpeaking();

      const launchSpeech = (spokenText, spokenLang, voiceObj, allowFallback) => {
        try {
          const utter = new SpeechSynthesisUtterance(spokenText);
          if (voiceObj) utter.voice = voiceObj;
          utter.lang = spokenLang;
          utter.rate = this.speechRate;
          utter.pitch = 1.0;
          this._activeUtterance = utter;

          utter.onstart = () => {
            if (this._activeUtterance !== utter) return;
            this.state = 'speaking';
            this.emit();
          };

          const finishSpeech = () => {
            if (this._speakWatchdog) {
              clearTimeout(this._speakWatchdog);
              this._speakWatchdog = null;
            }
            if (this._activeUtterance !== utter) return;
            this._activeUtterance = null;
            this.state = this.handsFreeEnabled ? (this.awake ? 'listening' : 'standby') : 'idle';
            this.emit();
            scheduleHandsFreeResume();
          };

          utter.onend = finishSpeech;
          utter.onerror = (ev) => {
            const errType = ev && ev.error ? ev.error : '';
            if (
              allowFallback &&
              fallbackEnglishText &&
              (errType === 'language-unavailable' || errType === 'voice-unavailable' || errType === 'synthesis-unavailable')
            ) {
              const engVoice = this.getVoiceForLanguage('en-IN');
              if (engVoice) {
                this._activeUtterance = null;
                launchSpeech(fallbackEnglishText, engVoice.lang || 'en-IN', engVoice, false);
                return;
              }
            }
            if (errType && errType !== 'interrupted' && errType !== 'canceled') {
              this.voiceAvailabilityNotice = `Browser TTS notice (${errType}). Full ${targetLang} text is displayed.`;
            }
            finishSpeech();
          };

          const maxMs = Math.max(15000, spokenText.length * 160);
          this._speakWatchdog = setTimeout(finishSpeech, maxMs);

          global.speechSynthesis.speak(utter);
        } catch (err) {
          this.state = 'error';
          this.voiceAvailabilityNotice = `Unable to start speech synthesis: ${err.message}`;
          this.emit();
        }
      };

      this._speakTimer = setTimeout(() => launchSpeech(text, targetLang, matchedVoice, true), wasBusy ? 75 : 10);
    }

    teardownRecognition(preserveSilenceTimer = false) {
      if (this.noSpeechTimer) {
        clearTimeout(this.noSpeechTimer);
        this.noSpeechTimer = null;
      }
      if (this._resumeMicTimer) {
        clearTimeout(this._resumeMicTimer);
        this._resumeMicTimer = null;
      }
      if (!preserveSilenceTimer && this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
      if (this.recognition) {
        const old = this.recognition;
        this.recognition = null;
        old.onstart = null;
        old.onresult = null;
        old.onspeechend = null;
        old.onsoundend = null;
        old.onerror = null;
        old.onend = null;
        try {
          old.abort();
        } catch (_) {}
      }
    }

    getFullAccumulatedTranscript() {
      return [this.committedTranscript, this.sessionFinalText, this.sessionInterimText]
        .filter((s) => s && s.trim())
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    scheduleSilenceFinalization(delayMs = SILENCE_SUBMIT_MS) {
      if (this.silenceTimer) clearTimeout(this.silenceTimer);
      this.silenceTimer = setTimeout(() => {
        this.silenceTimer = null;
        const full = this.getFullAccumulatedTranscript();
        if (full && (this.state === 'listening' || this.state === 'standby')) {
          this.finalizeAccumulatedSpeech();
        }
      }, delayMs);
    }

    finalizeAccumulatedSpeech() {
      const fullCommand = this.getFullAccumulatedTranscript();
      this.committedTranscript = '';
      this.sessionFinalText = '';
      this.sessionInterimText = '';
      this.sessionId += 1;
      this.teardownRecognition();

      if (!fullCommand) {
        this.state = this.handsFreeEnabled ? (this.awake ? 'listening' : 'standby') : 'idle';
        this.emit();
        return;
      }

      this.handleRawUtterance(fullCommand);
    }

    /**
     * Manual fallback mic toggle (also wakes assistant immediately).
     */
    startListening() {
      if (!this.recognitionSupported) {
        this.state = 'error';
        this.lastResponse =
          'Speech recognition is not supported in this browser. Type or tap a command in Telugu, Hindi, or English below.';
        this.emit();
        return false;
      }

      if (this.state === 'speaking' || this._activeUtterance) {
        this.stopSpeaking();
      }

      if (this.state === 'listening') {
        const accumulated = this.getFullAccumulatedTranscript();
        if (accumulated) {
          this.finalizeAccumulatedSpeech();
        } else {
          this.stopListening(true);
        }
        return false;
      }

      this.awake = true; // Direct manual mic click activates immediately
      this.userStopped = false;
      this.committedTranscript = '';
      this.sessionFinalText = '';
      this.sessionInterimText = '';
      this.unexpectedRestartCount = 0;

      return this.beginRecognitionSession();
    }

    beginRecognitionSession(preserveSilenceTimer = false) {
      this.teardownRecognition(preserveSilenceTimer);
      const mySessionId = ++this.sessionId;
      this.sessionStartedAt = Date.now();

      try {
        const rec = new this.SpeechRecognition();
        this.recognition = rec;
        rec.lang = this.getEffectiveLanguage();
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        this.state = this.handsFreeEnabled && !this.awake ? 'standby' : 'listening';
        if (!this.getFullAccumulatedTranscript()) {
          this.lastTranscript = this.getListeningPrompt(rec.lang);
        }
        this.emit();

        if (!this.handsFreeEnabled) {
          this.noSpeechTimer = setTimeout(() => {
            if (mySessionId !== this.sessionId || this.state !== 'listening') return;
            if (!this.getFullAccumulatedTranscript()) {
              this.userStopped = true;
              this.teardownRecognition();
              this.state = 'idle';
              this.lastResponse = 'Listening timed out with no speech detected. Tap Speak or enable Hands-Free.';
              this.emit();
            }
          }, NO_SPEECH_TIMEOUT_MS);
        }

        rec.onstart = () => {
          if (mySessionId !== this.sessionId) return;
          this.sessionStartedAt = Date.now();
          this.state = this.handsFreeEnabled && !this.awake ? 'standby' : 'listening';
          this.emit();
        };

        rec.onresult = (event) => {
          if (mySessionId !== this.sessionId) return;
          if (this.noSpeechTimer) {
            clearTimeout(this.noSpeechTimer);
            this.noSpeechTimer = null;
          }
          this.unexpectedRestartCount = 0;
          this.rapidCrashCount = 0;

          let finalChunk = '';
          let interimChunk = '';
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res[0] ? res[0].transcript : '';
            if (res.isFinal) finalChunk += piece + ' ';
            else interimChunk += piece + ' ';
          }

          this.sessionFinalText = finalChunk.trim();
          this.sessionInterimText = interimChunk.trim();

          const combined = this.getFullAccumulatedTranscript();
          if (combined) {
            this.lastTranscript = combined;
            this.emit();
            this.scheduleSilenceFinalization(SILENCE_SUBMIT_MS);
          }
        };

        rec.onspeechend = () => {
          if (mySessionId !== this.sessionId) return;
          if (this.getFullAccumulatedTranscript() && !this.silenceTimer) {
            this.scheduleSilenceFinalization(SILENCE_SUBMIT_MS);
          }
        };

        rec.onsoundend = () => {
          if (mySessionId !== this.sessionId) return;
          if (this.getFullAccumulatedTranscript() && !this.silenceTimer) {
            this.scheduleSilenceFinalization(SILENCE_SUBMIT_MS);
          }
        };

        rec.onerror = (event) => {
          if (mySessionId !== this.sessionId) return;
          const err = event.error;

          if (err === 'not-allowed' || err === 'service-not-allowed') {
            this.handsFreeEnabled = false;
            this.awake = false;
            this.userStopped = true;
            this.teardownRecognition();
            this.state = 'error';
            this.handsFreeNotice = 'Microphone permission denied by browser.';
            this.lastResponse =
              'Microphone permission denied. Please allow mic access in browser settings or type commands below.';
            this.emit();
            return;
          }

          if (err === 'audio-capture') {
            this.handsFreeEnabled = false;
            this.awake = false;
            this.userStopped = true;
            this.teardownRecognition();
            this.state = 'error';
            this.handsFreeNotice = 'No microphone hardware found.';
            this.lastResponse = 'No microphone device found.';
            this.emit();
            return;
          }

          if (err === 'network') {
            this.handsFreeEnabled = false;
            this.userStopped = true;
            this.teardownRecognition();
            this.state = 'error';
            this.handsFreeNotice = 'Browser speech recognition service unavailable (network error).';
            this.lastResponse = 'Speech recognition service unavailable (network error). Type commands below.';
            this.emit();
            return;
          }

          if (err === 'no-speech' && this.getFullAccumulatedTranscript()) {
            this.finalizeAccumulatedSpeech();
            return;
          }
        };

        rec.onend = () => {
          if (mySessionId !== this.sessionId) return;

          if (this.sessionFinalText) {
            this.committedTranscript = [this.committedTranscript, this.sessionFinalText]
              .filter(Boolean)
              .join(' ')
              .trim();
            this.sessionFinalText = '';
          }
          if (this.sessionInterimText) {
            this.committedTranscript = [this.committedTranscript, this.sessionInterimText]
              .filter(Boolean)
              .join(' ')
              .trim();
            this.sessionInterimText = '';
          }

          this.recognition = null;

          if (this.userStopped || (this.state !== 'listening' && this.state !== 'standby')) {
            this.clearTimers();
            if (this.state === 'listening' || this.state === 'standby') {
              this.state = 'idle';
              this.emit();
            }
            return;
          }

          if (this.silenceTimer) {
            // Browser ended session while user was pausing mid-sentence:
            // Preserve silenceTimer AND committedTranscript while re-opening mic so user can finish speaking!
            if (this.unexpectedRestartCount < MAX_UNEXPECTED_RESTARTS) {
              this.unexpectedRestartCount += 1;
              setTimeout(() => {
                if (mySessionId === this.sessionId && !this.userStopped && this.silenceTimer) {
                  this.beginRecognitionSession(true);
                }
              }, 160);
            }
            return;
          }

          const captured = this.getFullAccumulatedTranscript();
          if (captured) {
            this.finalizeAccumulatedSpeech();
            return;
          }

          const elapsed = Date.now() - this.sessionStartedAt;
          if (elapsed < 900) {
            this.rapidCrashCount += 1;
          } else {
            this.rapidCrashCount = 0;
          }

          // Hands-free mode: stay ready across normal quiet browser idle timeouts,
          // but stop safely if browser is rapidly crashing (<900ms) repeatedly.
          if (this.handsFreeEnabled && this.rapidCrashCount < 3) {
            setTimeout(() => {
              if (mySessionId === this.sessionId && this.handsFreeEnabled && !this.userStopped) {
                this.beginRecognitionSession();
              }
            }, 320);
          } else if (!this.handsFreeEnabled && this.unexpectedRestartCount < MAX_UNEXPECTED_RESTARTS && this.rapidCrashCount < 3) {
            this.unexpectedRestartCount += 1;
            setTimeout(() => {
              if (mySessionId === this.sessionId && !this.userStopped) {
                this.beginRecognitionSession();
              }
            }, 250);
          } else {
            this.clearTimers();
            this.handsFreeEnabled = false;
            this.state = 'idle';
            this.handsFreeNotice = 'Browser paused microphone session. Click Enable Hands-Free to reactivate.';
            this.lastResponse = this.handsFreeNotice;
            this.emit();
          }
        };

        rec.start();
        return true;
      } catch (err) {
        this.teardownRecognition();
        this.handsFreeEnabled = false;
        this.state = 'error';
        this.handsFreeNotice = `Unable to start microphone: ${err.message}`;
        this.lastResponse = this.handsFreeNotice;
        this.emit();
        return false;
      }
    }

    stopListening(manualStop = true) {
      if (manualStop) {
        this.userStopped = true;
        this.handsFreeEnabled = false;
        this.awake = false;
      }
      this.sessionId += 1;
      this.committedTranscript = '';
      this.sessionFinalText = '';
      this.sessionInterimText = '';
      this.teardownRecognition();
      if (this.state === 'listening' || this.state === 'standby') {
        this.state = 'idle';
        this.emit();
      }
    }

    getListeningPrompt(lang) {
      if (this.handsFreeEnabled && !this.awake) {
        return 'Standby — say "Hello RailQ", "హలో రైల్ క్యూ", or "हेलो रेलक्यू"';
      }
      if (lang === 'te-IN') return 'వింటున్నాను... పూర్తిగా మాట్లాడండి (తెలుగు)';
      if (lang === 'hi-IN') return 'सुन रहा हूँ... पूरा वाक्य बोलें (हिन्दी)';
      return 'Listening... Speak your command naturally';
    }

    detectLanguage(text) {
      if (!text) return this.activeLanguage;
      if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN';
      if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';

      const lower = text.toLowerCase().trim();
      // Preserve active Telugu/Hindi session for short language-neutral commands like "Repeat"
      if (
        this.activeLanguage !== 'en-IN' &&
        /^(repeat|repeat that|repeat directions|pause|resume|next|stop)[.!\s]*$/.test(lower)
      ) {
        return this.activeLanguage;
      }

      // Romanized Telugu / Hindi detection when SpeechRecognition transcribes in Latin script
      if (/\b(nannu|teesukellu|daggariki|ekkada|unnanu|inka|entha|dooram|aapu|malli|cheppu|vellali)\b/.test(lower)) {
        return 'te-IN';
      }
      if (/\b(mujhe|le chalo|kahan|kaha|kitni|door|band karo|phir se|batao|jana hai|shauchalay|madad)\b/.test(lower)) {
        return 'hi-IN';
      }

      return 'en-IN';
    }

    /**
     * Detects wake phrases in English, Telugu, and Hindi and strips them cleanly
     * if followed immediately by a command. Never treats wake phrase as destination.
     */
    extractWakePhrase(rawText) {
      const text = (rawText || '').trim();
      const wakePatterns = [
        { lang: 'en-IN', re: /^(?:hello|hey|hi|ok(?:ay)?)\s+rail\s*(?:q|queue|cue|k)\b[,.\s!?-]*/i },
        { lang: 'en-IN', re: /^rail\s*(?:q|queue|cue)\b[,.\s!?-]*/i },
        { lang: 'te-IN', re: /^(?:హలో|నమస్కారం|హాయ్)\s*రైల్[\u200c\s]*(?:క్యూ|క్యు)(?:$|[,.\s!?-]+)/ },
        { lang: 'te-IN', re: /^రైల్[\u200c\s]*(?:క్యూ|క్యు)(?:$|[,.\s!?-]+)/ },
        { lang: 'hi-IN', re: /^(?:हेलो|हैलो|नमस्ते|हाय)\s*रेल[\s]*(?:क्यू|क्यु)(?:$|[,.\s!?-]+)/ },
        { lang: 'hi-IN', re: /^रेल[\s]*(?:क्यू|क्यु)(?:$|[,.\s!?-]+)/ }
      ];

      for (const wp of wakePatterns) {
        const m = text.match(wp.re);
        if (m) {
          const remainder = text.slice(m[0].length).trim();
          return { matched: true, lang: wp.lang, remainder };
        }
      }
      return { matched: false, lang: null, remainder: text };
    }

    /**
     * Handles utterances coming from the microphone (checks wake-word in standby mode).
     */
    handleRawUtterance(rawText) {
      const cleaned = (rawText || '').trim();
      if (!cleaned) return;

      const wake = this.extractWakePhrase(cleaned);

      // In Hands-Free Standby, ONLY activate on an explicit wake phrase!
      if (this.handsFreeEnabled && !this.awake) {
        if (!wake.matched) {
          this.lastTranscript = `[Standby ignored] ${cleaned}`;
          this.state = 'standby';
          this.emit();
          this.beginRecognitionSession();
          return;
        }
        this.awake = true;
        if (this.languageMode === 'auto' && wake.lang) {
          this.activeLanguage = wake.lang;
        }
        if (!wake.remainder) {
          this.processTextCommand(cleaned);
          return;
        }
        // Wake phrase + command spoken together
        this.processTextCommand(wake.remainder, wake.lang);
        return;
      }

      // Already awake
      if (wake.matched && wake.remainder) {
        this.processTextCommand(wake.remainder, wake.lang);
      } else {
        this.processTextCommand(cleaned);
      }
    }

    parseCommand(rawText, forcedLang = null) {
      const text = (rawText || '').trim();
      const lower = text.toLowerCase();
      if (!text) return { intent: 'unknown', lang: this.getEffectiveLanguage(), raw: rawText };

      const detectedLang = forcedLang || this.detectLanguage(text);
      const lang = this.languageMode === 'auto' ? detectedLang : this.languageMode;
      if (this.languageMode === 'auto') {
        this.activeLanguage = detectedLang;
      }

      // Voice-controlled language switching ("Speak in Telugu", "తెలుగులో మాట్లాడు", "हिन्दी में बोलो")
      if (
        /\b(speak in telugu|telugu mode|switch to telugu|use telugu)\b/i.test(lower) ||
        /(తెలుగులో మాట్లాడు|తెలుగు మోడ్)/.test(text)
      ) {
        return { intent: 'switch_language', targetLang: 'te-IN', lang: 'te-IN', raw: rawText };
      }
      if (
        /\b(speak in hindi|hindi mode|switch to hindi|use hindi)\b/i.test(lower) ||
        /(हिन्दी में बोलो|हिंदी में बोलो|हिन्दी मोड)/.test(text)
      ) {
        return { intent: 'switch_language', targetLang: 'hi-IN', lang: 'hi-IN', raw: rawText };
      }
      if (/\b(speak in english|english mode|switch to english|use english)\b/i.test(lower)) {
        return { intent: 'switch_language', targetLang: 'en-IN', lang: 'en-IN', raw: rawText };
      }

      // Wake phrase / Greeting (never treated as destination)
      const wake = this.extractWakePhrase(text);
      if (wake.matched && !wake.remainder) {
        return { intent: 'wake_activate', lang: wake.lang || lang, raw: rawText };
      }

      if (/^(hello|hi|hey)[.!\s]*$/i.test(lower) || /^(నమస్కారం|హలో)[.!\s]*$/.test(text) || /^(नमस्ते|हेलो)[.!\s]*$/.test(text)) {
        return { intent: 'wake_activate', lang, raw: rawText };
      }

      if (/\b(goodbye|go to sleep|standby mode)\b/i.test(lower) || /(బై|స్టాండ్‌బై)/.test(text) || /(अलविदा|स्टैंडबाय)/.test(text)) {
        return { intent: 'standby', lang, raw: rawText };
      }

      if (
        /\b(i need help|emergency|call station assistance|help me|sos)\b/i.test(lower) ||
        /(సహాయం|ఎమర్జెన్సీ|అత్యవసర)/.test(text) ||
        /(मदद|आपात|इमरजेंसी|सहायता)/.test(text)
      ) {
        return { intent: 'emergency', lang, raw: rawText };
      }

      if (
        /\b(stop navigation|cancel navigation|stop route|end navigation|stop guidance)\b/i.test(lower) ||
        /(నావిగేషన్ ఆపు|ఆపు|నావిగేషన్ ఆపేయ్|రద్దు)/.test(text) ||
        /(नेविगेशन बंद|बंद करो|रोको|नेविगेशन रोको)/.test(text)
      ) {
        return { intent: 'stop_navigation', lang, raw: rawText };
      }

      if (
        /\b(pause navigation|pause guidance|pause)\b/i.test(lower) ||
        /(పాజ్|నిలిపివేయి|కొద్దిసేపు ఆపు)/.test(text) ||
        /(रोकें|पॉज़|विराम)/.test(text)
      ) {
        return { intent: 'pause_navigation', lang, raw: rawText };
      }

      if (
        /\b(resume navigation|continue navigation|resume)\b/i.test(lower) ||
        /(కొనసాగించు|మళ్ళీ ప్రారంభించు)/.test(text) ||
        /(फिर शुरू|जारी रखो|आगे बढ़ो)/.test(text)
      ) {
        return { intent: 'resume_navigation', lang, raw: rawText };
      }

      if (
        /\b(repeat|repeat the directions|repeat directions|repeat that|say again)\b/i.test(lower) ||
        /(మళ్ళీ చెప్పు|మళ్లీ చెప్పు|దిశలను మళ్ళీ|తిరిగి చెప్పు)/.test(text) ||
        /(फिर से बताओ|दोबारा बताओ|दिशा फिर से|दोहराओ)/.test(text)
      ) {
        return { intent: 'repeat_directions', lang, raw: rawText };
      }

      if (
        /\b(what is next|next step|next direction|next instruction|which way|which direction|where should i turn|next turn)\b/i.test(lower) ||
        /(తర్వాత ఏ వైపు|తరువాత ఏ వైపు|ఏ వైపు తిరగాలి|తర్వాత ఏమిటి|ఎటు వెళ్ళాలి)/.test(text) ||
        /(अब किस तरफ|किस तरफ मुड़ना|आगे क्या|अगला कदम|किस ओर जाना)/.test(text)
      ) {
        return { intent: 'next_instruction', lang, raw: rawText };
      }

      if (
        /\b(where am i|current location|my location)\b/i.test(lower) ||
        /(నేను ఇప్పుడు ఎక్కడ|నేను ఎక్కడ ఉన్నాను|నా స్థానం)/.test(text) ||
        /(मैं अभी कहाँ|मैं कहाँ हूँ|मेरा स्थान)/.test(text)
      ) {
        return { intent: 'where_am_i', lang, raw: rawText };
      }

      if (
        /\b(somewhere else|change my destination|change destination|new destination)\b/i.test(lower) ||
        /(గమ్యస్థానం మార్చు|వేరే చోటుకు)/.test(text) ||
        /(गंतव्य बदलो|कहीं और ले चलो)/.test(text)
      ) {
        return { intent: 'change_destination', lang, raw: rawText };
      }

      if (/\b(accessible mode|blind mode|low vision|start accessible|voice mode)\b/i.test(lower)) {
        return { intent: 'enable_accessible', lang, raw: rawText };
      }

      if (
        (/\b(which|nearest|closest)\b/i.test(lower) && /\bplatform\b/i.test(lower) && !/[1-5]/.test(lower)) ||
        /(దగ్గరలో ఏ ప్లాట్|దగ్గరి ప్లాట్)/.test(text) ||
        /(सबसे नज़दीकी प्लेटफॉर्म|पास वाला प्लेटफॉर्म)/.test(text)
      ) {
        return { intent: 'nearest_platform', lang, raw: rawText };
      }

      if (
        /\b(how far|how much distance|distance left|distance remaining|remaining distance|distance to|how long|how many metres|how many meters)\b/i.test(lower) ||
        /(ఎంత దూరం|ఎంత సమయం|ఎన్ని మీటర్లు|దూరం ఎంత|దూరం మిగిలి)/.test(text) ||
        /(कितनी दूर|कितनी दूरी|दूरी बाकी|कितना दूर|कितना समय|कितने मीटर)/.test(text)
      ) {
        const node = global.RailQStation.resolveLocationFromText(text);
        return { intent: 'distance_query', targetId: node ? node.id : null, lang, raw: rawText };
      }

      const fromTo = global.RailQStation.parseOriginAndDestination(text);
      if (fromTo.startNode && fromTo.destNode) {
        return {
          intent: 'navigate',
          startId: fromTo.startNode.id,
          targetId: fromTo.destNode.id,
          lang,
          raw: rawText
        };
      }

      // Origin self-report: "I am at Waiting Hall", "My location is Ticket Counter", "నేను వెయిటింగ్ హాల్ దగ్గర ఉన్నాను", "मैं वेटिंग हॉल में हूँ"
      const matchedNode = global.RailQStation.resolveLocationFromText(text);
      if (
        matchedNode &&
        (/\b(i am at|i'm at|i am near|i'm near|my location is|currently at|starting at|start from)\b/i.test(lower) ||
          /(నేను .*?(?:దగ్గర|వద్ద)\s*ఉన్నాను|ప్రస్తుతం .*?ఉన్నాను)/.test(text) ||
          /(मैं .*?(?:में|पर|के पास)\s*हूँ|मेरा स्थान)/.test(text))
      ) {
        return { intent: 'set_origin', nodeId: matchedNode.id, lang, raw: rawText };
      }

      if (matchedNode) {
        return { intent: 'navigate', targetId: matchedNode.id, lang, raw: rawText };
      }

      return { intent: 'unknown', lang, raw: rawText };
    }

    processTextCommand(rawText, forcedLang = null) {
      const cleaned = (rawText || '').trim();
      if (!cleaned) return;

      if (this.state === 'speaking' || this._activeUtterance) {
        this.stopSpeaking();
      }

      const wake = this.extractWakePhrase(cleaned);
      const commandText = wake.matched && wake.remainder ? wake.remainder : cleaned;
      const effectiveForced = forcedLang || (wake.matched ? wake.lang : null);

      this.awake = true;
      this.state = 'processing';
      this.lastTranscript = cleaned;
      this.emit();

      const parsed = this.parseCommand(commandText, effectiveForced);
      if (typeof this.onCommandHandler === 'function') {
        this.onCommandHandler(parsed);
      } else {
        this.state = 'idle';
        this.emit();
      }
    }
  }

  global.RailQVoice = new RailQVoiceAssistant();
})(window);
