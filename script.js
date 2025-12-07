console.log("🚀 ERA5 Maroc - Version Structure Corrigée");

// -------------------------------
// VARIABLES GLOBALES
// -------------------------------
let regionsData = null;
let pointsData = null;
let oceanData = null;
let currentMonth = 1;
let currentVariable = 't2m';
const tooltip = document.getElementById("tooltip");

// -------------------------------
// INITIALISATION MAPLIBRE
// -------------------------------
const map = new maplibregl.Map({
    container: 'map',
    style: {
        version: 8,
        sources: {
            osm: {
                type: 'raster',
                tiles: ['https://a.tile.openstreetmap.org/{z}/{x}/{y}.png'],
                tileSize: 256
            }
        },
        layers: [{ 
            id: 'osm', 
            type: 'raster', 
            source: 'osm' 
        }]
    },
    center: [-6, 31.5],
    zoom: 5
});

// -------------------------------
// FONCTIONS CORRIGÉES AVEC BONS CHAMPS
// -------------------------------

// Lecture CORRECTE des valeurs selon votre structure
function getRegionValue(feature, month, variable, statType = 'moyenne') {
    const monthKey = `m${String(month).padStart(2, '0')}`;
    
    let fieldName;
    switch(statType) {
        case 'moyenne':
            fieldName = `${variable}_${monthKey}`;
            break;
        case 'minimum':
            fieldName = `${variable}_min_${monthKey}`;
            break;
        case 'maximum':
            fieldName = `${variable}_max_${monthKey}`;
            break;
        default:
            fieldName = `${variable}_${monthKey}`;
    }
    
    const value = feature.properties[fieldName];
    
    if (value === null || value === undefined || value === 'NaN' || isNaN(value)) {
        return null;
    }
    
    return Number(value);
}

// Lecture des points
function getPointValue(point, month, variable) {
    const monthKey = `m${String(month).padStart(2, '0')}`;
    const fieldName = `${variable}_${monthKey}`;
    
    const value = point.properties[fieldName];
    
    if (value === null || value === undefined || value === 'NaN' || isNaN(value)) {
        return null;
    }
    
    return Number(value);
}

// Obtenir TOUTES les valeurs mensuelles d'un point
function getAllMonthlyValues(point, variable) {
    const values = {};
    for (let month = 1; month <= 12; month++) {
        const monthKey = `m${String(month).padStart(2, '0')}`;
        const fieldName = `${variable}_${monthKey}`;
        const value = point.properties[fieldName];
        
        if (value !== null && value !== undefined && value !== 'NaN' && !isNaN(value)) {
            values[month] = Number(value);
        } else {
            values[month] = null;
        }
    }
    return values;
}

// Dégradé de couleurs réaliste pour température
function getColor(val, variable = 't2m') {
    if (val === null || isNaN(val)) {
        return [200, 200, 200, 120];
    }
    
    let r, g, b;
    
    if (variable === 't2m') {
        // Échelle réaliste pour le Maroc
        if (val < 5) {
            // Très froid: Bleu profond
            r = 0; g = 100; b = 255;
        } else if (val < 10) {
            // Froid: Bleu clair
            const ratio = (val - 5) / 5;
            r = 0; g = 150 + Math.floor(50 * ratio); b = 255;
        } else if (val < 15) {
            // Frais: Cyan
            const ratio = (val - 10) / 5;
            r = 0; g = 200 + Math.floor(55 * ratio); b = 255 - Math.floor(100 * ratio);
        } else if (val < 20) {
            // Doux: Vert
            const ratio = (val - 15) / 5;
            r = 0; g = 255; b = 155 - Math.floor(155 * ratio);
        } else if (val < 25) {
            // Agréable: Jaune vert
            const ratio = (val - 20) / 5;
            r = 128 + Math.floor(127 * ratio); g = 255; b = 0;
        } else if (val < 30) {
            // Chaud: Jaune
            const ratio = (val - 25) / 5;
            r = 255; g = 255 - Math.floor(55 * ratio); b = 0;
        } else if (val < 35) {
            // Très chaud: Orange
            const ratio = (val - 30) / 5;
            r = 255; g = 200 - Math.floor(100 * ratio); b = 0;
        } else {
            // Extrême: Rouge
            r = 255; g = 0; b = 0;
        }
    } else {
        // Échelle pour température mer
        if (val < 15) {
            // Froid: Bleu marine
            r = 0; g = 51; b = 102;
        } else if (val < 18) {
            // Frais: Bleu
            const ratio = (val - 15) / 3;
            r = 0; g = 102 + Math.floor(51 * ratio); b = 153 + Math.floor(51 * ratio);
        } else if (val < 21) {
            // Tempéré: Bleu clair
            const ratio = (val - 18) / 3;
            r = 51; g = 153 + Math.floor(25 * ratio); b = 204 + Math.floor(51 * ratio);
        } else if (val < 24) {
            // Chaud: Turquoise
            const ratio = (val - 21) / 3;
            r = 0; g = 204; b = 204 - Math.floor(54 * ratio);
        } else {
            // Très chaud: Vert mer
            r = 0; g = 204; b = 150;
        }
    }
    
    return [r, g, b, 180];
}

// Obtenir l'icône de température
function getTemperatureIcon(temp) {
    if (temp === null) return '❓';
    if (temp < 0) return '🧊';
    if (temp < 10) return '❄️';
    if (temp < 15) return '🌊';
    if (temp < 20) return '🌤️';
    if (temp < 25) return '☀️';
    if (temp < 30) return '🔥';
    return '💀';
}

// Afficher les détails complets d'un point au clic
function showPointDetails(point, variable, clickEvent) {
    const p = point.properties;
    const valeurActuelle = getPointValue(point, currentMonth, variable);
    const toutesValeurs = getAllMonthlyValues(point, variable);
    
    const moisNoms = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 
                     'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    
    // Calcul des statistiques
    const valeursValides = Object.values(toutesValeurs).filter(v => v !== null);
    const moyenneAnnuelle = valeursValides.length > 0 ? 
        valeursValides.reduce((a, b) => a + b, 0) / valeursValides.length : null;
    const minAnnuel = valeursValides.length > 0 ? Math.min(...valeursValides) : null;
    const maxAnnuel = valeursValides.length > 0 ? Math.max(...valeursValides) : null;
    
    // Création du tableau des valeurs mensuelles
    let tableauMensuel = '<div class="monthly-table">';
    tableauMensuel += '<table>';
    tableauMensuel += '<tr><th>Mois</th><th>Valeur</th><th>Indicateur</th></tr>';
    
    for (let month = 1; month <= 12; month++) {
        const valeur = toutesValeurs[month];
        const isCurrentMonth = month === currentMonth;
        const tempIcon = valeur !== null ? getTemperatureIcon(valeur) : '❓';
        
        tableauMensuel += `<tr class="${isCurrentMonth ? 'current-month' : ''}">
            <td style="padding: 6px 8px;">${moisNoms[month-1]}${isCurrentMonth ? ' ★' : ''}</td>
            <td style="padding: 6px 8px; text-align: right; font-weight: ${isCurrentMonth ? 'bold' : 'normal'}">
                ${valeur !== null ? valeur.toFixed(1) + ' °C' : 'N/A'}
            </td>
            <td style="padding: 6px 8px; text-align: center;">${tempIcon}</td>
        </tr>`;
    }
    tableauMensuel += '</table></div>';
    
    tooltip.style.display = 'block';
    tooltip.style.left = (clickEvent.x + 15) + 'px';
    tooltip.style.top = (clickEvent.y + 15) + 'px';
    tooltip.style.zIndex = '1002';
    tooltip.style.maxWidth = '400px';
    
    tooltip.innerHTML = `
        <div style="border-bottom: 2px solid; border-image: linear-gradient(90deg, #3498db, #2ecc71) 1; padding-bottom: 10px; margin-bottom: 10px;">
            <b style="font-size: 16px; color: #2c3e50;">${p.point_id || 'Point d\'échantillonnage'}</b>
            <br>
            <small style="color: #7f8c8d;">
                <i class="fas fa-map-marker-alt"></i> ${p.region || 'Région non spécifiée'}
                ${valeurActuelle !== null ? ` • ${getTemperatureIcon(valeurActuelle)}` : ''}
            </small>
        </div>
        
        <div style="margin-bottom: 12px; background: linear-gradient(135deg, #f8f9fa, #e8f4fc); padding: 12px; border-radius: 8px;">
            <div style="font-size: 14px; margin-bottom: 8px;">
                <strong>${variable.toUpperCase()} - ${moisNoms[currentMonth-1]}:</strong> 
                ${valeurActuelle !== null ? 
                    `<span style="color: #e74c3c; font-weight: bold; font-size: 16px;">${valeurActuelle.toFixed(1)} °C</span>` 
                    : '<span style="color: #95a5a6;">Donnée non disponible</span>'
                }
            </div>
            <div class="coordinates" style="font-size: 11px; color: #95a5a6; font-family: 'Courier New', monospace;">
                <i class="fas fa-crosshairs"></i> ${p.longitude?.toFixed(4)}°, ${p.latitude?.toFixed(4)}°
            </div>
        </div>
        
        <div style="background: linear-gradient(135deg, #34495e, #2c3e50); color: white; padding: 10px; border-radius: 8px; margin-bottom: 12px;">
            <div style="font-size: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
                <div><i class="fas fa-chart-line"></i> Moyenne annuelle:</div>
                <div style="text-align: right; font-weight: bold; color: #3498db">
                    ${moyenneAnnuelle !== null ? moyenneAnnuelle.toFixed(1) + ' °C' : 'N/A'}
                </div>
                <div><i class="fas fa-arrow-down"></i> Minimum annuel:</div>
                <div style="text-align: right; color: #2ecc71">
                    ${minAnnuel !== null ? minAnnuel.toFixed(1) + ' °C' : 'N/A'}
                </div>
                <div><i class="fas fa-arrow-up"></i> Maximum annuel:</div>
                <div style="text-align: right; color: #e74c3c">
                    ${maxAnnuel !== null ? maxAnnuel.toFixed(1) + ' °C' : 'N/A'}
                </div>
            </div>
        </div>
        
        <div style="font-size: 12px; color: #34495e; margin-bottom: 8px; font-weight: 600;">
            <i class="fas fa-calendar-alt"></i> Évolution mensuelle:
        </div>
        ${tableauMensuel}
        
        <div style="margin-top: 10px; font-size: 10px; color: #95a5a6; text-align: center; padding: 8px; background: #f8f9fa; border-radius: 5px;">
            <i class="fas fa-info-circle"></i> ★ Mois actuellement sélectionné • Données ERA5 2023
        </div>
    `;
}

// -------------------------------
// COUCHES DECK.GL
// -------------------------------

function createRegionsLayer() {
    if (!regionsData) return null;
    
    return new deck.GeoJsonLayer({
        id: 'regions-layer',
        data: regionsData,
        stroked: true,
        filled: true,
        lineWidthMinPixels: 1,
        getLineColor: [0, 0, 0, 100],
        getLineWidth: 1,
        pickable: true,
        autoHighlight: true,
        highlightColor: [255, 255, 0, 100],
        opacity: 0.7,

        getFillColor: f => 
            getColor(
                getRegionValue(f, currentMonth, currentVariable, 'moyenne'),
                currentVariable
            ),

        onHover: info => {
            if (info.object && info.object.properties) {
                const p = info.object.properties;
                const moyenne = getRegionValue(info.object, currentMonth, currentVariable, 'moyenne');
                const minimum = getRegionValue(info.object, currentMonth, currentVariable, 'minimum');
                const maximum = getRegionValue(info.object, currentMonth, currentVariable, 'maximum');
                
                const moisNoms = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 
                                'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

                tooltip.style.display = 'block';
                tooltip.style.left = (info.x + 10) + 'px';
                tooltip.style.top = (info.y + 10) + 'px';
                tooltip.style.zIndex = '1001';

                tooltip.innerHTML = `
                    <div style="border-bottom: 2px solid #3498db; padding-bottom: 8px; margin-bottom: 8px;">
                        <b style="font-size: 14px; color: #2c3e50;">${p.nom_region}</b>
                        <br>
                        <small style="color: #7f8c8d;">${currentVariable.toUpperCase()} - ${moisNoms[currentMonth-1]}</small>
                    </div>
                    <div style="font-size: 12px; line-height: 1.5;">
                        <div>🌡️ Moyenne: <strong>${moyenne !== null ? moyenne.toFixed(1) + ' °C' : 'N/A'}</strong></div>
                        <div>🔵 Minimum: <strong style="color: #3498db">${minimum !== null ? minimum.toFixed(1) + ' °C' : 'N/A'}</strong></div>
                        <div>🔴 Maximum: <strong style="color: #e74c3c">${maximum !== null ? maximum.toFixed(1) + ' °C' : 'N/A'}</strong></div>
                    </div>
                    <div style="margin-top: 8px; font-size: 10px; color: #95a5a6;">
                        <i class="fas fa-mouse-pointer"></i> Cliquez sur les points pour plus de détails
                    </div>
                `;
            } else {
                tooltip.style.display = 'none';
            }
        }
    });
}

function createPointsLayer() {
    if (!pointsData) return null;
    
    return new deck.GeoJsonLayer({
        id: 'points-layer',
        data: pointsData,
        filled: true,
        pointRadiusMinPixels: 5,
        pointRadiusMaxPixels: 10,
        getPointRadius: 6,
        getFillColor: point => 
            getColor(
                getPointValue(point, currentMonth, currentVariable),
                currentVariable
            ),
        getLineColor: [255, 255, 255],
        getLineWidth: 2,
        pickable: true,
        autoHighlight: true,
        highlightColor: [255, 255, 0, 200],

        onHover: info => {
            if (info.object && info.object.properties) {
                const p = info.object.properties;
                const valeur = getPointValue(info.object, currentMonth, currentVariable);
                
                tooltip.style.display = 'block';
                tooltip.style.left = (info.x + 10) + 'px';
                tooltip.style.top = (info.y + 10) + 'px';
                tooltip.style.zIndex = '1001';

                tooltip.innerHTML = `
                    <div style="border-bottom: 2px solid #e67e22; padding-bottom: 6px; margin-bottom: 6px;">
                        <b style="font-size: 13px; color: #2c3e50;">${p.point_id || 'Point terrestre'}</b>
                        <br>
                        <small style="color: #7f8c8d;">${p.region || ''}</small>
                    </div>
                    <div style="font-size: 12px;">
                        ${currentVariable.toUpperCase()}: <strong>${valeur !== null ? valeur.toFixed(1) + ' °C' : 'N/A'}</strong>
                        ${valeur !== null ? getTemperatureIcon(valeur) : ''}
                    </div>
                    <div class="coordinates" style="font-size: 10px; color: #95a5a6; margin-top: 4px;">
                        📍 ${p.longitude?.toFixed(4)}, ${p.latitude?.toFixed(4)}
                    </div>
                    <div style="margin-top: 6px; font-size: 10px; color: #3498db;">
                        <i class="fas fa-mouse-pointer"></i> Cliquez pour les détails complets
                    </div>
                `;
            } else {
                tooltip.style.display = 'none';
            }
        },

        onClick: (info, event) => {
            if (info.object && info.object.properties) {
                showPointDetails(info.object, currentVariable, {
                    x: event.srcEvent.clientX,
                    y: event.srcEvent.clientY
                });
            }
        }
    });
}

function createOceanPointsLayer() {
    if (!oceanData) return null;
    
    return new deck.GeoJsonLayer({
        id: 'ocean-points-layer',
        data: oceanData,
        filled: true,
        pointRadiusMinPixels: 6,
        pointRadiusMaxPixels: 12,
        getPointRadius: 7,
        getFillColor: point => 
            getColor(
                getPointValue(point, currentMonth, currentVariable),
                currentVariable
            ),
        getLineColor: [255, 255, 255],
        getLineWidth: 2,
        pickable: true,
        autoHighlight: true,
        highlightColor: [255, 255, 0, 200],

        onHover: info => {
            if (info.object && info.object.properties) {
                const p = info.object.properties;
                const valeur = getPointValue(info.object, currentMonth, currentVariable);
                
                tooltip.style.display = 'block';
                tooltip.style.left = (info.x + 10) + 'px';
                tooltip.style.top = (info.y + 10) + 'px';
                tooltip.style.zIndex = '1001';

                tooltip.innerHTML = `
                    <div style="border-bottom: 2px solid #3498db; padding-bottom: 6px; margin-bottom: 6px;">
                        <b style="font-size: 13px; color: #2c3e50;">${p.point_id || 'Point océanique'}</b>
                        <br>
                        <small style="color: #7f8c8d;">Station maritime</small>
                    </div>
                    <div style="font-size: 12px;">
                        ${currentVariable.toUpperCase()}: <strong>${valeur !== null ? valeur.toFixed(1) + ' °C' : 'N/A'}</strong>
                        ${valeur !== null ? '🌊' : ''}
                    </div>
                    <div class="coordinates" style="font-size: 10px; color: #95a5a6; margin-top: 4px;">
                        📍 ${p.longitude?.toFixed(4)}, ${p.latitude?.toFixed(4)}
                    </div>
                    <div style="margin-top: 6px; font-size: 10px; color: #3498db;">
                        <i class="fas fa-mouse-pointer"></i> Cliquez pour les détails complets
                    </div>
                `;
            } else {
                tooltip.style.display = 'none';
            }
        },

        onClick: (info, event) => {
            if (info.object && info.object.properties) {
                showPointDetails(info.object, currentVariable, {
                    x: event.srcEvent.clientX,
                    y: event.srcEvent.clientY
                });
            }
        }
    });
}

function createTextLayer() {
    if (!regionsData) return null;
    
    const textData = regionsData.features.map(f => {
        try {
            const centroid = turf.centroid(f);
            return {
                position: centroid.geometry.coordinates,
                name: f.properties.nom_region
            };
        } catch (e) {
            return null;
        }
    }).filter(Boolean);

    return new deck.TextLayer({
        id: 'text-layer',
        data: textData,
        getPosition: d => d.position,
        getText: d => d.name,
        getSize: 14,
        getColor: [255, 255, 255, 220],
        getTextAnchor: 'middle',
        getAlignmentBaseline: 'center',
        fontFamily: 'Arial, sans-serif',
        getBackgroundColor: [0, 0, 0, 150],
        getBorderColor: [255, 255, 255, 200],
        getBorderWidth: 1,
        backgroundPadding: [5, 4]
    });
}

function updateAllLayers() {
    const layers = [];
    
    const regionsLayer = createRegionsLayer();
    if (regionsLayer) layers.push(regionsLayer);
    
    const pointsLayer = createPointsLayer();
    if (pointsLayer) layers.push(pointsLayer);
    
    const oceanLayer = createOceanPointsLayer();
    if (oceanLayer) layers.push(oceanLayer);
    
    const textLayer = createTextLayer();
    if (textLayer) layers.push(textLayer);
    
    deckOverlay.setProps({ layers });
    updateColorBar();
}

function updateColorBar() {
    const colorBar = document.getElementById('color-bar');
    const colorBarTitle = document.getElementById('color-bar-title');
    const temperatureGradient = document.getElementById('temperature-gradient');
    
    const variableName = currentVariable === 't2m' ? 
        '🌡️ Température Air à 2m (T2M)' : 
        '🌊 Température Surface Mer (SST)';
    
    let gradientStyle, minTemp, maxTemp;
    
    if (currentVariable === 't2m') {
        gradientStyle = 'linear-gradient(90deg, #0066cc, #00ccff, #00ff99, #ffff00, #ff9900, #ff3300)';
        minTemp = '❄️ 0°C'; 
        maxTemp = '🔥 40°C';
    } else {
        gradientStyle = 'linear-gradient(90deg, #003366, #0066cc, #00ccff, #00ffcc)';
        minTemp = '🌊 15°C'; 
        maxTemp = '🔥 25°C';
    }
    
    colorBarTitle.textContent = `${variableName} - Échelle (°C)`;
    temperatureGradient.style.background = gradientStyle;
    
    const gradientLabels = colorBar.querySelector('.color-gradient');
    if (gradientLabels) {
        gradientLabels.innerHTML = `
            <span>${minTemp}</span>
            <div class="gradient" style="background: ${gradientStyle};"></div>
            <span>${maxTemp}</span>
        `;
    }
}

// -------------------------------
// DECK.GL OVERLAY
// -------------------------------
const deckOverlay = new deck.DeckGL({
    container: 'map',
    controller: true,
    layers: [],
    initialViewState: {
        longitude: -6,
        latitude: 31.5,
        zoom: 5,
        pitch: 0,
        bearing: 0
    }
});

deckOverlay.setProps({
    onViewStateChange: ({ viewState }) => {
        map.jumpTo({
            center: [viewState.longitude, viewState.latitude],
            zoom: viewState.zoom,
            bearing: viewState.bearing || 0,
            pitch: viewState.pitch || 0
        });
    }
});

// -------------------------------
// CHARGEMENT DES DONNÉES
// -------------------------------
function loadGeoJSON(url) {
    return fetch(url)
        .then(response => {
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            return response.text();
        })
        .then(text => {
            const cleanedText = text
                .replace(/: NaN/g, ': null')
                .replace(/:"NaN"/g, ':null')
                .replace(/:\s*NaN\s*([,}])/g, ':null$1');
            
            try {
                return JSON.parse(cleanedText);
            } catch (parseError) {
                console.error(`❌ Erreur parsing JSON pour ${url}:`, parseError);
                return null;
            }
        })
        .catch(error => {
            console.error(`❌ Erreur chargement ${url}:`, error);
            return null;
        });
}

// Chargement de toutes les données
Promise.all([
    loadGeoJSON('regions_maroc_era5_complet.geojson'),
    loadGeoJSON('points_echantillons_era5_cotier.geojson'),
    loadGeoJSON('points_oceaniques_era5.geojson')
]).then(([regions, points, ocean]) => {
    console.log('✅ Données chargées:');
    console.log(`   📊 Régions: ${regions ? regions.features.length : 0}`);
    console.log(`   📍 Points: ${points ? points.features.length : 0}`);
    console.log(`   🌊 Points océaniques: ${ocean ? ocean.features.length : 0}`);
    
    regionsData = regions;
    pointsData = points;
    oceanData = ocean;
    
    updateAllLayers();
});

// -------------------------------
// GESTIONNAIRES D'ÉVÉNEMENTS
// -------------------------------
document.getElementById('month-select').addEventListener('change', e => {
    currentMonth = parseInt(e.target.value);
    console.log(`📅 Mois changé: ${currentMonth}`);
    updateAllLayers();
});

document.getElementById('variable-select').addEventListener('change', e => {
    currentVariable = e.target.value;
    console.log(`🔧 Variable changée: ${currentVariable}`);
    updateAllLayers();
});

// Cacher le tooltip
map.getCanvas().addEventListener('mouseout', () => {
    tooltip.style.display = 'none';
});

// Fermer le tooltip détaillé en cliquant ailleurs
document.addEventListener('click', (e) => {
    if (tooltip && !tooltip.contains(e.target)) {
        tooltip.style.display = 'none';
    }
});

// -------------------------------
// DÉMARRAGE
// -------------------------------
map.on('load', () => {
    console.log('🗺️ Carte MapLibre prête');
    updateColorBar();
});