/* ==========================================================================
   RailQ Interactive Station Map SVG Component
   Renders Vijayawada Central Railway Station layout, platforms, facilities,
   highlighted route, user marker, directional arrow, and progress indicator.
   ========================================================================== */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function renderStationMap(containerEl, options = {}) {
    if (!containerEl) return;
    const {
      userNodeId = 'main_entrance',
      destNodeId = null,
      routeNodeIds = [],
      activeStepIndex = 0,
      selectedNodeId = null,
      onNodeClick = null
    } = options;

    const { NODES, EDGES, NODE_MAP } = global.RailQStation;

    const routeEdges = new Set();
    for (let i = 0; i < routeNodeIds.length - 1; i++) {
      routeEdges.add([routeNodeIds[i], routeNodeIds[i + 1]].sort().join('|'));
    }

    const userNode = NODE_MAP[userNodeId] || NODE_MAP.main_entrance;
    const destNode = destNodeId ? NODE_MAP[destNodeId] : null;

    // Determine arrow direction toward next waypoint on active route
    let arrowAngleDeg = 0;
    let hasArrow = false;
    if (routeNodeIds.length > 1) {
      const userPosIdx = routeNodeIds.indexOf(userNodeId);
      const nextTargetId =
        userPosIdx >= 0 && userPosIdx < routeNodeIds.length - 1
          ? routeNodeIds[userPosIdx + 1]
          : routeNodeIds[Math.min(activeStepIndex + 1, routeNodeIds.length - 1)];
      const nextNode = NODE_MAP[nextTargetId];
      if (nextNode && nextNode.id !== userNode.id) {
        arrowAngleDeg = (Math.atan2(nextNode.y - userNode.y, nextNode.x - userNode.x) * 180) / Math.PI;
        hasArrow = true;
      }
    }

    const edgesMarkup = EDGES.map((e) => {
      const a = NODE_MAP[e.from];
      const b = NODE_MAP[e.to];
      const key = [e.from, e.to].sort().join('|');
      const isHighlighted = routeEdges.has(key);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      return `
        <g>
          <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
            class="map-edge ${isHighlighted ? 'highlighted' : ''}" />
          ${
            isHighlighted
              ? `<rect x="${midX - 18}" y="${midY - 10}" width="36" height="19" rx="6" fill="#3E291F" opacity="0.92"></rect>
                 <text x="${midX}" y="${midY + 3}" text-anchor="middle" fill="#FFF9F0" font-size="10" font-weight="700">${e.distance}m</text>`
              : ''
          }
        </g>
      `;
    }).join('');

    const nodesMarkup = NODES.map((node) => {
      const isSelected = node.id === selectedNodeId;
      const isDest = node.id === destNodeId;
      const isOnRoute = routeNodeIds.includes(node.id);
      const isUserHere = node.id === userNodeId;

      let fill = '#FFF9F0';
      let stroke = '#493323';
      let textColor = '#493323';
      let badgeText = '';

      if (node.type === 'platform') {
        fill = isDest ? '#E98232' : '#3E291F';
        stroke = isDest ? '#FFF9F0' : '#E98232';
        textColor = '#FFF9F0';
        badgeText = 'PF';
      } else if (node.type === 'transit') {
        fill = '#F4D8BE';
        stroke = '#B86220';
      } else if (node.type === 'entrance') {
        fill = '#E8F2EE';
        stroke = '#2E7D5B';
      }

      if (isDest && node.type !== 'platform') {
        fill = '#E98232';
        textColor = '#FFFFFF';
        stroke = '#3E291F';
      }

      const shape =
        node.type === 'platform'
          ? `<rect class="node-shape" x="${node.x - 42}" y="${node.y - 20}" width="84" height="40" rx="9" fill="${fill}" stroke="${stroke}" stroke-width="${isOnRoute ? 3 : 2}"></rect>`
          : node.type === 'transit'
          ? `<polygon class="node-shape" points="${node.x},${node.y - 24} ${node.x + 36},${node.y} ${node.x},${node.y + 24} ${node.x - 36},${node.y}" fill="${fill}" stroke="${stroke}" stroke-width="${isOnRoute ? 3 : 2}"></polygon>`
          : `<rect class="node-shape" x="${node.x - 46}" y="${node.y - 19}" width="92" height="38" rx="19" fill="${fill}" stroke="${stroke}" stroke-width="${isOnRoute ? 3 : 2}"></rect>`;

      return `
        <g class="map-node ${isSelected ? 'selected' : ''}" data-node-id="${node.id}" role="button" tabindex="0" aria-label="${node.name}, ${node.zone}">
          ${shape}
          <text x="${node.x}" y="${node.y + 4}" text-anchor="middle" fill="${textColor}" font-size="11.5" font-weight="700">${node.shortName}</text>
          ${
            isDest
              ? `<g transform="translate(${node.x + 34}, ${node.y - 26})">
                   <circle r="11" fill="#E98232" stroke="#FFF9F0" stroke-width="2"></circle>
                   <text y="3.5" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="800">★</text>
                 </g>`
              : ''
          }
          ${
            isUserHere
              ? `<g transform="translate(${node.x}, ${node.y - 31})">
                   <rect x="-42" y="-12" width="84" height="19" rx="9" fill="#E98232"></rect>
                   <text y="1" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-weight="800">YOU ARE HERE</text>
                 </g>`
              : ''
          }
        </g>
      `;
    }).join('');

    const userMarkerMarkup = `
      <g transform="translate(${userNode.x}, ${userNode.y})" pointer-events="none">
        <circle class="user-pulse-ring" r="18"></circle>
        <circle r="9" fill="#E98232" stroke="#FFF9F0" stroke-width="2.5"></circle>
        ${
          hasArrow
            ? `<g transform="rotate(${arrowAngleDeg})">
                 <path d="M 14 0 L 28 0 M 23 -5 L 29 0 L 23 5" stroke="#E98232" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"></path>
               </g>`
            : ''
        }
      </g>
    `;

    // Progress percentage badge inside map header overlay
    let progressLabel = 'Select a route to start navigation';
    if (routeNodeIds.length > 1 && destNode) {
      const idx = Math.max(0, routeNodeIds.indexOf(userNodeId));
      const pct = Math.round((idx / (routeNodeIds.length - 1)) * 100);
      progressLabel = `Route to ${destNode.name} • Progress ${pct}%`;
    }

    containerEl.innerHTML = `
      <svg class="station-map-svg" viewBox="0 0 1000 600" role="img" aria-label="Vijayawada Central Railway Station Interactive Map">
        <defs>
          <pattern id="railGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(73,51,35,0.06)" stroke-width="1"/>
          </pattern>
        </defs>

        <!-- Background & Concourse Zones -->
        <rect width="1000" height="600" fill="url(#railGrid)"></rect>
        <rect x="45" y="75" width="320" height="460" rx="22" fill="rgba(255,249,240,0.72)" stroke="#DFCEB9" stroke-width="1.5"></rect>
        <text x="65" y="102" fill="#7F6755" font-size="11" font-weight="700" letter-spacing="1.2">MAIN CONCOURSE &amp; FACILITIES</text>

        <rect x="382" y="170" width="88" height="305" rx="18" fill="rgba(233,130,50,0.08)" stroke="rgba(233,130,50,0.35)" stroke-dasharray="6 4"></rect>
        <text x="426" y="192" text-anchor="middle" fill="#B86220" font-size="10" font-weight="700">FOB ACCESS</text>

        <!-- Railway Tracks Background -->
        <g opacity="0.22">
          <line x1="500" y1="120" x2="965" y2="120" stroke="#493323" stroke-width="6" stroke-dasharray="10 6"></line>
          <line x1="500" y1="220" x2="965" y2="220" stroke="#493323" stroke-width="6" stroke-dasharray="10 6"></line>
          <line x1="500" y1="320" x2="965" y2="320" stroke="#493323" stroke-width="6" stroke-dasharray="10 6"></line>
          <line x1="500" y1="415" x2="965" y2="415" stroke="#493323" stroke-width="6" stroke-dasharray="10 6"></line>
          <line x1="500" y1="510" x2="965" y2="510" stroke="#493323" stroke-width="6" stroke-dasharray="10 6"></line>
        </g>

        <!-- Map Status Strip -->
        <rect x="20" y="16" width="960" height="36" rx="10" fill="#3E291F"></rect>
        <text x="38" y="39" fill="#FFF9F0" font-size="12.5" font-weight="700">Vijayawada Central Station Map</text>
        <text x="962" y="39" text-anchor="end" fill="#F8C291" font-size="11.5" font-weight="600">${progressLabel}</text>

        <!-- Connecting Corridors -->
        ${edgesMarkup}

        <!-- Station Nodes -->
        ${nodesMarkup}

        <!-- User Position & Direction Arrow -->
        ${userMarkerMarkup}
      </svg>
      <div class="map-legend">
        <span class="legend-item"><span class="legend-dot" style="background:#3E291F;border:1.5px solid #E98232"></span> Platforms (1–5)</span>
        <span class="legend-item"><span class="legend-dot" style="background:#FFF9F0;border:1.5px solid #493323"></span> Facilities</span>
        <span class="legend-item"><span class="legend-dot" style="background:#F4D8BE;border:1.5px solid #B86220"></span> Lift / Escalator</span>
        <span class="legend-item"><span class="legend-dot" style="background:#E8F2EE;border:1.5px solid #2E7D5B"></span> Entrance / Exit</span>
        <span class="legend-item"><span class="legend-dot" style="background:#E98232;border-radius:50%"></span> User Position &amp; Route</span>
      </div>
    `;

    if (typeof onNodeClick === 'function') {
      containerEl.querySelectorAll('.map-node').forEach((el) => {
        el.addEventListener('click', () => onNodeClick(el.getAttribute('data-node-id')));
        el.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            onNodeClick(el.getAttribute('data-node-id'));
          }
        });
      });
    }
  }

  global.RailQMap = { renderStationMap };
})(window);
