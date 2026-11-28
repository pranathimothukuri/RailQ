/* ==========================================================================
   RailQ Station Graph & Multilingual Route Geometry Data
   Station: Vijayawada Central Railway Station (Simulated Layout)
   Supports English (en-IN), Telugu (te-IN), and Hindi (hi-IN)
   ========================================================================== */
(function (global) {
  'use strict';

  const NODES = [
    {
      id: 'main_entrance',
      name: 'Main Entrance',
      nameTe: 'ప్రధాన ద్వారం (మెయిన్ ఎంట్రన్స్)',
      nameHi: 'मुख्य द्वार (मेन एंट्रेंस)',
      shortName: 'Entrance',
      type: 'entrance',
      zone: 'West Concourse',
      x: 110,
      y: 320,
      qrCode: 'RAILQ:VJWC:MAIN_ENTRANCE',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'entrance', 'main gate', 'entry', 'main entrance',
        'ప్రధాన ద్వారం', 'మెయిన్ ఎంట్రన్స్', 'ఎంట్రన్స్', 'గేట్',
        'मुख्य द्वार', 'मेन एंट्रेंस', 'प्रवेश द्वार'
      ]
    },
    {
      id: 'ticket_counter',
      name: 'Ticket Counter',
      nameTe: 'టికెట్ కౌంటర్',
      nameHi: 'टिकट काउंटर',
      shortName: 'Tickets',
      type: 'facility',
      zone: 'Concourse South',
      x: 255,
      y: 455,
      qrCode: 'RAILQ:VJWC:TICKET_COUNTER',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'ticket', 'tickets', 'booking', 'counter', 'ticket counter',
        'టికెట్ కౌంటర్', 'టికెట్', 'కౌంటర్', 'టిక్కెట్',
        'टिकट काउंटर', 'टिकट', 'काउंटर', 'बुकिंग'
      ]
    },
    {
      id: 'waiting_hall',
      name: 'Waiting Hall',
      nameTe: 'వెయిటింగ్ హాల్',
      nameHi: 'प्रतीक्षालय (वेटिंग हॉल)',
      shortName: 'Waiting Hall',
      type: 'facility',
      zone: 'Central Concourse',
      x: 270,
      y: 320,
      qrCode: 'RAILQ:VJWC:WAITING_HALL',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'waiting hall', 'waiting room', 'lounge', 'hall',
        'వెయిటింగ్ హాల్', 'వెయిటింగ్ రూమ్', 'హాల్',
        'वेटिंग हॉल', 'प्रतीक्षालय', 'हॉल'
      ]
    },
    {
      id: 'food_court',
      name: 'Food Court',
      nameTe: 'ఫుడ్ కోర్ట్',
      nameHi: 'फूड कोर्ट',
      shortName: 'Food Court',
      type: 'facility',
      zone: 'Concourse North',
      x: 255,
      y: 175,
      qrCode: 'RAILQ:VJWC:FOOD_COURT',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'food', 'food court', 'canteen', 'restaurant', 'cafe', 'eat', 'snacks', 'buy food',
        'ఫుడ్ కోర్ట్', 'ఫుడ్‌కోర్ట్', 'ఆహారం', 'భోజనం', 'క్యాంటీన్', 'టిఫిన్',
        'फूड कोर्ट', 'खाना', 'कैंटीन', 'भोजन', 'नाश्ता'
      ]
    },
    {
      id: 'restrooms',
      name: 'Restrooms',
      nameTe: 'రెస్ట్ రూమ్స్ (టాయిలెట్స్)',
      nameHi: 'शौचालय (रेस्टरूम)',
      shortName: 'Restrooms',
      type: 'facility',
      zone: 'North-West Wing',
      x: 120,
      y: 135,
      qrCode: 'RAILQ:VJWC:RESTROOMS',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'restroom', 'restrooms', 'toilet', 'toilets', 'washroom', 'bathroom', 'nearest restroom',
        'రెస్ట్ రూమ్', 'రెస్ట్ రూమ్స్', 'రెస్ట్రూమ్', 'రెస్ట్రూమ్స్', 'టాయిలెట్', 'వాష్ రూమ్', 'వాష్రూమ్', 'బాత్రూమ్', 'మరుగుదొడ్డి',
        'शौचालय', 'टॉयलेट', 'बाथरूम', 'वॉशरूम', 'रेस्टरूम'
      ]
    },
    {
      id: 'lift',
      name: 'Lift',
      nameTe: 'లిఫ్ట్ (ఎలివేటర్)',
      nameHi: 'लिफ्ट',
      shortName: 'Lift',
      type: 'transit',
      zone: 'FOB Access West',
      x: 425,
      y: 235,
      qrCode: 'RAILQ:VJWC:LIFT',
      accessible: true,
      tactilePaving: true,
      aliases: ['lift', 'elevator', 'లిఫ్ట్', 'ఎలివేటర్', 'लिफ्ट', 'एलिवेटर']
    },
    {
      id: 'escalator',
      name: 'Escalator',
      nameTe: 'ఎస్కలేటర్',
      nameHi: 'एस्केलेटर',
      shortName: 'Escalator',
      type: 'transit',
      zone: 'FOB Access Central',
      x: 425,
      y: 405,
      qrCode: 'RAILQ:VJWC:ESCALATOR',
      accessible: false,
      tactilePaving: true,
      aliases: ['escalator', 'stairs', 'foot over bridge', 'ఎస్కలేటర్', 'మెట్లు', 'एस्केलेटर', 'सीढ़ी']
    },
    {
      id: 'platform_1',
      name: 'Platform 1',
      nameTe: 'ప్లాట్‌ఫామ్ 1',
      nameHi: 'प्लेटफॉर्म 1',
      shortName: 'PF 1',
      type: 'platform',
      zone: 'Ground Track 1',
      x: 560,
      y: 120,
      qrCode: 'RAILQ:VJWC:PLATFORM_1',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'platform 1', 'pf 1', 'pf1', 'platform one', 'platform number 1', 'platform number one',
        'ప్లాట్ఫామ్ 1', 'ప్లాట్‌ఫామ్ 1', 'ప్లాట్ఫామ్ నంబర్ వన్', 'ప్లాట్ఫామ్ వన్', 'ప్లాట్‌ఫాం 1', 'ఒకటో ప్లాట్ఫామ్',
        'प्लेटफॉर्म 1', 'प्लेटफॉर्म नंबर एक', 'प्लेटफॉर्म एक', 'प्लेटफार्म 1', 'प्लेटफार्म एक'
      ]
    },
    {
      id: 'platform_2',
      name: 'Platform 2',
      nameTe: 'ప్లాట్‌ఫామ్ 2',
      nameHi: 'प्लेटफॉर्म 2',
      shortName: 'PF 2',
      type: 'platform',
      zone: 'Island Track 2',
      x: 650,
      y: 220,
      qrCode: 'RAILQ:VJWC:PLATFORM_2',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'platform 2', 'pf 2', 'pf2', 'platform two', 'platform number 2', 'platform number two',
        'ప్లాట్ఫామ్ 2', 'ప్లాట్‌ఫామ్ 2', 'ప్లాట్ఫామ్ నంబర్ టూ', 'ప్లాట్ఫామ్ టూ', 'రెండో ప్లాట్ఫామ్',
        'प्लेटफॉर्म 2', 'प्लेटफॉर्म नंबर दो', 'प्लेटफॉर्म दो', 'प्लेटफार्म 2', 'प्लेटफार्म दो'
      ]
    },
    {
      id: 'platform_3',
      name: 'Platform 3',
      nameTe: 'ప్లాట్‌ఫామ్ 3',
      nameHi: 'प्लेटफॉर्म 3',
      shortName: 'PF 3',
      type: 'platform',
      zone: 'Island Track 3',
      x: 740,
      y: 320,
      qrCode: 'RAILQ:VJWC:PLATFORM_3',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'platform 3', 'pf 3', 'pf3', 'platform three', 'platform number 3', 'platform number three',
        'ప్లాట్ఫామ్ 3', 'ప్లాట్‌ఫామ్ 3', 'ప్లాట్ఫామ్ నంబర్ త్రీ', 'ప్లాట్ఫామ్ త్రీ', 'మూడో ప్లాట్ఫామ్',
        'प्लेटफॉर्म 3', 'प्लेटफॉर्म नंबर तीन', 'प्लेटफॉर्म तीन', 'प्लेटफार्म 3', 'प्लेटफार्म तीन'
      ]
    },
    {
      id: 'platform_4',
      name: 'Platform 4',
      nameTe: 'ప్లాట్‌ఫామ్ 4',
      nameHi: 'प्लेटफॉर्म 4',
      shortName: 'PF 4',
      type: 'platform',
      zone: 'Island Track 4',
      x: 830,
      y: 415,
      qrCode: 'RAILQ:VJWC:PLATFORM_4',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'platform 4', 'pf 4', 'pf4', 'platform four', 'platform number 4', 'platform number four',
        'ప్లాట్ఫామ్ 4', 'ప్లాట్‌ఫామ్ 4', 'ప్లాట్ఫామ్ నంబర్ ఫోర్', 'ప్లాట్ఫామ్ ఫోర్', 'నాలుగో ప్లాట్ఫామ్',
        'प्लेटफॉर्म 4', 'प्लेटफॉर्म नंबर चार', 'प्लेटफॉर्म चार', 'प्लेटफार्म 4', 'प्लेटफार्म चार'
      ]
    },
    {
      id: 'platform_5',
      name: 'Platform 5',
      nameTe: 'ప్లాట్‌ఫామ్ 5',
      nameHi: 'प्लेटफॉर्म 5',
      shortName: 'PF 5',
      type: 'platform',
      zone: 'East Track 5',
      x: 910,
      y: 510,
      qrCode: 'RAILQ:VJWC:PLATFORM_5',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'platform 5', 'pf 5', 'pf5', 'platform five', 'platform number 5', 'platform number five',
        'ప్లాట్ఫామ్ 5', 'ప్లాట్‌ఫామ్ 5', 'ప్లాట్ఫామ్ నంబర్ ఫైవ్', 'ప్లాట్ఫామ్ ఫైవ్', 'ఐదో ప్లాట్ఫామ్',
        'प्लेटफॉर्म 5', 'प्लेटफॉर्म नंबर पाँच', 'प्लेटफॉर्म पाँच', 'प्लेटफॉर्म पांच', 'प्लेटफार्म 5'
      ]
    },
    {
      id: 'exit_gate',
      name: 'Exit Gate',
      nameTe: 'ఎగ్జిట్ గేట్ (బయటకు వెళ్ళే ద్వారం)',
      nameHi: 'निकास द्वार (एग्जिट गेट)',
      shortName: 'Exit Gate',
      type: 'entrance',
      zone: 'East Concourse',
      x: 560,
      y: 525,
      qrCode: 'RAILQ:VJWC:EXIT_GATE',
      accessible: true,
      tactilePaving: true,
      aliases: [
        'exit', 'exit gate', 'nearest exit', 'way out',
        'ఎగ్జిట్', 'ఎగ్జిట్ గేట్', 'బయటకు', 'బయట',
        'एग्जिट', 'एग्जिट गेट', 'निकास', 'बाहर'
      ]
    }
  ];

  // Bidirectional station corridors with deterministic metres and simulated crowd (0.1 - 0.9)
  const EDGES = [
    { from: 'main_entrance', to: 'waiting_hall', distance: 20, crowd: 0.42, stepFree: true, note: 'Main tactile concourse corridor' },
    { from: 'main_entrance', to: 'ticket_counter', distance: 26, crowd: 0.65, stepFree: true, note: 'South booking arcade' },
    { from: 'main_entrance', to: 'restrooms', distance: 24, crowd: 0.25, stepFree: true, note: 'North-west service lane' },
    { from: 'restrooms', to: 'food_court', distance: 22, crowd: 0.35, stepFree: true, note: 'North plaza walkway' },
    { from: 'waiting_hall', to: 'food_court', distance: 18, crowd: 0.48, stepFree: true, note: 'Central refreshment passage' },
    { from: 'waiting_hall', to: 'ticket_counter', distance: 19, crowd: 0.58, stepFree: true, note: 'Booking concourse link' },
    { from: 'waiting_hall', to: 'lift', distance: 24, crowd: 0.30, stepFree: true, note: 'Accessible lift lobby' },
    { from: 'waiting_hall', to: 'escalator', distance: 24, crowd: 0.68, stepFree: false, note: 'Central escalator bay' },
    { from: 'food_court', to: 'lift', distance: 22, crowd: 0.36, stepFree: true, note: 'Upper concourse corridor' },
    { from: 'food_court', to: 'platform_1', distance: 38, crowd: 0.44, stepFree: true, note: 'Direct North Platform 1 gate' },
    { from: 'ticket_counter', to: 'escalator', distance: 25, crowd: 0.62, stepFree: false, note: 'South escalator concourse' },
    { from: 'ticket_counter', to: 'exit_gate', distance: 42, crowd: 0.38, stepFree: true, note: 'East exit concourse' },
    { from: 'lift', to: 'platform_1', distance: 26, crowd: 0.28, stepFree: true, note: 'Step-free bridge to Platform 1' },
    { from: 'lift', to: 'platform_2', distance: 34, crowd: 0.32, stepFree: true, note: 'Step-free bridge to Platform 2' },
    { from: 'lift', to: 'platform_3', distance: 46, crowd: 0.35, stepFree: true, note: 'Step-free bridge to Platform 3' },
    { from: 'escalator', to: 'platform_2', distance: 36, crowd: 0.56, stepFree: false, note: 'FOB link to Platform 2' },
    { from: 'escalator', to: 'platform_3', distance: 40, crowd: 0.60, stepFree: false, note: 'FOB link to Platform 3' },
    { from: 'escalator', to: 'exit_gate', distance: 28, crowd: 0.40, stepFree: true, note: 'Ground exit passage' },
    { from: 'platform_1', to: 'platform_2', distance: 22, crowd: 0.48, stepFree: true, note: 'Crosswalk 1-2' },
    { from: 'platform_2', to: 'platform_3', distance: 22, crowd: 0.52, stepFree: true, note: 'Crosswalk 2-3' },
    { from: 'platform_3', to: 'platform_4', distance: 22, crowd: 0.44, stepFree: true, note: 'Crosswalk 3-4' },
    { from: 'platform_4', to: 'platform_5', distance: 22, crowd: 0.34, stepFree: true, note: 'Crosswalk 4-5' },
    { from: 'exit_gate', to: 'platform_4', distance: 38, crowd: 0.36, stepFree: true, note: 'East ramp to Platform 4' },
    { from: 'exit_gate', to: 'platform_5', distance: 46, crowd: 0.28, stepFree: true, note: 'East ramp to Platform 5' }
  ];

  const NODE_MAP = Object.fromEntries(NODES.map((n) => [n.id, n]));

  function getLocalizedNodeName(node, lang = 'en-IN') {
    if (!node) return '';
    if (lang === 'te-IN') return node.nameTe || node.name;
    if (lang === 'hi-IN') return node.nameHi || node.name;
    return node.name;
  }

  function getEdge(a, b) {
    return EDGES.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a)) || null;
  }

  function getNeighbors(nodeId) {
    const out = [];
    for (const e of EDGES) {
      if (e.from === nodeId) out.push({ id: e.to, edge: e });
      else if (e.to === nodeId) out.push({ id: e.from, edge: e });
    }
    return out;
  }

  function computePathMetrics(nodeIds) {
    let distance = 0;
    let crowdWeighted = 0;
    let stepFree = true;
    for (let i = 0; i < nodeIds.length - 1; i++) {
      const e = getEdge(nodeIds[i], nodeIds[i + 1]);
      if (!e) continue;
      distance += e.distance;
      crowdWeighted += e.distance * e.crowd;
      if (!e.stepFree) stepFree = false;
    }
    const avgCrowd = distance > 0 ? crowdWeighted / distance : 0.2;
    const walkingSpeedMps = 1.15 * (1 - avgCrowd * 0.25);
    const estimatedSeconds = Math.max(10, Math.round(distance / walkingSpeedMps));
    const crowdLabel = avgCrowd < 0.38 ? 'Low' : avgCrowd < 0.56 ? 'Moderate' : 'High';
    return {
      nodeIds,
      distance,
      avgCrowd: Number(avgCrowd.toFixed(2)),
      crowdLabel,
      estimatedSeconds,
      estimatedMinutes: Math.max(1, Math.round(estimatedSeconds / 60)),
      stepFree,
      hops: nodeIds.length - 1
    };
  }

  function dijkstraPath(startId, endId, weightFn, penalizedEdges) {
    const dist = {};
    const prev = {};
    const visited = new Set();
    for (const n of NODES) dist[n.id] = Infinity;
    dist[startId] = 0;

    while (true) {
      let u = null;
      let best = Infinity;
      for (const n of NODES) {
        if (!visited.has(n.id) && dist[n.id] < best) {
          best = dist[n.id];
          u = n.id;
        }
      }
      if (!u || u === endId) break;
      visited.add(u);

      for (const { id: v, edge } of getNeighbors(u)) {
        if (visited.has(v)) continue;
        const key = [u, v].sort().join('|');
        const penalty = penalizedEdges && penalizedEdges.has(key) ? 35 : 0;
        const alt = dist[u] + weightFn(edge, NODE_MAP[v]) + penalty;
        if (alt < dist[v]) {
          dist[v] = alt;
          prev[v] = u;
        }
      }
    }

    if (prev[endId] === undefined && startId !== endId) return null;
    const path = [];
    let curr = endId;
    while (curr) {
      path.unshift(curr);
      if (curr === startId) break;
      curr = prev[curr];
    }
    return path[0] === startId ? path : null;
  }

  function findCandidateRoutes(startId, endId, preference = 'shortest', accessibleOnly = false) {
    if (!NODE_MAP[startId] || !NODE_MAP[endId] || startId === endId) return [];

    const strategies = [
      {
        key: 'shortest',
        label: 'Shortest Distance',
        weight: (e) => e.distance + (!e.stepFree && accessibleOnly ? 200 : 0)
      },
      {
        key: 'fastest',
        label: 'Fastest Route',
        weight: (e) => e.distance * (1 + e.crowd * 0.45) + (!e.stepFree && accessibleOnly ? 200 : 0)
      },
      {
        key: 'less_crowded',
        label: 'Less Crowded',
        weight: (e) => e.distance * (0.65 + e.crowd * 1.45) + (!e.stepFree && accessibleOnly ? 200 : 0)
      }
    ];

    const candidates = [];
    const seenKeys = new Set();
    const penalized = new Set();

    for (const strat of strategies) {
      const path = dijkstraPath(startId, endId, strat.weight, penalized);
      if (path) {
        const signature = path.join('->');
        if (!seenKeys.has(signature)) {
          seenKeys.add(signature);
          candidates.push({
            id: `route_${candidates.length}`,
            strategy: strat.key,
            label: strat.label,
            ...computePathMetrics(path)
          });
          if (path.length >= 3) {
            const mid = Math.floor((path.length - 1) / 2);
            penalized.add([path[mid], path[mid + 1]].sort().join('|'));
          }
        }
      }
    }

    for (let attempt = 0; attempt < 4 && candidates.length < 3; attempt++) {
      const base = candidates[attempt % candidates.length];
      if (!base || base.nodeIds.length < 3) break;
      const edgeToPenalize = [
        base.nodeIds[attempt % (base.nodeIds.length - 1)],
        base.nodeIds[(attempt % (base.nodeIds.length - 1)) + 1]
      ]
        .sort()
        .join('|');
      penalized.add(edgeToPenalize);
      const alt = dijkstraPath(
        startId,
        endId,
        (e) => e.distance * (1 + e.crowd * 0.6) + (!e.stepFree && accessibleOnly ? 200 : 0),
        penalized
      );
      if (alt) {
        const sig = alt.join('->');
        if (!seenKeys.has(sig)) {
          seenKeys.add(sig);
          candidates.push({
            id: `route_${candidates.length}`,
            strategy: 'balanced',
            label: `Balanced Alternative ${candidates.length}`,
            ...computePathMetrics(alt)
          });
        }
      }
    }

    candidates.sort((a, b) => {
      if (preference === 'less_crowded') return a.avgCrowd - b.avgCrowd || a.distance - b.distance;
      if (preference === 'fastest') return a.estimatedSeconds - b.estimatedSeconds;
      return a.distance - b.distance;
    });

    return candidates.slice(0, 3);
  }

  function findNearestNode(fromId, predicate, accessibleOnly = false) {
    const matches = NODES.filter(predicate);
    if (!matches.length) return null;
    let best = null;
    for (const target of matches) {
      if (target.id === fromId) {
        return { node: target, distance: 0, estimatedSeconds: 0, route: null };
      }
      const routes = findCandidateRoutes(fromId, target.id, 'shortest', accessibleOnly);
      if (routes.length) {
        const r = routes[0];
        if (!best || r.distance < best.distance) {
          best = { node: target, distance: r.distance, estimatedSeconds: r.estimatedSeconds, route: r };
        }
      }
    }
    return best;
  }

  function getTurnDirection(prevNode, currNode, nextNode) {
    if (!prevNode) return 'straight';
    const v1x = currNode.x - prevNode.x;
    const v1y = currNode.y - prevNode.y;
    const v2x = nextNode.x - currNode.x;
    const v2y = nextNode.y - currNode.y;

    const len1 = Math.hypot(v1x, v1y) || 1;
    const len2 = Math.hypot(v2x, v2y) || 1;
    const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
    const cross = (v1x * v2y - v1y * v2x) / (len1 * len2);

    if (dot > 0.85) return 'straight';
    if (cross > 0.25) return 'right';
    if (cross < -0.25) return 'left';
    return dot < -0.5 ? 'turn around' : 'straight';
  }

  function formatInstruction(lang, params) {
    const { kind, nextName, dist, turnHere, upcomingTurn, destSide, startName, destName, zone, isDemo } = params;

    if (lang === 'te-IN') {
      if (kind === 'start') {
        return `${destName} వైపు నావిగేషన్ ప్రారంభమవుతోంది. మీరు ప్రస్తుతం ${startName} (${zone}) వద్ద ఉన్నారు.`;
      }
      if (kind === 'arrive') {
        return isDemo
          ? `${destName} డెమో మార్గం పూర్తయింది. గమనిక: లైవ్ ఇండోర్ పొజిషనింగ్ కనెక్ట్ కాలేదు, దయచేసి చుట్టుపక్కల చూసి నిర్ధారించుకోండి.`
          : `మీరు మీ గమ్యస్థానం ${destName} కు చేరుకున్నారు.`;
      }
      if (kind === 'final') {
        const sideTe =
          destSide === 'left'
            ? 'మీ ఎడమవైపు ఉంటుంది'
            : destSide === 'right'
            ? 'మీ కుడివైపు ఉంటుంది'
            : 'నేరుగా ముందుంది';
        const turnPrefix =
          turnHere === 'left' ? 'ఎడమవైపు తిరిగి ' : turnHere === 'right' ? 'కుడివైపు తిరిగి ' : 'నేరుగా ';
        return `${turnPrefix}${dist} మీటర్లు నడవండి. మీ గమ్యస్థానం ${nextName} ${sideTe}.`;
      }
      const movePrefix =
        turnHere === 'left'
          ? `ఎడమవైపు తిరిగి ${dist} మీటర్లు నడవండి`
          : turnHere === 'right'
          ? `కుడివైపు తిరిగి ${dist} మీటర్లు నడవండి`
          : `నేరుగా ${dist} మీటర్లు నడవండి`;
      if (upcomingTurn === 'left') return `${movePrefix}, తర్వాత ${nextName} వద్ద ఎడమవైపు తిరగండి.`;
      if (upcomingTurn === 'right') return `${movePrefix}, తర్వాత ${nextName} వద్ద కుడివైపు తిరగండి.`;
      return `${nextName} వైపు ${movePrefix}.`;
    }

    if (lang === 'hi-IN') {
      if (kind === 'start') {
        return `${destName} के लिए नेविगेशन शुरू हो रहा है। आप अभी ${startName} (${zone}) के पास हैं।`;
      }
      if (kind === 'arrive') {
        return isDemo
          ? `${destName} का डेमो मार्ग पूरा हुआ। ध्यान दें: लाइव इंडोर पोज़िशनिंग जुड़ी नहीं है, कृपया आसपास की स्थिति की जांच करें।`
          : `आप अपने गंतव्य ${destName} पर पहुँच गए हैं।`;
      }
      if (kind === 'final') {
        const sideHi =
          destSide === 'left'
            ? 'आपके बाईं ओर होगा'
            : destSide === 'right'
            ? 'आपके दाईं ओर होगा'
            : 'ठीक सामने होगा';
        const turnPrefix =
          turnHere === 'left' ? 'बाएँ मुड़कर ' : turnHere === 'right' ? 'दाएँ मुड़कर ' : 'सीधे ';
        return `${turnPrefix}${dist} मीटर चलें। आपका गंतव्य ${nextName} ${sideHi}।`;
      }
      const movePrefix =
        turnHere === 'left'
          ? `बाएँ मुड़कर ${dist} मीटर चलें`
          : turnHere === 'right'
          ? `दाएँ मुड़कर ${dist} मीटर चलें`
          : `सीधे ${dist} मीटर चलें`;
      if (upcomingTurn === 'left') return `${movePrefix}, फिर ${nextName} पर बाएँ मुड़ें।`;
      if (upcomingTurn === 'right') return `${movePrefix}, फिर ${nextName} पर दाएँ मुड़ें।`;
      return `${nextName} की ओर ${movePrefix}।`;
    }

    // English (en-IN)
    if (kind === 'start') {
      return `Starting navigation to ${destName} from ${startName}.`;
    }
    if (kind === 'arrive') {
      return isDemo
        ? `Demo route complete at ${destName}. Note: live indoor positioning is not connected.`
        : `You have reached ${destName}.`;
    }
    if (kind === 'final') {
      const sideText =
        destSide === 'left' ? 'on your left' : destSide === 'right' ? 'on your right' : 'straight ahead';
      const moveText =
        turnHere === 'left' || turnHere === 'right'
          ? `Turn ${turnHere} and walk for ${dist} metres`
          : `Walk straight for ${dist} metres`;
      return `${moveText}. Your destination, ${nextName}, is ${sideText}.`;
    }

    const moveText =
      turnHere === 'left' || turnHere === 'right'
        ? `Turn ${turnHere} and walk for ${dist} metres`
        : `Walk straight for ${dist} metres`;
    if (upcomingTurn === 'left' || upcomingTurn === 'right') {
      return `${moveText}, then turn ${upcomingTurn} at ${nextName}.`;
    }
    return `${moveText} towards ${nextName}.`;
  }

  function buildTurnByTurnSteps(nodeIds, lang = 'en-IN', isDemo = true) {
    if (!nodeIds || nodeIds.length === 0) return [];
    const steps = [];
    const start = NODE_MAP[nodeIds[0]];
    const dest = NODE_MAP[nodeIds[nodeIds.length - 1]];

    steps.push({
      index: 0,
      nodeId: start.id,
      nextNodeId: nodeIds[1] || null,
      distanceMetres: 0,
      direction: 'start',
      instruction: formatInstruction(lang, {
        kind: 'start',
        startName: getLocalizedNodeName(start, lang),
        destName: getLocalizedNodeName(dest, lang),
        zone: start.zone
      })
    });

    for (let i = 0; i < nodeIds.length - 1; i++) {
      const prev = i > 0 ? NODE_MAP[nodeIds[i - 1]] : null;
      const curr = NODE_MAP[nodeIds[i]];
      const next = NODE_MAP[nodeIds[i + 1]];
      const afterNext = i + 2 < nodeIds.length ? NODE_MAP[nodeIds[i + 2]] : null;
      const edge = getEdge(curr.id, next.id);
      const dist = edge ? edge.distance : Math.round(Math.hypot(next.x - curr.x, next.y - curr.y) / 6);
      const turnHere = getTurnDirection(prev, curr, next);
      const upcomingTurn = afterNext ? getTurnDirection(curr, next, afterNext) : null;
      const isFinal = i === nodeIds.length - 2;

      steps.push({
        index: i + 1,
        nodeId: curr.id,
        nextNodeId: next.id,
        distanceMetres: dist,
        direction: turnHere,
        upcomingTurn,
        instruction: formatInstruction(lang, {
          kind: isFinal ? 'final' : 'segment',
          nextName: getLocalizedNodeName(next, lang),
          dist,
          turnHere,
          upcomingTurn,
          destSide: isFinal ? turnHere : null
        })
      });
    }

    steps.push({
      index: steps.length,
      nodeId: dest.id,
      nextNodeId: null,
      distanceMetres: 0,
      direction: 'arrive',
      instruction: formatInstruction(lang, {
        kind: 'arrive',
        destName: getLocalizedNodeName(dest, lang),
        isDemo
      })
    });

    return steps;
  }

  function resolveLocationFromText(query) {
    if (!query) return null;
    const q = query.toLowerCase().trim();

    // Check longest aliases first so "platform 1" matches before generic tokens
    const pairs = [];
    for (const node of NODES) {
      pairs.push({ node, token: node.name.toLowerCase() });
      for (const alias of node.aliases) {
        pairs.push({ node, token: alias.toLowerCase() });
      }
    }
    pairs.sort((a, b) => b.token.length - a.token.length);

    for (const p of pairs) {
      if (q.includes(p.token)) return p.node;
    }

    // Fallback numeric platform pattern across English / Telugu / Hindi digits
    const pfMatch = q.match(/(?:platform|pf|ప్లాట్\u200c?ఫా[ంమ]?|प्लेटफ[ॉा]र्म)\s*(?:number|నంబర్|नंबर)?\s*([1-5]|one|two|three|four|five|వన్|టూ|త్రీ|ఫోర్|ఫైవ్|एक|दो|तीन|चार|पा[ँं]च)/i);
    if (pfMatch) {
      const mapNum = {
        '1': '1', one: '1', 'వన్': '1', 'एक': '1',
        '2': '2', two: '2', 'టూ': '2', 'दो': '2',
        '3': '3', three: '3', 'త్రీ': '3', 'तीन': '3',
        '4': '4', four: '4', 'ఫోర్': '4', 'चार': '4',
        '5': '5', five: '5', 'ఫైవ్': '5', 'पाँच': '5', 'पांच': '5'
      };
      const digit = mapNum[pfMatch[1].toLowerCase()];
      if (digit && NODE_MAP[`platform_${digit}`]) return NODE_MAP[`platform_${digit}`];
    }

    return null;
  }

  function findAllNodesInOrder(query) {
    if (!query) return [];
    const q = query.toLowerCase();
    const pairs = [];
    for (const node of NODES) {
      pairs.push({ node, token: node.name.toLowerCase() });
      for (const alias of node.aliases) {
        pairs.push({ node, token: alias.toLowerCase() });
      }
    }
    pairs.sort((a, b) => b.token.length - a.token.length);

    const hits = [];
    const usedRanges = [];
    for (const p of pairs) {
      let idx = q.indexOf(p.token);
      while (idx !== -1) {
        const end = idx + p.token.length;
        const overlaps = usedRanges.some(([s, e]) => idx < e && end > s);
        if (!overlaps) {
          usedRanges.push([idx, end]);
          hits.push({ node: p.node, index: idx });
        }
        idx = q.indexOf(p.token, idx + 1);
      }
    }
    hits.sort((a, b) => a.index - b.index);
    const unique = [];
    const seenIds = new Set();
    for (const h of hits) {
      if (!seenIds.has(h.node.id)) {
        seenIds.add(h.node.id);
        unique.push(h.node);
      }
    }
    return unique;
  }

  function parseOriginAndDestination(query) {
    if (!query) return { startNode: null, destNode: null };
    const text = query.trim();

    // 1. Explicit single-clause patterns: "from X to Y", "X to Y", Telugu "నుంచి/నుండి", Hindi "से ... तक"
    const patterns = [
      /(?:from)\s+(.+?)\s+(?:to|towards|until)\s+(.+)/i,
      /^(.+?)\s+(?:to|towards|->|→)\s+(.+)$/i,
      /(.+?)\s*(?:నుంచి|నుండి)\s+(.+?)\s*(?:కి|కు|వరకు|వైపు|తీసుకెళ్ళు|తీసుకెళ్లు|వెళ్ళాలి|వెళ్లాలి|$)/,
      /(.+?)\s*(?:से)\s+(.+?)\s*(?:तक|को|के लिए|ले चलो|जाना|$)/
    ];

    for (const re of patterns) {
      const m = text.match(re);
      if (m && m[1] && m[2]) {
        const startNode = resolveLocationFromText(m[1]);
        const destNode = resolveLocationFromText(m[2]);
        if (startNode && destNode && startNode.id !== destNode.id) {
          return { startNode, destNode };
        }
      }
    }

    // 2. Multi-clause or multi-sentence splitting:
    //    e.g., "I am at the Main Entrance. I want to go to the Food Court."
    //    e.g., "నేను ఎంట్రన్స్ దగ్గర ఉన్నాను. ఫుడ్ కోర్ట్కి తీసుకెళ్లు."
    //    e.g., "मैं प्रवेश द्वार पर हूँ। मुझे फूड कोर्ट ले चलो।"
    const clauses = text
      .split(/[.।?!;\n]+|\s+(?:and\s+i\s+want\s+to\s+go|and\s+take\s+me|and\s+go\s+to|take\s+me|i\s+want\s+to\s+go)\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);

    if (clauses.length >= 2) {
      let startNode = null;
      let destNode = null;
      for (const cl of clauses) {
        const node = resolveLocationFromText(cl);
        if (!node) continue;
        const isOriginClause =
          /\b(i am|i'm|currently|my location|start|starting)\b/i.test(cl) ||
          /(నేను|ఉన్నాను|ప్రస్తుతం)/.test(cl) ||
          /(मैं|हूँ|मेरा स्थान)/.test(cl);
        const isDestClause =
          /\b(want to|go to|take me|navigate|destination|head to)\b/i.test(cl) ||
          /(తీసుకెళ్ళు|తీసుకెళ్లు|వెళ్ళాలి|వెళ్లాలి|కి|కు)/.test(cl) ||
          /(ले चलो|जाना|तक)/.test(cl);

        if (isOriginClause && !startNode) {
          startNode = node;
        } else if (isDestClause && (!destNode || node.id !== startNode?.id)) {
          destNode = node;
        } else if (!startNode) {
          startNode = node;
        } else if (!destNode && node.id !== startNode.id) {
          destNode = node;
        }
      }
      if (startNode && destNode && startNode.id !== destNode.id) {
        return { startNode, destNode };
      }
    }

    // 3. Fallback: two distinct nodes appearing in order with origin/destination phrasing
    const ordered = findAllNodesInOrder(text);
    if (ordered.length >= 2) {
      return { startNode: ordered[0], destNode: ordered[1] };
    }

    return { startNode: null, destNode: null };
  }

  global.RailQStation = {
    NODES,
    EDGES,
    NODE_MAP,
    getLocalizedNodeName,
    getEdge,
    getNeighbors,
    computePathMetrics,
    findCandidateRoutes,
    findNearestNode,
    buildTurnByTurnSteps,
    resolveLocationFromText,
    parseOriginAndDestination
  };
})(window);
