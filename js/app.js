/* ==========================================================================
   RailQ Main Application Controller
   Multilingual Voice (Telugu, Hindi, English), Dynamic Turn-by-Turn Navigation,
   Off-Route Recalculation, Search/Favourites/Recent, QAOA & Accessible Mode
   ========================================================================== */
(function (global) {
  'use strict';

  const {
    NODES,
    NODE_MAP,
    getLocalizedNodeName,
    findCandidateRoutes,
    findNearestNode,
    buildTurnByTurnSteps,
    resolveLocationFromText
  } = global.RailQStation;

  const STORAGE_KEYS = {
    recent: 'railq_recent_destinations_v1',
    favs: 'railq_favourite_locations_v1'
  };

  function loadStoredIds(key, fallback = []) {
    try {
      const raw = global.localStorage && global.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id) => !!NODE_MAP[id]) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveStoredIds(key, arr) {
    try {
      if (global.localStorage) global.localStorage.setItem(key, JSON.stringify(arr));
    } catch (_) {}
  }

  const state = {
    currentPage: 'home',
    accessibleMode: false,
    highContrast: false,
    largeText: false,
    slowSpeech: false,
    navigationPaused: false,
    selectedMapNodeId: null,
    startId: 'main_entrance',
    destId: '',
    pendingDestinationId: null,
    preference: 'shortest',
    accessibleOnly: false,
    candidateRoutes: [],
    selectedRoute: null,
    steps: [],
    activeStepIndex: 0,
    lastSpokenStepSignature: null,
    qaoaResult: null,
    recentDestinations: loadStoredIds(STORAGE_KEYS.recent, ['platform_1', 'ticket_counter']),
    favouriteLocations: loadStoredIds(STORAGE_KEYS.favs, ['platform_1', 'restrooms', 'lift']),
    activityLog: [
      { text: 'Station graph initialized (13 locations, 5 platforms).', time: 'Ready' },
      { text: 'Multilingual Voice Companion (తెలుగు, हिन्दी, English) ready.', time: 'Ready' }
    ]
  };

  function $(id) {
    return document.getElementById(id);
  }

  function announceSR(msg) {
    const el = $('sr-announcer');
    if (el) el.textContent = msg;
  }

  function logActivity(text) {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    state.activityLog.unshift({ text, time });
    if (state.activityLog.length > 8) state.activityLog.pop();
    renderDashboardActivity();
  }

  function addRecentDestination(nodeId) {
    if (!NODE_MAP[nodeId]) return;
    state.recentDestinations = [nodeId, ...state.recentDestinations.filter((id) => id !== nodeId)].slice(0, 5);
    saveStoredIds(STORAGE_KEYS.recent, state.recentDestinations);
  }

  function toggleFavourite(nodeId) {
    if (!NODE_MAP[nodeId]) return;
    if (state.favouriteLocations.includes(nodeId)) {
      state.favouriteLocations = state.favouriteLocations.filter((id) => id !== nodeId);
    } else {
      state.favouriteLocations = [nodeId, ...state.favouriteLocations].slice(0, 6);
    }
    saveStoredIds(STORAGE_KEYS.favs, state.favouriteLocations);
    renderSavedLocations();
  }

  /* ========================================================================
     Multilingual Response Builder (Telugu, Hindi, English)
     ======================================================================== */
  function msgText(lang, key, p = {}) {
    if (lang === 'te-IN') {
      const m = {
        wake: 'హలో! నేను RailQ. మీరు ప్రస్తుతం ఎక్కడ ఉన్నారు, ఎక్కడికి వెళ్లాలనుకుంటున్నారు?',
        greeting: 'హలో! నేను RailQ. మీరు ప్రస్తుతం ఎక్కడ ఉన్నారు, ఎక్కడికి వెళ్లాలనుకుంటున్నారు?',
        already_there: `మీరు ఇప్పటికే ${p.name} వద్ద ఉన్నారు.`,
        no_connected_route: 'క్షమించండి, ఈ స్థానాల మధ్య కనెక్ట్ అయిన మార్గం కనుగొనలేకపోయాను.',
        where_am_i: `మీరు ప్రస్తుతం ${p.name} (${p.zone}) వద్ద ఉన్నారు. పొజిషనింగ్ మోడ్: ${p.source}.`,
        stopped: 'నావిగేషన్ ఆపివేయబడింది. నేను మీకు ఇంకా ఎలా సహాయం చేయగలను?',
        standby: 'స్టాండ్‌బైలో ఉన్నాను. సహాయం కావాలంటే హలో రైల్ క్యూ అని చెప్పండి.',
        paused: 'నావిగేషన్ తాత్కాలికంగా నిలిపివేయబడింది. కొనసాగించడానికి రెజ్యూమ్ చెప్పండి.',
        resumed: `నావిగేషన్ మళ్ళీ ప్రారంభమైంది. ${p.step || ''}`,
        no_route: 'ప్రస్తుతం యాక్టివ్ నావిగేషన్ లేదు. దయచేసి మీ ప్రస్తుత స్థానం మరియు గమ్యస్థానం చెప్పండి.',
        distance_reply: `మీ గమ్యస్థానం ${p.name} సుమారు ${p.distance} మీటర్ల దూరంలో ఉంది.`,
        nearest_platform: `మీకు అత్యంత దగ్గరలో ఉన్నది ${p.name}, ఇది ${p.distance} మీటర్ల దూరంలో ఉంది.`,
        change_dest: 'దయచేసి మీ కొత్త గమ్యస్థానాన్ని చెప్పండి, ఉదాహరణకు టికెట్ కౌంటర్ లేదా ఫుడ్ కోర్ట్.',
        recalculating: `మీరు మార్గం నుండి వేరే వైపుకు వచ్చారు. ${p.start} నుండి ${p.dest} కు కొత్త మార్గాన్ని లెక్కిస్తున్నాను. ${p.next}`,
        emergency: `అత్యవసర సహాయం. మీరు ప్రస్తుతం ${p.name} (${p.zone}) వద్ద ఉన్నారు. రైల్వే హెల్ప్‌లైన్ 139, ఆర్‌పిఎఫ్ సహాయం 182. ఇది సహాయ సమాచారాన్ని మాత్రమే చూపిస్తుంది, ఆటోమేటిక్ కాల్ చేయదు.`,
        ask_origin: `మీరు ప్రస్తుతం ఎక్కడ ఉన్నారు? ${p.dest} వైపు దారి చూపించడానికి దయచేసి మీ దగ్గరలోని స్థానం చెప్పండి, ఉదాహరణకు మెయిన్ ఎంట్రన్స్ లేదా వెయిటింగ్ హాల్.`,
        origin_confirmed: `సరే, మీ ప్రస్తుత స్థానం ${p.name} గా సెట్ చేయబడింది. మీరు ఎక్కడికి వెళ్లాలనుకుంటున్నారు?`,
        unconfirmed_location: 'మీ ప్రస్తుత స్థానం ఇంకా నిర్ధారించబడలేదు. దయచేసి మీ దగ్గరలోని స్థానం చెప్పండి, ఉదాహరణకు మెయిన్ ఎంట్రన్స్ లేదా వెయిటింగ్ హాల్.',
        unknown: 'క్షమించండి, స్థానం అర్థం కాలేదు. దయచేసి మళ్ళీ స్పష్టంగా చెప్పండి.',
        route_summary: `సరే! మీరు ${p.start} వద్ద ఉన్నారు, మీ గమ్యస్థానం ${p.dest}. మీ మార్గం సిద్ధంగా ఉంది. ${p.next} మొత్తం దూరం ${p.distance} మీటర్లు, అంచనా నడక సమయం ${p.minutes} నిమిషం.`
      };
      return m[key] || '';
    }

    if (lang === 'hi-IN') {
      const m = {
        wake: 'नमस्ते! मैं RailQ हूँ। आप अभी कहाँ हैं और कहाँ जाना चाहते हैं?',
        greeting: 'नमस्ते! मैं RailQ हूँ। आप अभी कहाँ हैं और कहाँ जाना चाहते हैं?',
        already_there: `आप पहले से ही ${p.name} के पास हैं।`,
        no_connected_route: 'क्षमा करें, मुझे इन स्थानों के बीच कोई जुड़ा हुआ मार्ग नहीं मिला।',
        where_am_i: `आप अभी ${p.name} (${p.zone}) के पास हैं। पोज़िशनिंग मोड: ${p.source}.`,
        stopped: 'नेविगेशन बंद कर दिया गया है। मैं आपकी और क्या सहायता कर सकता हूँ?',
        standby: 'स्टैंडबाय पर हूँ। मदद के लिए हेलो रेलक्यू बोलें।',
        paused: 'नेविगेशन रोक दिया गया है। जारी रखने के लिए रेज़्यूम बोलें।',
        resumed: `नेविगेशन फिर शुरू हो रहा है। ${p.step || ''}`,
        no_route: 'अभी कोई सक्रिय मार्ग नहीं है। कृपया अपना वर्तमान स्थान और गंतव्य बताएं।',
        distance_reply: `आपका गंतव्य ${p.name} लगभग ${p.distance} मीटर दूर है।`,
        nearest_platform: `सबसे नज़दीकी प्लेटफॉर्म ${p.name} है, जो ${p.distance} मीटर दूर है।`,
        change_dest: 'कृपया अपना नया गंतव्य बताएं, जैसे टिकट काउंटर या फूड कोर्ट।',
        recalculating: `आप रास्ते से अलग स्थान पर हैं। ${p.start} से ${p.dest} के लिए नया मार्ग तैयार कर रहा हूँ। ${p.next}`,
        emergency: `आपातकालीन सहायता। आप अभी ${p.name} (${p.zone}) के पास हैं। रेलवे हेल्पलाइन 139, आरपीएफ सुरक्षा 182। यह केवल संपर्क जानकारी दिखाता है, स्वतः कॉल नहीं करता।`,
        ask_origin: `आप अभी कहाँ हैं? ${p.dest} का रास्ता बताने के लिए कृपया अपना वर्तमान स्थान बताएं, जैसे मुख्य द्वार या प्रतीक्षालय।`,
        origin_confirmed: `ठीक है, आपका वर्तमान स्थान ${p.name} सेट किया गया है। आप कहाँ जाना चाहते हैं?`,
        unconfirmed_location: 'आपका वर्तमान स्थान अभी कन्फर्म नहीं है। कृपया अपने पास का स्थान बताएं, जैसे मुख्य द्वार या प्रतीक्षालय।',
        unknown: 'क्षमा करें, स्थान समझ नहीं आया। कृपया दोबारा स्पष्ट बोलें।',
        route_summary: `ठीक है! आप ${p.start} पर हैं, और आपका गंतव्य ${p.dest} है। आपका मार्ग तैयार है। ${p.next} कुल दूरी ${p.distance} मीटर है, अनुमानित समय ${p.minutes} मिनट है।`
      };
      return m[key] || '';
    }

    const m = {
      wake: 'Hello! I am RailQ. Where are you currently, and where would you like to go?',
      greeting: 'Hello! I am RailQ. Where are you currently, and where would you like to go?',
      already_there: `You are already at ${p.name}.`,
      no_connected_route: 'Sorry, I cannot find a connected route between these locations.',
      where_am_i: `You are currently near the ${p.name} in ${p.zone}. Positioning mode is ${p.source}.`,
      stopped: 'Navigation stopped. How else can I help?',
      standby: 'Standing by. Say Hello RailQ whenever you need help.',
      paused: 'Navigation paused. Say resume navigation whenever you are ready.',
      resumed: `Resuming navigation. ${p.step || ''}`,
      no_route: 'There is no active route yet. Tell me where you are and where you want to go.',
      distance_reply: `Your destination ${p.name} is approximately ${p.distance} metres away.`,
      nearest_platform: `The nearest platform is ${p.name}, located ${p.distance} metres from your current position.`,
      change_dest: 'Sure, where would you like to go next? Name any platform or station facility.',
      recalculating: `Off-route detected. Recalculating route from ${p.start} to ${p.dest}. ${p.next}`,
      emergency: `Emergency assistance. You are currently near ${p.name} (${p.zone}). Railway helpline is 139 and RPF assistance is 182. Note: this prototype displays contacts and does not place phone calls automatically.`,
      ask_origin: `Where are you currently located? Please tell me your nearest location, such as Main Entrance, Waiting Hall, or Ticket Counter, so I can guide you to ${p.dest}.`,
      origin_confirmed: `Got it. Your location is set to ${p.name}. Where would you like to go?`,
      unconfirmed_location: 'Your current location is not confirmed yet because no live indoor sensor is connected. Please tell me your nearest location, such as Main Entrance or Waiting Hall.',
      unknown: 'Sorry, I did not catch that location. Please repeat or clarify your starting point and destination.',
      route_summary: `Okay! You are at ${p.start}, and your destination is ${p.dest}. Your route is ready. ${p.next} Total distance is ${p.distance} metres, estimated walking time is ${p.minutes} minute${p.minutes > 1 ? 's' : ''}.`
    };
    return m[key] || '';
  }

  /* ========================================================================
     Navigation & Sidebar Router
     ======================================================================== */
  function navigateTo(pageId) {
    state.currentPage = pageId;
    document.querySelectorAll('.page-view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `page-${pageId}`);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-page') === pageId);
    });
    document.body.classList.remove('mobile-sidebar-open');
    renderAllViews();
  }

  /* ========================================================================
     Route Computation + QAOA Integration + Dynamic Guidance
     ======================================================================== */
  async function computeAndSelectRoute({
    startId,
    destId,
    preference = state.preference,
    accessibleOnly = state.accessibleOnly,
    useQAOA = false,
    speakFirstStep = false,
    lang = global.RailQVoice.getEffectiveLanguage()
  }) {
    if (!startId || !destId || startId === destId) {
      const msg = msgText(lang, 'already_there', { name: getLocalizedNodeName(NODE_MAP[destId], lang) });
      if (speakFirstStep) global.RailQVoice.speak(msg, lang);
      return null;
    }

    state.startId = startId;
    state.destId = destId;
    state.preference = preference;
    state.accessibleOnly = accessibleOnly;
    addRecentDestination(destId);

    const candidates = findCandidateRoutes(startId, destId, preference, accessibleOnly);
    state.candidateRoutes = candidates;

    if (candidates.length === 0) {
      state.selectedRoute = null;
      state.steps = [];
      renderAllViews();
      if (speakFirstStep) {
        global.RailQVoice.speak(
          msgText(lang, 'no_connected_route'),
          lang,
          lang !== 'en-IN' ? msgText('en-IN', 'no_connected_route') : null
        );
      }
      return null;
    }

    const qaoaRes = await global.RailQQuantum.optimizeRoutes(candidates, preference, global.RailQAPI.connected);
    state.qaoaResult = qaoaRes;

    const isDemo = global.RailQPositioning.source === 'simulated';
    state.selectedRoute = useQAOA && qaoaRes && qaoaRes.selected ? qaoaRes.selected.route : candidates[0];
    state.steps = buildTurnByTurnSteps(state.selectedRoute.nodeIds, lang, isDemo);
    state.activeStepIndex = state.steps.length > 1 ? 1 : 0;
    state.lastSpokenStepSignature = null;
    state.navigationPaused = false;

    syncRouteSelectControls();
    logActivity(
      `${useQAOA ? 'QAOA' : 'Route'} guided: ${NODE_MAP[startId].name} → ${NODE_MAP[destId].name} (${state.selectedRoute.distance}m).`
    );

    renderAllViews();

    if (speakFirstStep && state.steps.length > 0) {
      const next = state.steps[1] ? state.steps[1].instruction : '';
      const totalMsg = msgText(lang, 'route_summary', {
        start: getLocalizedNodeName(NODE_MAP[startId], lang),
        dest: getLocalizedNodeName(NODE_MAP[destId], lang),
        next,
        distance: state.selectedRoute.distance,
        minutes: state.selectedRoute.estimatedMinutes
      });
      const enSteps = lang !== 'en-IN' ? buildTurnByTurnSteps(state.selectedRoute.nodeIds, 'en-IN', isDemo) : null;
      const fallbackEn =
        lang !== 'en-IN'
          ? `Okay! You are at ${NODE_MAP[startId].name}, and your destination is ${NODE_MAP[destId].name}. ${enSteps && enSteps[1] ? enSteps[1].instruction : ''} Total distance is ${state.selectedRoute.distance} metres.`
          : null;
      state.lastSpokenStepSignature = `${state.selectedRoute.id}:${state.activeStepIndex}`;
      global.RailQVoice.speak(totalMsg, lang, fallbackEn);
      announceSR(totalMsg);
    }

    return state.selectedRoute;
  }

  function getRemainingMetrics() {
    if (!state.selectedRoute || !state.selectedRoute.nodeIds.length) {
      return { distance: 0, seconds: 0, progressPct: 0 };
    }
    const posSnap = global.RailQPositioning.getSnapshot();
    const path = state.selectedRoute.nodeIds;
    let idx = path.indexOf(posSnap.nodeId);
    if (idx < 0) idx = Math.min(state.activeStepIndex, path.length - 1);

    let remDist = 0;
    for (let i = idx; i < path.length - 1; i++) {
      const edge = global.RailQStation.getEdge(path[i], path[i + 1]);
      remDist += edge ? edge.distance : 0;
    }
    const ratio = state.selectedRoute.distance > 0 ? remDist / state.selectedRoute.distance : 0;
    const remSeconds = Math.round(state.selectedRoute.estimatedSeconds * ratio);
    const progressPct = path.length > 1 ? Math.round((idx / (path.length - 1)) * 100) : 100;
    return { distance: remDist, seconds: remSeconds, progressPct };
  }

  /**
   * Handles live positioning updates during active navigation:
   * - Advances active step on planned path
   * - Automatically recalculates if user moves off-route
   */
  async function handlePositionChange(posSnap) {
    if (!state.selectedRoute || state.navigationPaused) {
      renderAllViews();
      return;
    }

    const lang = global.RailQVoice.getEffectiveLanguage();
    const path = state.selectedRoute.nodeIds;
    const newNodeId = posSnap.nodeId;
    const idxOnPath = path.indexOf(newNodeId);

    if (idxOnPath >= 0) {
      const targetStepIdx = Math.min(idxOnPath + 1, state.steps.length - 1);
      state.activeStepIndex = targetStepIdx;
      const step = state.steps[targetStepIdx];
      const sig = `${state.selectedRoute.id}:${targetStepIdx}:${newNodeId}`;
      renderAllViews();

      if (step && sig !== state.lastSpokenStepSignature && idxOnPath > 0) {
        state.lastSpokenStepSignature = sig;
        global.RailQVoice.speak(step.instruction, lang);
        announceSR(step.instruction);
      }
      return;
    }

    // Off-route recalculation when user position changes to a node outside the planned path
    if (newNodeId !== state.destId) {
      await computeAndSelectRoute({
        startId: newNodeId,
        destId: state.destId,
        preference: state.preference,
        accessibleOnly: state.accessibleOnly,
        useQAOA: true,
        speakFirstStep: false,
        lang
      });
      const nextStep = state.steps[1] ? state.steps[1].instruction : '';
      const recalcMsg = msgText(lang, 'recalculating', {
        start: getLocalizedNodeName(NODE_MAP[newNodeId], lang),
        dest: getLocalizedNodeName(NODE_MAP[state.destId], lang),
        next: nextStep
      });
      global.RailQVoice.speak(recalcMsg, lang);
      announceSR(recalcMsg);
    }
  }

  /* ========================================================================
     Voice Assistant Command Handler (Telugu, Hindi, English)
     ======================================================================== */
  async function handleVoiceCommand(parsed) {
    const pos = global.RailQPositioning.getSnapshot();
    const currentNode = pos.node;
    const lang = parsed.lang || global.RailQVoice.getEffectiveLanguage();

    // Ensure steps match current language if conversation language changed mid-route
    if (state.selectedRoute && state.steps.length) {
      state.steps = buildTurnByTurnSteps(state.selectedRoute.nodeIds, lang);
      renderAllViews();
    }

    if (parsed.intent === 'switch_language' && parsed.targetLang) {
      global.RailQVoice.setLanguageMode(parsed.targetLang);
      if (state.selectedRoute) {
        const isDemo = global.RailQPositioning.source === 'simulated';
        state.steps = buildTurnByTurnSteps(state.selectedRoute.nodeIds, parsed.targetLang, isDemo);
        renderAllViews();
      }
      const confirmMap = {
        'te-IN': 'తెలుగు వాయిస్ గుర్తింపు ప్రారంభమైంది. దయచేసి మీ గమ్యస్థానం చెప్పండి.',
        'hi-IN': 'हिन्दी वॉइस मोड सक्रिय है। कृपया अपना गंतव्य बताएं।',
        'en-IN': 'English voice mode active. Where would you like to go?'
      };
      global.RailQVoice.speak(confirmMap[parsed.targetLang] || confirmMap['en-IN'], parsed.targetLang);
      return;
    }

    if (parsed.intent === 'wake_activate' || parsed.intent === 'greeting') {
      global.RailQVoice.awake = true;
      const fallbackEn = lang !== 'en-IN' ? 'Hello! I am RailQ. Where would you like to go?' : null;
      global.RailQVoice.speak(msgText(lang, 'wake'), lang, fallbackEn);
      return;
    }

    if (parsed.intent === 'standby') {
      global.RailQVoice.awake = false;
      global.RailQVoice.speak(msgText(lang, 'standby'), lang, lang !== 'en-IN' ? 'Standing by. Say Hello RailQ whenever you need help.' : null);
      return;
    }

    if (parsed.intent === 'emergency') {
      $('emg-current-node').textContent = `${currentNode.name} (${currentNode.zone})`;
      $('emergency-modal').classList.add('open');
      global.RailQVoice.speak(
        msgText(lang, 'emergency', {
          name: getLocalizedNodeName(currentNode, lang),
          zone: currentNode.zone
        }),
        lang
      );
      logActivity(`Emergency assistance opened at ${currentNode.name}.`);
      return;
    }

    if (parsed.intent === 'where_am_i') {
      if (!pos.locationConfirmed) {
        const msg = msgText(lang, 'unconfirmed_location');
        global.RailQVoice.speak(msg, lang, lang !== 'en-IN' ? msgText('en-IN', 'unconfirmed_location') : null);
        return;
      }
      const msg = msgText(lang, 'where_am_i', {
        name: getLocalizedNodeName(currentNode, lang),
        zone: currentNode.zone,
        source: pos.sourceMeta.shortLabel
      });
      const fallbackEn = lang !== 'en-IN' ? `You are currently near ${currentNode.name} in ${currentNode.zone}.` : null;
      global.RailQVoice.speak(msg, lang, fallbackEn);
      logActivity(`Voice query (${lang}): Where am I? (${currentNode.name})`);
      return;
    }

    if (parsed.intent === 'stop_navigation') {
      state.selectedRoute = null;
      state.destId = '';
      state.steps = [];
      state.activeStepIndex = 0;
      state.pendingDestinationId = null;
      state.navigationPaused = false;
      syncRouteSelectControls();
      renderAllViews();
      global.RailQVoice.speak(msgText(lang, 'stopped'), lang, lang !== 'en-IN' ? 'Navigation stopped. How else can I help?' : null);
      logActivity('Voice command: Navigation stopped.');
      return;
    }

    if (parsed.intent === 'pause_navigation') {
      state.navigationPaused = true;
      renderAllViews();
      global.RailQVoice.speak(msgText(lang, 'paused'), lang, lang !== 'en-IN' ? 'Navigation paused.' : null);
      return;
    }

    if (parsed.intent === 'resume_navigation') {
      state.navigationPaused = false;
      renderAllViews();
      const step = state.steps[state.activeStepIndex];
      const msg = msgText(lang, 'resumed', { step: step ? step.instruction : '' });
      global.RailQVoice.speak(msg, lang, lang !== 'en-IN' ? 'Resuming navigation.' : null);
      return;
    }

    if (parsed.intent === 'repeat_directions') {
      if (!state.steps.length) {
        const last = global.RailQVoice.lastResponse;
        global.RailQVoice.speak(last || msgText(lang, 'no_route'), lang, lang !== 'en-IN' ? 'There is no active route yet.' : null);
        return;
      }
      const step = state.steps[state.activeStepIndex] || state.steps[0];
      const enStep = state.selectedRoute
        ? buildTurnByTurnSteps(state.selectedRoute.nodeIds, 'en-IN', pos.source === 'simulated')[state.activeStepIndex]?.instruction
        : null;
      global.RailQVoice.speak(step.instruction, lang, lang !== 'en-IN' ? enStep : null);
      return;
    }

    if (parsed.intent === 'next_instruction') {
      if (!state.steps.length) {
        global.RailQVoice.speak(msgText(lang, 'no_route'), lang, lang !== 'en-IN' ? 'There is no active route yet.' : null);
        return;
      }
      const step = state.steps[state.activeStepIndex] || state.steps[0];
      const enStep = state.selectedRoute
        ? buildTurnByTurnSteps(state.selectedRoute.nodeIds, 'en-IN', pos.source === 'simulated')[state.activeStepIndex]?.instruction
        : null;
      global.RailQVoice.speak(step.instruction, lang, lang !== 'en-IN' ? enStep : null);
      return;
    }

    if (parsed.intent === 'change_destination') {
      state.pendingDestinationId = null;
      global.RailQVoice.speak(msgText(lang, 'change_dest'), lang, lang !== 'en-IN' ? 'Where would you like to go next?' : null);
      if ($('nav-dest-search')) {
        navigateTo('navigation');
        $('nav-dest-search').focus();
      }
      return;
    }

    if (parsed.intent === 'enable_accessible') {
      enableAccessibleMode(true);
      navigateTo('accessible-nav');
      global.RailQVoice.speak('Accessible Navigation mode enabled with high contrast and voice guidance.', 'en-IN');
      return;
    }

    if (parsed.intent === 'nearest_platform') {
      if (!pos.locationConfirmed) {
        state.pendingDestinationId = 'nearest_platform';
        const msg = msgText(lang, 'ask_origin', { dest: lang === 'te-IN' ? 'దగ్గరలోని ప్లాట్‌ఫామ్' : lang === 'hi-IN' ? 'नज़दीकी प्लेटफॉर्म' : 'the nearest platform' });
        global.RailQVoice.speak(msg, lang, lang !== 'en-IN' ? msgText('en-IN', 'ask_origin', { dest: 'the nearest platform' }) : null);
        return;
      }
      const nearest = findNearestNode(currentNode.id, (n) => n.type === 'platform', state.accessibleMode);
      if (nearest) {
        global.RailQVoice.speak(
          msgText(lang, 'nearest_platform', {
            name: getLocalizedNodeName(nearest.node, lang),
            distance: nearest.distance
          }),
          lang,
          lang !== 'en-IN' ? `The nearest platform is ${nearest.node.name}, ${nearest.distance} metres away.` : null
        );
      }
      return;
    }

    if (parsed.intent === 'distance_query') {
      const targetId = parsed.targetId || (state.selectedRoute ? state.destId : null);
      if (!targetId || !NODE_MAP[targetId]) {
        global.RailQVoice.speak(msgText(lang, 'no_route'), lang, lang !== 'en-IN' ? 'There is no active route yet.' : null);
        return;
      }
      const target = NODE_MAP[targetId];
      if (!state.selectedRoute && !pos.locationConfirmed) {
        state.pendingDestinationId = targetId;
        const msg = msgText(lang, 'ask_origin', { dest: getLocalizedNodeName(target, lang) });
        global.RailQVoice.speak(msg, lang, lang !== 'en-IN' ? msgText('en-IN', 'ask_origin', { dest: target.name }) : null);
        return;
      }
      if (state.selectedRoute && targetId === state.destId) {
        const rem = getRemainingMetrics();
        const msg = msgText(lang, 'distance_reply', {
          name: getLocalizedNodeName(target, lang),
          distance: rem.distance,
          seconds: rem.seconds
        });
        const fallbackEn = lang !== 'en-IN' ? `Your destination ${target.name} is approximately ${rem.distance} metres away.` : null;
        global.RailQVoice.speak(msg, lang, fallbackEn);
        return;
      }
      if (target.id === currentNode.id) {
        global.RailQVoice.speak(msgText(lang, 'already_there', { name: getLocalizedNodeName(target, lang) }), lang);
        return;
      }
      const routes = findCandidateRoutes(currentNode.id, target.id, 'shortest', state.accessibleMode);
      if (routes.length) {
        const best = routes[0];
        const msg = msgText(lang, 'distance_reply', {
          name: getLocalizedNodeName(target, lang),
          distance: best.distance,
          seconds: best.estimatedSeconds
        });
        const fallbackEn = lang !== 'en-IN' ? `${target.name} is approximately ${best.distance} metres away.` : null;
        global.RailQVoice.speak(msg, lang, fallbackEn);
      }
      return;
    }

    // Handle user answering "Where are you right now?" or explicitly declaring their current location
    if (
      parsed.intent === 'set_origin' ||
      (state.pendingDestinationId && parsed.intent === 'navigate' && !parsed.startId && parsed.targetId)
    ) {
      const originId = parsed.nodeId || parsed.targetId;
      const originNode = NODE_MAP[originId];
      if (originNode) {
        if (state.pendingDestinationId) {
          global.RailQPositioning.confirmVoiceOrigin(originNode.id, true);
          const pending = state.pendingDestinationId;
          state.pendingDestinationId = null;
          if (pending === 'nearest_platform') {
            const nearest = findNearestNode(originId, (n) => n.type === 'platform', state.accessibleMode);
            if (nearest) {
              await computeAndSelectRoute({
                startId: originId,
                destId: nearest.node.id,
                preference: state.accessibleMode ? 'less_crowded' : state.preference,
                accessibleOnly: state.accessibleMode,
                useQAOA: true,
                speakFirstStep: true,
                lang
              });
            }
            return;
          }
          if (pending === originId) {
            global.RailQVoice.speak(msgText(lang, 'already_there', { name: getLocalizedNodeName(originNode, lang) }), lang);
            return;
          }
          await computeAndSelectRoute({
            startId: originId,
            destId: pending,
            preference: state.accessibleMode ? 'less_crowded' : state.preference,
            accessibleOnly: state.accessibleMode,
            useQAOA: true,
            speakFirstStep: true,
            lang
          });
          if (state.currentPage === 'home' || state.currentPage === 'dashboard') {
            navigateTo(state.accessibleMode ? 'accessible-nav' : 'navigation');
          }
          return;
        }
        const msg = msgText(lang, 'origin_confirmed', { name: getLocalizedNodeName(originNode, lang) });
        global.RailQPositioning.confirmVoiceOrigin(originNode.id, true);
        renderAllViews();
        global.RailQVoice.speak(msg, lang, lang !== 'en-IN' ? `Your location is set to ${originNode.name}. Where would you like to go?` : null);
        return;
      }
    }

    if (parsed.intent === 'navigate' && parsed.targetId) {
      let originNode = currentNode;
      if (parsed.startId && NODE_MAP[parsed.startId]) {
        originNode = NODE_MAP[parsed.startId];
        global.RailQPositioning.confirmVoiceOrigin(originNode.id, true);
      } else if (!pos.locationConfirmed) {
        // Never assume passenger's starting location if they haven't specified or confirmed it!
        const destNode = NODE_MAP[parsed.targetId];
        state.pendingDestinationId = destNode.id;
        const msg = msgText(lang, 'ask_origin', { dest: getLocalizedNodeName(destNode, lang) });
        global.RailQVoice.speak(msg, lang, lang !== 'en-IN' ? msgText('en-IN', 'ask_origin', { dest: destNode.name }) : null);
        return;
      }

      const destNode = NODE_MAP[parsed.targetId];
      if (destNode.id === originNode.id) {
        global.RailQVoice.speak(msgText(lang, 'already_there', { name: getLocalizedNodeName(destNode, lang) }), lang);
        return;
      }
      await computeAndSelectRoute({
        startId: originNode.id,
        destId: destNode.id,
        preference: state.accessibleMode ? 'less_crowded' : state.preference,
        accessibleOnly: state.accessibleMode,
        useQAOA: true,
        speakFirstStep: true,
        lang
      });
      if (state.currentPage === 'home' || state.currentPage === 'dashboard') {
        navigateTo(state.accessibleMode ? 'accessible-nav' : 'navigation');
      }
      return;
    }

    global.RailQVoice.speak(msgText(lang, 'unknown'), lang, lang !== 'en-IN' ? msgText('en-IN', 'unknown') : null);
  }

  function advanceNavigationStep(speak = true) {
    if (!state.selectedRoute || !state.steps.length) return;
    const lang = global.RailQVoice.getEffectiveLanguage();
    if (state.navigationPaused) {
      if (speak) global.RailQVoice.speak(msgText(lang, 'paused'), lang);
      return;
    }

    if (state.activeStepIndex < state.steps.length - 1) {
      const currentStep = state.steps[state.activeStepIndex];
      if (currentStep && currentStep.nextNodeId) {
        global.RailQPositioning.setSimulatedLocation(
          currentStep.nextNodeId,
          `DEMO MODE: Simulated step to ${NODE_MAP[currentStep.nextNodeId].name}.`
        );
        return;
      }
    }

    const lastStep = state.steps[state.activeStepIndex];
    renderAllViews();
    if (speak && lastStep) {
      global.RailQVoice.speak(lastStep.instruction, lang);
      announceSR(lastStep.instruction);
    }
  }

  /* ========================================================================
     Accessibility Toggles
     ======================================================================== */
  function enableAccessibleMode(enable) {
    state.accessibleMode = typeof enable === 'boolean' ? enable : !state.accessibleMode;
    if (state.accessibleMode) {
      state.highContrast = true;
      state.largeText = true;
      state.accessibleOnly = true;
    }
    document.body.classList.toggle('high-contrast', state.highContrast);
    document.body.classList.toggle('large-text', state.largeText);
    renderAccessiblePage();
  }

  /* ========================================================================
     Populate Dropdowns, Search & Saved Locations
     ======================================================================== */
  function populateLocationSelects() {
    const selects = [
      $('nav-start-select'),
      $('nav-end-select'),
      $('acc-dest-select'),
      $('acc-sim-node-select'),
      $('qr-preset-select')
    ];

    selects.forEach((sel) => {
      if (!sel) return;
      const placeholder =
        sel.id === 'nav-end-select' || sel.id === 'acc-dest-select'
          ? '<option value="">-- Select Destination --</option>'
          : '';
      sel.innerHTML =
        placeholder +
        NODES.map((n) => {
          const val = sel.id === 'qr-preset-select' ? n.qrCode : n.id;
          const label = sel.id === 'qr-preset-select' ? `${n.name} (${n.qrCode})` : `${n.name} — ${n.zone}`;
          return `<option value="${val}">${label}</option>`;
        }).join('');
    });

    const datalist = $('station-search-list');
    if (datalist) {
      datalist.innerHTML = NODES.map((n) => `<option value="${n.name}">${n.zone}</option>`).join('');
    }

    syncRouteSelectControls();
    if ($('acc-sim-node-select')) $('acc-sim-node-select').value = global.RailQPositioning.currentNodeId;
  }

  function syncRouteSelectControls() {
    if ($('nav-start-select')) $('nav-start-select').value = state.startId;
    if ($('nav-end-select')) $('nav-end-select').value = state.destId;
    if ($('acc-dest-select')) $('acc-dest-select').value = state.destId;
    if ($('nav-pref-select')) $('nav-pref-select').value = state.preference;
    if ($('nav-accessible-check')) $('nav-accessible-check').checked = state.accessibleOnly;
    updateFavButtonLabel();
  }

  function updateFavButtonLabel() {
    const btn = $('nav-toggle-fav-btn');
    if (!btn) return;
    const isFav = state.favouriteLocations.includes(state.destId);
    btn.textContent = isFav ? '★ Saved' : '☆ Save Favourite';
  }

  function renderSavedLocations() {
    const favContainer = $('nav-fav-chips');
    if (favContainer) {
      favContainer.innerHTML = state.favouriteLocations.length
        ? state.favouriteLocations
            .map((id) => `<button type="button" class="voice-chip" data-quick-dest="${id}">★ ${NODE_MAP[id].shortName}</button>`)
            .join('')
        : '<span class="text-xs muted">No favourites saved yet.</span>';
    }

    const recentContainer = $('nav-recent-chips');
    if (recentContainer) {
      recentContainer.innerHTML = state.recentDestinations.length
        ? state.recentDestinations
            .map((id) => `<button type="button" class="voice-chip" data-quick-dest="${id}">${NODE_MAP[id].shortName}</button>`)
            .join('')
        : '<span class="text-xs muted">No recent destinations.</span>';
    }

    document.querySelectorAll('[data-quick-dest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const destId = btn.getAttribute('data-quick-dest');
        if ($('nav-end-select')) $('nav-end-select').value = destId;
        computeAndSelectRoute({
          startId: $('nav-start-select') ? $('nav-start-select').value : global.RailQPositioning.currentNodeId,
          destId,
          preference: state.preference,
          accessibleOnly: state.accessibleOnly,
          useQAOA: true
        });
      });
    });

    updateFavButtonLabel();
  }

  function renderDashboardActivity() {
    const list = $('dashboard-activity-list');
    if (!list) return;
    list.innerHTML = state.activityLog
      .map(
        (item) => `
      <li class="step-item">
        <span class="step-num">•</span>
        <div style="flex:1;">
          <div class="text-sm" style="font-weight:600;">${item.text}</div>
          <div class="text-xs muted">${item.time}</div>
        </div>
      </li>
    `
      )
      .join('');
    const badge = $('dash-backend-badge');
    if (badge) {
      badge.textContent = `Mode: ${global.RailQAPI.mode}`;
      badge.className = `badge ${global.RailQAPI.connected ? 'badge-success' : 'badge-warning'}`;
    }
  }

  function renderStationMapPage() {
    const container = $('main-station-map-container');
    if (!container) return;
    const pos = global.RailQPositioning.getSnapshot();

    const indicator = $('map-pos-indicator');
    if (indicator) {
      indicator.innerHTML = `<span class="badge ${pos.sourceMeta.badgeClass}">${pos.sourceMeta.label}</span>`;
    }

    global.RailQMap.renderStationMap(container, {
      userNodeId: pos.nodeId,
      destNodeId: state.selectedRoute ? state.destId : null,
      routeNodeIds: state.selectedRoute ? state.selectedRoute.nodeIds : [],
      activeStepIndex: state.activeStepIndex,
      selectedNodeId: state.selectedMapNodeId,
      onNodeClick: (nodeId) => {
        state.selectedMapNodeId = nodeId;
        renderStationMapPage();
      }
    });

    const node = state.selectedMapNodeId ? NODE_MAP[state.selectedMapNodeId] : null;
    if (node) {
      $('map-inspector-title').textContent = node.name;
      $('map-inspector-type').textContent = node.type.toUpperCase();
      $('map-inspector-zone').textContent = `Zone: ${node.zone}`;
      $('map-inspector-meta').innerHTML = `
        <div class="text-sm"><strong>Step-Free Access:</strong> ${node.accessible ? 'Yes (Ramp / Lift)' : 'Stairs / Escalator'}</div>
        <div class="text-sm"><strong>Tactile Paving:</strong> ${node.tactilePaving ? 'Available' : 'Limited'}</div>
        <div class="text-sm"><strong>QR Tag:</strong> <span class="mono text-xs">${node.qrCode}</span></div>
      `;
      $('map-nav-here-btn').disabled = false;
      $('map-set-start-btn').disabled = false;
      $('map-qr-confirm-btn').disabled = false;
    }
  }

  function renderNavigationPage() {
    const pos = global.RailQPositioning.getSnapshot();
    const mapEl = $('nav-map-container');
    if (mapEl) {
      global.RailQMap.renderStationMap(mapEl, {
        userNodeId: pos.nodeId,
        destNodeId: state.selectedRoute ? state.destId : null,
        routeNodeIds: state.selectedRoute ? state.selectedRoute.nodeIds : [],
        activeStepIndex: state.activeStepIndex
      });
    }

    const candList = $('nav-candidates-list');
    if (candList) {
      if (!state.candidateRoutes.length) {
        candList.innerHTML = '<p class="text-sm muted">Click "Find Route" to generate candidate corridors.</p>';
      } else {
        candList.innerHTML = state.candidateRoutes
          .map((r) => {
            const isSel = state.selectedRoute && state.selectedRoute.id === r.id;
            return `
            <div class="route-option ${isSel ? 'selected' : ''}" data-route-id="${r.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
                <strong>${r.label}</strong>
                <span class="badge ${r.crowdLabel === 'Low' ? 'badge-success' : r.crowdLabel === 'Moderate' ? 'badge-warning' : 'badge-danger'}">${r.crowdLabel} Crowd (Simulated)</span>
              </div>
              <div class="route-meta">
                <span><strong>${r.distance} m</strong></span>
                <span>~${r.estimatedSeconds}s walk</span>
                <span>${r.stepFree ? 'Step-Free' : 'Escalator'}</span>
              </div>
              <div class="text-xs muted" style="margin-top:0.4rem;">
                ${r.nodeIds.map((id) => NODE_MAP[id].shortName).join(' → ')}
              </div>
            </div>
          `;
          })
          .join('');

        candList.querySelectorAll('.route-option').forEach((el) => {
          el.addEventListener('click', () => {
            const rid = el.getAttribute('data-route-id');
            const found = state.candidateRoutes.find((c) => c.id === rid);
            if (found) {
              state.selectedRoute = found;
              state.steps = buildTurnByTurnSteps(found.nodeIds, global.RailQVoice.getEffectiveLanguage());
              state.activeStepIndex = state.steps.length > 1 ? 1 : 0;
              renderAllViews();
            }
          });
        });
      }
    }

    const stepsList = $('nav-steps-list');
    if (stepsList) {
      if (!state.steps.length) {
        stepsList.innerHTML = '<li class="step-item"><span class="text-sm muted">No route selected yet.</span></li>';
      } else {
        stepsList.innerHTML = state.steps
          .map(
            (s, i) => `
          <li class="step-item ${i === state.activeStepIndex ? 'current' : i < state.activeStepIndex ? 'completed' : ''}">
            <span class="step-num">${i + 1}</span>
            <div style="flex:1;">
              <div style="font-weight:600;">${s.instruction}</div>
              ${s.distanceMetres > 0 ? `<div class="text-xs muted">${s.distanceMetres} metres</div>` : ''}
            </div>
          </li>
        `
          )
          .join('');
      }
    }

    renderSavedLocations();
  }

  function renderAccessiblePage() {
    const pos = global.RailQPositioning.getSnapshot();
    const voiceSnap = global.RailQVoice.getSnapshot();
    const obsSnap = global.RailQObstacles.getStatus();
    const metrics = getRemainingMetrics();

    if ($('acc-current-location')) $('acc-current-location').textContent = pos.node.name;
    if ($('acc-pos-source-badge')) {
      const label = pos.source === 'simulated' ? 'DEMO MODE (Not Live Tracking)' : pos.sourceMeta.shortLabel;
      $('acc-pos-source-badge').innerHTML = `<span class="badge ${pos.sourceMeta.badgeClass}">${label}</span>`;
    }
    if ($('pos-status-detail')) $('pos-status-detail').textContent = pos.statusDetail;

    if ($('acc-destination')) {
      $('acc-destination').textContent = state.selectedRoute ? NODE_MAP[state.destId].name : 'Not selected';
    }
    if ($('acc-route-strategy')) {
      $('acc-route-strategy').textContent = state.selectedRoute
        ? `${state.selectedRoute.label} (${state.selectedRoute.stepFree ? 'Step-Free' : 'Includes Escalator'})`
        : 'Select destination or speak a command';
    }
    if ($('acc-remaining-metrics')) {
      $('acc-remaining-metrics').textContent = state.selectedRoute
        ? `${metrics.distance} m • ~${Math.max(1, Math.round(metrics.seconds / 60))} min (${metrics.seconds}s)`
        : '-- m • --';
    }

    if ($('acc-voice-status')) {
      $('acc-voice-status').textContent = voiceSnap.muted
        ? 'Muted'
        : `${voiceSnap.state.charAt(0).toUpperCase() + voiceSnap.state.slice(1)} (${voiceSnap.languageLabel})`;
    }
    if ($('acc-nav-state-label')) {
      $('acc-nav-state-label').textContent = state.navigationPaused
        ? 'Paused by passenger'
        : state.selectedRoute
        ? 'Active Turn-by-Turn Guidance'
        : 'Idle — awaiting route';
    }

    const currStep = state.steps[state.activeStepIndex];
    if ($('acc-next-instruction')) {
      $('acc-next-instruction').textContent = state.navigationPaused
        ? 'Navigation paused. Press Resume Navigation to continue.'
        : currStep
        ? currStep.instruction
        : 'Select a destination or speak in English, తెలుగు, or हिन्दी to begin guided navigation.';
    }
    if ($('acc-step-counter')) {
      $('acc-step-counter').textContent = `Step ${state.steps.length ? state.activeStepIndex + 1 : 0} / ${state.steps.length}`;
    }
    if ($('acc-progress-pct')) $('acc-progress-pct').textContent = `${metrics.progressPct}%`;
    if ($('acc-progress-bar')) $('acc-progress-bar').style.width = `${metrics.progressPct}%`;

    if ($('acc-toggle-mode-btn')) {
      $('acc-toggle-mode-btn').textContent = state.accessibleMode ? 'Accessible Mode: ON' : 'Enable Accessible Mode';
    }
    if ($('acc-pause-resume-btn')) {
      $('acc-pause-resume-btn').textContent = state.navigationPaused ? 'Resume Navigation' : 'Pause Navigation';
    }
    if ($('acc-high-contrast-btn')) {
      $('acc-high-contrast-btn').textContent = `High Contrast: ${state.highContrast ? 'On' : 'Off'}`;
    }
    if ($('acc-large-text-btn')) {
      $('acc-large-text-btn').textContent = `Large Text: ${state.largeText ? 'On' : 'Off'}`;
    }
    if ($('acc-slow-speech-btn')) {
      $('acc-slow-speech-btn').textContent = `Slow Speech: ${state.slowSpeech ? 'On' : 'Off'}`;
    }

    ['gps', 'qr', 'ble', 'sim'].forEach((k) => {
      const tile = $(`pos-${k}-btn`);
      if (!tile) return;
      const match = (k === 'sim' && pos.source === 'simulated') || pos.source === k;
      tile.classList.toggle('active', match);
    });

    if ($('obs-status-badge')) {
      $('obs-status-badge').textContent = obsSnap.connected ? `Connected: ${obsSnap.sensorType}` : 'No Sensor Connected';
      $('obs-status-badge').className = `badge ${obsSnap.connected ? 'badge-success' : 'badge-neutral'}`;
    }
    if ($('obs-honest-notice')) $('obs-honest-notice').textContent = obsSnap.honestNotice;

    const mapContainer = $('accessible-map-container');
    if (mapContainer) {
      global.RailQMap.renderStationMap(mapContainer, {
        userNodeId: pos.nodeId,
        destNodeId: state.selectedRoute ? state.destId : null,
        routeNodeIds: state.selectedRoute ? state.selectedRoute.nodeIds : [],
        activeStepIndex: state.activeStepIndex
      });
    }
  }

  function renderQuantumAndResults() {
    const res = state.qaoaResult;
    if (!res) return;

    const badge = $('qaoa-exec-badge');
    if (badge) {
      badge.textContent = res.executionMode;
      badge.className = `badge ${global.RailQAPI.connected ? 'badge-success' : 'badge-warning'}`;
    }

    [0, 1, 2].forEach((idx) => {
      const el = $(`qubit-${idx}-label`);
      if (!el) return;
      const ev = res.evaluated[idx];
      el.textContent = ev ? `${ev.route.label} (${ev.route.distance}m)` : 'Unused';
    });

    global.RailQCharts.renderQAOACircuit($('qaoa-circuit-container'), res);
    global.RailQCharts.renderBitstringChart($('qaoa-bitstring-container'), res.bitstringDistribution);

    if ($('res-classical-dist')) $('res-classical-dist').textContent = `${res.classical.distance} m`;
    if ($('res-classical-path')) {
      $('res-classical-path').textContent = res.classical.nodeIds.map((id) => NODE_MAP[id].shortName).join(' → ');
    }
    if ($('res-quantum-dist')) $('res-quantum-dist').textContent = `${res.selected.route.distance} m`;
    if ($('res-quantum-path')) {
      $('res-quantum-path').textContent = res.selected.route.nodeIds.map((id) => NODE_MAP[id].shortName).join(' → ');
    }
    if ($('res-bitstring')) $('res-bitstring').textContent = `|${res.selected.bitstring}⟩`;
    if ($('res-qubo-cost')) $('res-qubo-cost').textContent = `QUBO Cost: ${res.selected.quboEnergy} • Crowd: ${res.selected.crowdPenalty}%`;

    global.RailQCharts.renderComparisonChart($('results-comparison-chart'), res.classical, res.selected);

    const tbody = $('results-table-body');
    if (tbody) {
      tbody.innerHTML = res.evaluated
        .map((ev) => {
          const isBest = ev.bitstring === res.selected.bitstring;
          return `
          <tr style="${isBest ? 'background:var(--primary-orange-soft);font-weight:700;' : ''}">
            <td class="mono">|${ev.bitstring}⟩</td>
            <td>${ev.route.label}</td>
            <td>${ev.route.distance} m</td>
            <td>${ev.route.estimatedSeconds}s</td>
            <td>${ev.crowdPenalty}%</td>
            <td class="mono">${ev.quboEnergy}</td>
          </tr>
        `;
        })
        .join('');
    }
  }

  function renderVoiceUI(snap) {
    const fab = $('voice-fab');
    const badge = $('voice-state-badge');
    const activeLangBadge = $('voice-active-lang-badge');
    const wave = $('voice-wave');
    const stateText = $('voice-state-text');
    const listenBtn = $('voice-listen-btn');
    const availNote = $('voice-availability-note');

    if (fab) {
      fab.classList.remove('listening', 'speaking');
      if (snap.state === 'listening' || snap.state === 'standby') fab.classList.add('listening');
      if (snap.state === 'speaking') fab.classList.add('speaking');
    }
    if ($('voice-fab-label')) {
      $('voice-fab-label').textContent =
        snap.state === 'standby'
          ? 'Say "Hello RailQ"'
          : snap.state === 'listening'
          ? 'Listening...'
          : snap.state === 'speaking'
          ? 'Speaking...'
          : 'Voice Assistant';
    }

    if (badge) {
      const badgeLabel = snap.state === 'standby' ? 'Standby' : snap.state.charAt(0).toUpperCase() + snap.state.slice(1);
      badge.textContent = badgeLabel;
    }
    if (activeLangBadge) activeLangBadge.textContent = snap.languageLabel;
    if (wave) wave.classList.toggle('active', snap.state === 'listening' || snap.state === 'speaking' || snap.state === 'standby');

    const statusCopy = {
      idle: snap.recognitionSupported ? 'Ready — enable hands-free or use manual mic' : 'Text / Quick commands ready',
      standby: 'Hands-free standby — say "Hello RailQ"',
      listening: `Listening (${snap.languageLabel})... Speak naturally`,
      processing: 'Processing command...',
      speaking: `Speaking (${snap.languageLabel})...`,
      error: 'Voice notice — check message below'
    };
    if (stateText) stateText.textContent = statusCopy[snap.state] || 'Ready';

    if (listenBtn) {
      listenBtn.textContent = snap.state === 'listening' ? 'Done Speaking' : 'Manual Mic';
    }
    if ($('voice-cancel-listen-btn')) {
      $('voice-cancel-listen-btn').style.display = snap.state === 'listening' ? 'inline-flex' : 'none';
    }

    const hfLabel = snap.handsFreeEnabled ? 'Disable Hands-Free' : 'Enable Hands-Free ("Hello RailQ")';
    if ($('voice-handsfree-btn')) $('voice-handsfree-btn').textContent = hfLabel;
    if ($('home-handsfree-btn')) {
      $('home-handsfree-btn').textContent = snap.handsFreeEnabled ? 'Hands-Free Active ("Hello RailQ")' : 'Enable Hands-Free Voice';
    }
    if ($('acc-handsfree-btn')) {
      $('acc-handsfree-btn').textContent = snap.handsFreeEnabled ? 'Hands-Free Active (Disable)' : 'Enable Hands-Free Voice';
    }
    if ($('voice-handsfree-status')) $('voice-handsfree-status').textContent = snap.handsFreeNotice;
    if ($('acc-handsfree-status')) $('acc-handsfree-status').textContent = snap.handsFreeNotice;

    if ($('voice-lang-select') && $('voice-lang-select').value !== snap.languageMode) {
      $('voice-lang-select').value = snap.languageMode;
    }
    if ($('voice-mute-btn')) $('voice-mute-btn').textContent = snap.muted ? 'Muted' : 'Unmuted';
    if ($('voice-transcript-text') && snap.lastTranscript) $('voice-transcript-text').textContent = snap.lastTranscript;
    if ($('voice-response-text') && snap.lastResponse) $('voice-response-text').textContent = snap.lastResponse;
    if (availNote) {
      availNote.textContent = snap.voiceAvailabilityNotice || 'Speech output ready.';
      availNote.style.display = snap.voiceAvailabilityNotice ? 'block' : 'none';
    }

    renderAccessiblePage();
  }

  function renderSidebarStatus() {
    const pos = global.RailQPositioning.getSnapshot();
    const el = $('sidebar-pos-status');
    if (el) {
      const label = pos.source === 'simulated' ? 'Demo Mode' : pos.sourceMeta.shortLabel;
      el.textContent = `${label} • ${pos.node.shortName}`;
    }
  }

  function renderAllViews() {
    renderSidebarStatus();
    renderDashboardActivity();
    renderStationMapPage();
    renderNavigationPage();
    renderAccessiblePage();
    renderQuantumAndResults();
  }

  /* ========================================================================
     Event Bindings & Initialization
     ======================================================================== */
  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-page')));
    });
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => navigateTo(el.getAttribute('data-nav')));
    });

    $('sidebar-collapse-btn')?.addEventListener('click', () => document.body.classList.toggle('sidebar-collapsed'));
    $('mobile-menu-fab')?.addEventListener('click', () => document.body.classList.toggle('mobile-sidebar-open'));
    $('sidebar-backdrop')?.addEventListener('click', () => document.body.classList.remove('mobile-sidebar-open'));

    $('sr-voice-activate-btn')?.addEventListener('click', () => {
      global.RailQVoice.enableHandsFree(false);
      enableAccessibleMode(true);
      announceSR('RailQ Hands-Free Voice Assistant activated. Say Hello RailQ.');
    });

    $('home-handsfree-btn')?.addEventListener('click', () => {
      global.RailQVoice.toggleHandsFree();
      $('voice-panel').classList.add('open');
      $('voice-fab').setAttribute('aria-expanded', 'true');
    });

    $('home-find-platform-card')?.addEventListener('click', () => {
      state.destId = 'platform_1';
      navigateTo('navigation');
      computeAndSelectRoute({ startId: global.RailQPositioning.currentNodeId, destId: 'platform_1', useQAOA: true });
    });

    $('dash-voice-trigger')?.addEventListener('click', () => {
      $('voice-panel').classList.add('open');
      $('voice-fab').setAttribute('aria-expanded', 'true');
    });
    $('dash-qr-trigger')?.addEventListener('click', () => $('qr-modal').classList.add('open'));

    // Map Inspector
    $('map-nav-here-btn')?.addEventListener('click', () => {
      if (!state.selectedMapNodeId) return;
      const start = global.RailQPositioning.currentNodeId;
      navigateTo('navigation');
      computeAndSelectRoute({ startId: start, destId: state.selectedMapNodeId, useQAOA: true });
    });
    $('map-set-start-btn')?.addEventListener('click', () => {
      if (!state.selectedMapNodeId) return;
      global.RailQPositioning.setSimulatedLocation(
        state.selectedMapNodeId,
        `DEMO MODE: Position updated to ${NODE_MAP[state.selectedMapNodeId].name}.`
      );
    });
    $('map-qr-confirm-btn')?.addEventListener('click', () => {
      if (!state.selectedMapNodeId) return;
      const node = NODE_MAP[state.selectedMapNodeId];
      if (node) {
        global.RailQPositioning.confirmQRCheckpoint(node.qrCode);
        logActivity(`QR Checkpoint confirmed at ${node.name}.`);
      }
    });

    // Navigation Page Search, Finders & Favourites
    $('nav-dest-search')?.addEventListener('change', (e) => {
      const node = resolveLocationFromText(e.target.value);
      if (node && $('nav-end-select')) {
        $('nav-end-select').value = node.id;
        computeAndSelectRoute({
          startId: $('nav-start-select').value,
          destId: node.id,
          preference: $('nav-pref-select').value,
          accessibleOnly: $('nav-accessible-check').checked,
          useQAOA: true
        });
      }
    });
    $('nav-voice-dest-btn')?.addEventListener('click', () => {
      $('voice-panel').classList.add('open');
      $('voice-fab').setAttribute('aria-expanded', 'true');
      global.RailQVoice.startListening(false);
    });
    $('nav-end-select')?.addEventListener('change', (e) => {
      state.destId = e.target.value;
      updateFavButtonLabel();
    });
    $('nav-toggle-fav-btn')?.addEventListener('click', () => {
      toggleFavourite($('nav-end-select').value);
    });
    $('nav-facility-finders')?.querySelectorAll('[data-finder]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-finder');
        const startId = $('nav-start-select') ? $('nav-start-select').value : global.RailQPositioning.currentNodeId;
        let destId = key;
        if (key === 'nearest_platform') {
          const nearest = findNearestNode(startId, (n) => n.type === 'platform', state.accessibleOnly);
          destId = nearest ? nearest.node.id : 'platform_1';
        }
        computeAndSelectRoute({
          startId,
          destId,
          preference: $('nav-pref-select').value,
          accessibleOnly: $('nav-accessible-check').checked,
          useQAOA: true
        });
      });
    });

    $('nav-find-btn')?.addEventListener('click', () => {
      computeAndSelectRoute({
        startId: $('nav-start-select').value,
        destId: $('nav-end-select').value,
        preference: $('nav-pref-select').value,
        accessibleOnly: $('nav-accessible-check').checked,
        useQAOA: false
      });
    });
    $('nav-optimize-qaoa-btn')?.addEventListener('click', () => {
      computeAndSelectRoute({
        startId: $('nav-start-select').value,
        destId: $('nav-end-select').value,
        preference: $('nav-pref-select').value,
        accessibleOnly: $('nav-accessible-check').checked,
        useQAOA: true,
        speakFirstStep: true
      });
    });
    $('nav-speak-steps-btn')?.addEventListener('click', () => {
      if (!state.steps.length) return;
      global.RailQVoice.speak(state.steps.map((s) => s.instruction).join(' '), global.RailQVoice.getEffectiveLanguage());
    });

    // Accessible Navigation Page
    $('acc-handsfree-btn')?.addEventListener('click', () => {
      global.RailQVoice.toggleHandsFree();
    });
    $('acc-large-mic-btn')?.addEventListener('click', () => {
      $('voice-panel').classList.add('open');
      global.RailQVoice.startListening();
    });
    $('acc-toggle-mode-btn')?.addEventListener('click', () => enableAccessibleMode());
    $('acc-start-voice-btn')?.addEventListener('click', () => {
      computeAndSelectRoute({
        startId: global.RailQPositioning.currentNodeId,
        destId: $('acc-dest-select').value,
        preference: 'less_crowded',
        accessibleOnly: true,
        useQAOA: true,
        speakFirstStep: true
      });
    });
    $('acc-go-btn')?.addEventListener('click', () => {
      computeAndSelectRoute({
        startId: global.RailQPositioning.currentNodeId,
        destId: $('acc-dest-select').value,
        preference: 'less_crowded',
        accessibleOnly: true,
        useQAOA: true,
        speakFirstStep: true
      });
    });
    $('acc-stop-btn')?.addEventListener('click', () => handleVoiceCommand({ intent: 'stop_navigation' }));
    $('acc-repeat-btn')?.addEventListener('click', () => handleVoiceCommand({ intent: 'repeat_directions' }));
    $('acc-pause-resume-btn')?.addEventListener('click', () => {
      handleVoiceCommand({ intent: state.navigationPaused ? 'resume_navigation' : 'pause_navigation' });
    });
    $('acc-next-step-btn')?.addEventListener('click', () => advanceNavigationStep(true));
    $('acc-high-contrast-btn')?.addEventListener('click', () => {
      state.highContrast = !state.highContrast;
      document.body.classList.toggle('high-contrast', state.highContrast);
      renderAccessiblePage();
    });
    $('acc-large-text-btn')?.addEventListener('click', () => {
      state.largeText = !state.largeText;
      document.body.classList.toggle('large-text', state.largeText);
      renderAccessiblePage();
    });
    $('acc-slow-speech-btn')?.addEventListener('click', () => {
      state.slowSpeech = !state.slowSpeech;
      global.RailQVoice.setSpeechRate(state.slowSpeech ? 0.78 : 0.96);
      renderAccessiblePage();
    });

    // Positioning Buttons
    $('pos-gps-btn')?.addEventListener('click', async () => {
      const res = await global.RailQPositioning.requestBrowserGPS();
      logActivity(res.ok ? `GPS fix received (±${res.coords.accuracy}m).` : `GPS: ${res.error}`);
    });
    $('pos-qr-btn')?.addEventListener('click', () => $('qr-modal').classList.add('open'));
    $('pos-ble-btn')?.addEventListener('click', async () => {
      const res = await global.RailQPositioning.triggerIndoorAdapter('ble');
      logActivity(res.ok ? `BLE beacon connected: ${res.deviceName}` : res.error);
    });
    $('pos-sim-btn')?.addEventListener('click', () => {
      global.RailQPositioning.setSimulatedLocation(
        $('acc-sim-node-select').value,
        `DEMO MODE: Simulated position at ${NODE_MAP[$('acc-sim-node-select').value].name}.`
      );
    });
    $('acc-apply-sim-node')?.addEventListener('click', () => {
      global.RailQPositioning.setSimulatedLocation(
        $('acc-sim-node-select').value,
        `DEMO MODE: Checkpoint updated to ${NODE_MAP[$('acc-sim-node-select').value].name}.`
      );
    });

    $('obs-probe-btn')?.addEventListener('click', async () => {
      await global.RailQObstacles.probeBackendSensor();
      renderAccessiblePage();
    });

    // Quantum Optimization Page
    $('qaoa-check-backend-btn')?.addEventListener('click', async () => {
      global.RailQAPI.setBaseUrl($('qaoa-backend-url').value);
      const ping = await global.RailQAPI.checkHealth();
      $('qaoa-backend-status').textContent = ping.ok
        ? 'Connected to Python FastAPI + Qiskit backend.'
        : `Backend unreachable (${ping.error}) — running frontend QAOA simulation.`;
      renderAllViews();
    });
    $('qaoa-run-btn')?.addEventListener('click', async () => {
      const start = state.startId || 'main_entrance';
      const dest = state.destId || 'food_court';
      await computeAndSelectRoute({
        startId: start,
        destId: dest === start ? 'ticket_counter' : dest,
        preference: state.preference,
        accessibleOnly: state.accessibleOnly,
        useQAOA: true
      });
    });
    $('qaoa-apply-nav-btn')?.addEventListener('click', () => {
      navigateTo('accessible-nav');
      if (state.steps.length) {
        global.RailQVoice.speak(state.steps[state.activeStepIndex].instruction, global.RailQVoice.getEffectiveLanguage());
      }
    });

    // Voice Panel Controls
    $('voice-fab')?.addEventListener('click', () => {
      const panel = $('voice-panel');
      const isOpen = panel.classList.toggle('open');
      $('voice-fab').setAttribute('aria-expanded', String(isOpen));
    });
    $('voice-close-btn')?.addEventListener('click', () => {
      $('voice-panel').classList.remove('open');
      $('voice-fab').setAttribute('aria-expanded', 'false');
    });
    $('voice-handsfree-btn')?.addEventListener('click', () => {
      global.RailQVoice.toggleHandsFree();
    });
    $('voice-listen-btn')?.addEventListener('click', () => {
      global.RailQVoice.startListening();
    });
    $('voice-cancel-listen-btn')?.addEventListener('click', () => {
      global.RailQVoice.stopListening(true);
    });
    $('voice-stop-speak-btn')?.addEventListener('click', () => global.RailQVoice.stopSpeaking());
    $('voice-repeat-btn')?.addEventListener('click', () => {
      const lang = global.RailQVoice.getEffectiveLanguage();
      if (state.steps.length && state.steps[state.activeStepIndex]) {
        global.RailQVoice.speak(state.steps[state.activeStepIndex].instruction, lang);
      } else if (global.RailQVoice.lastResponse) {
        global.RailQVoice.speak(global.RailQVoice.lastResponse, global.RailQVoice.lastResponseLang || lang);
      } else {
        global.RailQVoice.speak(msgText(lang, 'no_route'), lang);
      }
    });
    $('voice-mute-btn')?.addEventListener('click', () => global.RailQVoice.toggleMute());
    $('voice-lang-select')?.addEventListener('change', (e) => {
      global.RailQVoice.setLanguageMode(e.target.value);
      if (state.selectedRoute) {
        state.steps = buildTurnByTurnSteps(state.selectedRoute.nodeIds, global.RailQVoice.getEffectiveLanguage());
        renderAllViews();
      }
    });
    $('voice-text-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('voice-text-input');
      if (input.value.trim()) {
        global.RailQVoice.processTextCommand(input.value.trim());
        input.value = '';
      }
    });
    $('voice-quick-chips')?.querySelectorAll('.voice-chip').forEach((chip) => {
      chip.addEventListener('click', () => global.RailQVoice.processTextCommand(chip.textContent));
    });

    // QR Modal
    $('qr-modal-close')?.addEventListener('click', () => $('qr-modal').classList.remove('open'));
    $('qr-preset-select')?.addEventListener('change', (e) => {
      $('qr-code-input').value = e.target.value;
    });
    $('qr-confirm-submit')?.addEventListener('click', () => {
      const val = $('qr-code-input').value || $('qr-preset-select').value;
      const res = global.RailQPositioning.confirmQRCheckpoint(val);
      if (res.ok) {
        $('qr-modal').classList.remove('open');
        logActivity(`QR checkpoint confirmed: ${res.node.name}.`);
      } else {
        alert(res.error);
      }
    });

    // Emergency Modal
    $('acc-emergency-btn')?.addEventListener('click', () => {
      const pos = global.RailQPositioning.getSnapshot();
      $('emg-current-node').textContent = `${pos.node.name} (${pos.node.zone})`;
      $('emergency-modal').classList.add('open');
    });
    $('emergency-modal-close')?.addEventListener('click', () => $('emergency-modal').classList.remove('open'));
    $('emg-speak-loc-btn')?.addEventListener('click', () => {
      const pos = global.RailQPositioning.getSnapshot();
      const lang = global.RailQVoice.getEffectiveLanguage();
      global.RailQVoice.speak(
        msgText(lang, 'emergency', { name: getLocalizedNodeName(pos.node, lang), zone: pos.node.zone }),
        lang
      );
    });
    $('emg-route-exit-btn')?.addEventListener('click', () => {
      $('emergency-modal').classList.remove('open');
      computeAndSelectRoute({
        startId: global.RailQPositioning.currentNodeId,
        destId: 'exit_gate',
        preference: 'shortest',
        accessibleOnly: true,
        useQAOA: true,
        speakFirstStep: true
      });
    });
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  async function init() {
    populateLocationSelects();
    bindEvents();

    global.RailQVoice.onCommandHandler = handleVoiceCommand;
    global.RailQVoice.subscribe(renderVoiceUI);
    global.RailQPositioning.subscribe((snap) => handlePositionChange(snap));
    global.RailQObstacles.subscribe(() => renderAccessiblePage());

    // Pre-populate illustrative QAOA demo metrics for Quantum/Results views ONLY,
    // without setting a hardcoded active navigation destination (e.g. Platform 1).
    const sampleCandidates = findCandidateRoutes('main_entrance', 'platform_1', 'shortest', false);
    state.qaoaResult = await global.RailQQuantum.optimizeRoutes(sampleCandidates, 'shortest', false);

    renderAllViews();
    renderVoiceUI(global.RailQVoice.getSnapshot());
    global.RailQVoice.tryAutoStartIfPermitted();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
