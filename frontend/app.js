/**
 * CrimeShield Pune — Main Application Script v2.0
 * Handles: Leaflet maps, Chart.js dashboards, API integration, simulation,
 *          SOS/emergency page, AI model info, prediction history
 */

const API_BASE = "http://localhost:8000";

// ─── Area data (lat/lon for map markers) ─────────────────────────────────────
const AREA_COORDS = {
    "Koregaon Park": [18.5362, 73.8943],
    "Hadapsar": [18.5018, 73.9260],
    "Kothrud": [18.5074, 73.8077],
    "Shivajinagar": [18.5308, 73.8474],
    "Yerawada": [18.5523, 73.8985],
    "Wakad": [18.5990, 73.7614],
    "Hinjewadi": [18.5912, 73.7380],
    "Pimpri": [18.6298, 73.7997],
    "Chinchwad": [18.6435, 73.7998],
    "Aundh": [18.5601, 73.8076],
    "Deccan": [18.5170, 73.8413],
    "Swargate": [18.4994, 73.8560],
    "Katraj": [18.4570, 73.8567],
    "Kondhwa": [18.4631, 73.8922],
    "Baner": [18.5590, 73.7868],
};

// ─── State ────────────────────────────────────────────────────────────────────
let predictMap = null;
let heatmapMap = null;
let heatLayer = null;
let simInterval = null;
let simRunning = false;
let simHour = 0;
let resultMarker = null;
let charts = {};
let lastResult = null;
let policeStationsData = [];
let psMarkersPredict = [];
let psMarkersHeatmap = [];
let psVisiblePredict = false;
let psVisibleHeatmap = false;

// ─── Live Clock ────────────────────────────────────────────────────────────────
function updateClock() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, "0");
    const m = String(now.getMinutes()).padStart(2, "0");
    const s = String(now.getSeconds()).padStart(2, "0");
    const el = document.getElementById("live-clock");
    if (el) el.textContent = `${h}:${m}:${s}`;
}
setInterval(updateClock, 1000);
updateClock();

// ─── Area select → update map ─────────────────────────────────────────────────
document.getElementById("area-select").addEventListener("change", function () {
    const area = this.value;
    if (area && AREA_COORDS[area] && predictMap) {
        predictMap.setView(AREA_COORDS[area], 14, { animate: true, duration: 0.8 });
    }
});

// ─── Hour slider sync ─────────────────────────────────────────────────────────
function syncHour(v) {
    document.getElementById("hour-input").value = v;
    document.getElementById("hour-label").textContent = `${String(v).padStart(2, "0")}:00`;
}
document.getElementById("hour-input").addEventListener("input", function () {
    document.getElementById("hour-slider").value = this.value;
    syncHour(this.value);
});

// ─── Keyboard shortcut (Enter to predict) ────────────────────────────────────
document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && document.getElementById("page-predict").classList.contains("active")) {
        if (document.activeElement.tagName !== "BUTTON") runPrediction();
    }
});

// ─── TAB NAVIGATION ──────────────────────────────────────────────────────────
function showTab(name) {
    document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    document.getElementById("page-" + name).classList.add("active");
    document.getElementById("tab-" + name).classList.add("active");

    if (name === "predict" && !predictMap) initPredictMap();
    if (name === "dashboard" && !charts.area) initDashboard();
    if (name === "map" && !heatmapMap) initHeatmap();
    if (name === "sos") initSOS();
    if (name === "about") initAbout();
}

// ═══ PREDICT MAP ══════════════════════════════════════════════════════════════
function initPredictMap() {
    predictMap = L.map("predict-map", { zoomControl: true }).setView([18.5204, 73.8567], 12);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: "© OpenStreetMap © CartoDB",
        maxZoom: 19
    }).addTo(predictMap);

    // Add area markers
    Object.entries(AREA_COORDS).forEach(([area, coords]) => {
        const marker = L.circleMarker(coords, {
            radius: 7, fillColor: "#3b82f6", color: "#1d4ed8", weight: 2,
            fillOpacity: 0.6, opacity: 1
        }).addTo(predictMap);
        marker.bindPopup(`<b style="color:#60a5fa;font-family:Inter">${area}</b><br><small style="color:#94a3b8">Click 'Analyze Risk' to predict</small>`);
        marker.on("click", () => {
            document.getElementById("area-select").value = area;
            predictMap.setView(coords, 14, { animate: true, duration: 0.6 });
        });
    });

    // Load police stations
    loadPoliceStations();
}

function resetMapView() {
    if (predictMap) predictMap.setView([18.5204, 73.8567], 12, { animate: true });
}

async function loadPoliceStations() {
    try {
        const resp = await fetch(`${API_BASE}/police-stations`);
        const data = await resp.json();
        policeStationsData = data.stations;
    } catch {
        policeStationsData = [];
    }
}

function showPoliceStations() {
    const btn = document.getElementById("ps-toggle");
    if (!predictMap) return;
    if (psVisiblePredict) {
        psMarkersPredict.forEach(m => m.remove());
        psMarkersPredict = [];
        psVisiblePredict = false;
        btn.classList.remove("active");
    } else {
        policeStationsData.forEach(st => {
            const m = L.circleMarker([st.lat, st.lon], {
                radius: 6, fillColor: "#3b82f6", color: "white", weight: 1.5,
                fillOpacity: 0.9, opacity: 1
            }).addTo(predictMap);
            m.bindPopup(`
              <div style="font-family:Inter,sans-serif;color:#e2e8f0;min-width:180px">
                <b style="color:#60a5fa;font-size:13px">🚔 ${st.name}</b><br>
                <span style="color:#94a3b8;font-size:11px">Area: ${st.area}</span><br>
                <span style="color:#22c55e;font-size:12px;font-weight:700">${st.phone}</span>
              </div>`);
            psMarkersPredict.push(m);
        });
        psVisiblePredict = true;
        btn.classList.add("active");
    }
}

// ═══ PREDICTION ═══════════════════════════════════════════════════════════════
async function runPrediction(hourOverride = null) {
    const area = document.getElementById("area-select").value;
    if (!area) { alert("Please select an area first."); return; }

    const hour = parseInt(hourOverride ?? document.getElementById("hour-input").value);
    const dow = parseInt(document.getElementById("dow-select").value);
    const month = parseInt(document.getElementById("month-select").value);
    const weather = document.getElementById("weather-select").value;
    const crimeType = document.getElementById("crime-type-select").value;
    const coords = AREA_COORDS[area] || [18.5204, 73.8567];

    showLoading(true);
    try {
        const resp = await fetch(`${API_BASE}/predict`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                area_name: area, latitude: coords[0], longitude: coords[1],
                hour, day_of_week: dow, month, weather_condition: weather,
                population_density: 12000, top_crime_type: crimeType
            })
        });
        const data = await resp.json();
        lastResult = data;
        displayResult(data);
        updateMapMarker(coords, data.risk_level, area, data.risk_percentage);
        addToLocalHistory({ area_name: area, hour, risk_level: data.risk_level, risk_percentage: data.risk_percentage, top_crime_type: data.top_crime_type });
    } catch (e) {
        console.error("API Error:", e);
        displayDemoResult(area, hour, dow);
    } finally {
        showLoading(false);
    }
}

function displayResult(data) {
    const { risk_score, risk_level, risk_percentage, message, recommendations, crime_probabilities, top_crime_type, color } = data;

    document.getElementById("placeholder-msg").style.display = "none";
    document.getElementById("crime-breakdown").style.display = "block";
    document.getElementById("recs-section").style.display = "block";
    document.getElementById("export-section").style.display = "block";

    animateGauge(risk_score, risk_level, risk_percentage);

    const badge = document.getElementById("risk-badge");
    badge.textContent = `${risk_level} RISK`;
    badge.className = `risk-badge ${risk_level}`;

    document.getElementById("risk-message").textContent = message;

    document.getElementById("stat-pct").textContent = `${risk_percentage}%`;
    document.getElementById("stat-pct").style.color = color;
    document.getElementById("stat-crime").textContent = top_crime_type;
    document.getElementById("stat-area").textContent = data.area_name;

    const barsEl = document.getElementById("crime-bars");
    barsEl.innerHTML = "";
    const sorted = Object.entries(crime_probabilities).sort((a, b) => b[1] - a[1]).slice(0, 6);
    sorted.forEach(([type, prob]) => {
        const pct = Math.round(prob * 100);
        barsEl.innerHTML += `
      <div class="crime-bar-row">
        <div class="crime-bar-label"><span>${type}</span><span>${pct}%</span></div>
        <div class="crime-bar-track">
          <div class="crime-bar-fill" style="width:0%" data-target="${pct}%"></div>
        </div>
      </div>`;
    });
    setTimeout(() => {
        document.querySelectorAll(".crime-bar-fill").forEach(el => {
            el.style.width = el.dataset.target;
        });
    }, 50);

    const list = document.getElementById("recs-list");
    list.innerHTML = "";
    const borderColors = { LOW: "#22c55e", MEDIUM: "#f59e0b", HIGH: "#ef4444" };
    const borderColor = borderColors[risk_level] || "#3b82f6";
    recommendations.slice(0, 8).forEach((rec, i) => {
        const li = document.createElement("li");
        li.textContent = rec;
        li.style.borderLeftColor = borderColor;
        li.style.animationDelay = `${i * 0.07}s`;
        list.appendChild(li);
    });
}

function animateGauge(score, level, pct) {
    const arcEl = document.getElementById("needle-arc");
    const valEl = document.getElementById("gauge-val");
    const angle = Math.PI * score;
    const cx = 100, cy = 100, r = 85;
    const ex = cx + r * Math.cos(Math.PI - angle);
    const ey = cy - r * Math.sin(angle);
    const largeArc = score > 0.5 ? 1 : 0;
    const colors = { LOW: "#22c55e", MEDIUM: "#f59e0b", HIGH: "#ef4444" };
    arcEl.setAttribute("d", `M 15 100 A 85 85 0 ${largeArc} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`);
    arcEl.setAttribute("stroke", colors[level] || "#64748b");
    let start = 0;
    const target = Math.round(pct);
    const step = () => {
        if (start < target) { start = Math.min(start + 2, target); }
        valEl.textContent = `${start}%`;
        if (start < target) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

function updateMapMarker(coords, riskLevel, area, pct) {
    if (resultMarker) resultMarker.remove();
    const colors = { LOW: "#22c55e", MEDIUM: "#f59e0b", HIGH: "#ef4444" };
    const color = colors[riskLevel] || "#3b82f6";
    resultMarker = L.circleMarker(coords, {
        radius: 22, fillColor: color, color: "white", weight: 2,
        fillOpacity: 0.35, opacity: 1
    }).addTo(predictMap);
    const inner = L.circleMarker(coords, {
        radius: 9, fillColor: color, color: "white", weight: 2, fillOpacity: 0.9
    }).addTo(predictMap);
    inner.bindPopup(`
    <div style="font-family:Inter,sans-serif;color:#e2e8f0;min-width:175px">
      <b style="color:${color};font-size:14px">${area}</b><br>
      <span style="color:#94a3b8;font-size:12px">Risk: <b style="color:${color}">${riskLevel} (${pct}%)</b></span>
    </div>`).openPopup();
    predictMap.setView(coords, 14, { animate: true, duration: 0.6 });
}

// ─── Prediction History (local) ───────────────────────────────────────────────
let localHistory = [];

function addToLocalHistory(entry) {
    localHistory.unshift({ ...entry, time: new Date().toLocaleTimeString() });
    if (localHistory.length > 15) localHistory = localHistory.slice(0, 15);
    renderHistory();
}

function clearHistory() {
    localHistory = [];
    renderHistory();
}

function renderHistory() {
    const el = document.getElementById("history-list");
    if (localHistory.length === 0) {
        el.innerHTML = '<div class="history-empty">No predictions yet</div>';
        return;
    }
    const colors = { LOW: "#22c55e", MEDIUM: "#f59e0b", HIGH: "#ef4444" };
    el.innerHTML = localHistory.map(h => `
      <div class="history-item" onclick="quickRepredict('${h.area_name}')">
        <div class="history-dot" style="background:${colors[h.risk_level] || '#64748b'}"></div>
        <span class="history-area">${h.area_name}</span>
        <span class="history-risk" style="color:${colors[h.risk_level]}">${h.risk_level}</span>
        <span class="history-time">${h.time}</span>
      </div>`).join("");
}

function quickRepredict(area) {
    document.getElementById("area-select").value = area;
    runPrediction();
}

// ─── Export Report ────────────────────────────────────────────────────────────
function exportReport() {
    if (!lastResult) return;
    const area = document.getElementById("area-select").value;
    const dow = document.getElementById("dow-select");
    const month = document.getElementById("month-select");
    const lines = [
        "=== CRIMESHIELD PUNE — RISK ANALYSIS REPORT ===",
        `Generated: ${new Date().toLocaleString()}`,
        "",
        `Area: ${lastResult.area_name}`,
        `Time: ${String(lastResult.hour).padStart(2,"0")}:00  |  ${dow.options[dow.selectedIndex].text}  |  ${month.options[month.selectedIndex].text}`,
        `Weather: ${lastResult.weather_condition || "N/A"}`,
        "",
        `RISK LEVEL: ${lastResult.risk_level}`,
        `Risk Score: ${lastResult.risk_score} (${lastResult.risk_percentage}%)`,
        `Top Crime Type: ${lastResult.top_crime_type}`,
        `Timestamp: ${lastResult.timestamp || "N/A"}`,
        "",
        "SAFETY RECOMMENDATIONS:",
        ...(lastResult.recommendations || []).map((r, i) => `  ${i+1}. ${r}`),
        "",
        "CRIME TYPE PROBABILITIES:",
        ...Object.entries(lastResult.crime_probabilities || {}).sort((a,b)=>b[1]-a[1]).map(([k,v]) => `  ${k}: ${Math.round(v*100)}%`),
        "",
        "Emergency Contacts: Police 100 | Ambulance 108 | Women 1091 | National 112",
        "=== END OF REPORT ===",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crimeshield_report_${area.replace(/ /g,"_")}_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
}

// ─── Demo fallback (no backend) ──────────────────────────────────────────────
function displayDemoResult(area, hour, dow) {
    const isNight = hour >= 22 || hour <= 4;
    const highRiskAreas = ["Yerawada", "Hadapsar", "Katraj", "Swargate", "Koregaon Park"];
    const base = highRiskAreas.includes(area) ? 0.65 : 0.40;
    const score = Math.min(0.95, base + (isNight ? 0.18 : 0) + (dow >= 5 ? 0.07 : 0) + (Math.random() * 0.05));
    const level = score < 0.38 ? "LOW" : score < 0.62 ? "MEDIUM" : "HIGH";
    const cols = { LOW: "#22c55e", MEDIUM: "#f59e0b", HIGH: "#ef4444" };
    const r = {
        risk_score: score, risk_level: level, risk_percentage: Math.round(score * 100),
        message: `${area} shows ${level.toLowerCase()} crime risk during ${hour < 6 ? "late night" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"} hours. (Demo mode — backend not running)`,
        crime_probabilities: { "Theft": 0.22, "Vehicle Theft": 0.18, "Chain Snatching": 0.14, "Robbery": 0.12, "Assault": 0.09, "Burglary": 0.08 },
        top_crime_type: "Theft", area_name: area, color: cols[level],
        recommendations: [
            "⚠ Backend API not running. Showing demo prediction.",
            "Start the backend with run.bat to get real AI predictions.",
            "Stay aware of your surroundings at all times.",
            level === "HIGH" ? "🔴 HIGH RISK — Avoid isolated areas. Keep emergency contacts ready." : "Exercise general caution in this area.",
            "Travel in groups when possible after dark.",
            "Keep emergency numbers ready: Police – 100, Emergency – 112."
        ]
    };
    lastResult = r;
    displayResult(r);
    updateMapMarker(AREA_COORDS[area] || [18.5204, 73.8567], level, area, Math.round(score * 100));
    addToLocalHistory({ area_name: area, hour, risk_level: level, risk_percentage: Math.round(score * 100), top_crime_type: "Theft" });
}

// ═══ SIMULATION MODE ══════════════════════════════════════════════════════════
function toggleSimulation() {
    const btn = document.getElementById("sim-btn");
    const area = document.getElementById("area-select").value;
    if (!area) { alert("Select an area first."); return; }
    if (simRunning) {
        clearInterval(simInterval);
        simRunning = false;
        btn.innerHTML = `<i class="fa-solid fa-play"></i> Simulate 24h`;
        btn.classList.remove("running");
    } else {
        simRunning = true;
        simHour = 0;
        btn.innerHTML = `<i class="fa-solid fa-stop"></i> Stop Simulation`;
        btn.classList.add("running");
        simInterval = setInterval(async () => {
            document.getElementById("hour-slider").value = simHour;
            document.getElementById("hour-input").value = simHour;
            syncHour(simHour);
            await runPrediction(simHour);
            simHour = (simHour + 1) % 24;
            if (simHour === 0) {
                clearInterval(simInterval);
                simRunning = false;
                btn.innerHTML = `<i class="fa-solid fa-play"></i> Simulate 24h`;
                btn.classList.remove("running");
            }
        }, 1200);
    }
}

// ═══ DASHBOARD ════════════════════════════════════════════════════════════════
const CHART_DEFAULTS = {
    animation: { duration: 800, easing: "easeOutQuart" },
    plugins: {
        legend: { labels: { color: "#94a3b8", font: { family: "Inter", size: 11 } } },
        tooltip: {
            backgroundColor: "#0d1b2e", borderColor: "rgba(99,120,160,0.3)", borderWidth: 1,
            titleColor: "#e2e8f0", bodyColor: "#94a3b8", padding: 10
        }
    }
};

async function initDashboard() {
    try {
        const resp = await fetch(`${API_BASE}/stats`);
        const stats = await resp.json();
        renderDashboard(stats);
    } catch {
        renderDemoDashboard();
    }
}

function renderDashboard(stats) {
    // Animate count-up for summary cards
    animateCount("sc-total-crimes", stats.total_crimes);
    animateCount("sc-total-records", stats.total_records);
    document.getElementById("sc-crime-rate").textContent = stats.overall_crime_rate + "%";
    document.getElementById("sc-model-name").textContent = "XGBoost";
    document.getElementById("sc-peak-hour").textContent = `${String(stats.peak_hour).padStart(2,"0")}:00`;
    document.getElementById("sc-hotspot").textContent = stats.peak_area || "--";

    const gradBlue = (ctx) => { const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, "rgba(59,130,246,0.8)"); g.addColorStop(1, "rgba(59,130,246,0.1)"); return g; };
    const gradPurple = (ctx) => { const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, "rgba(129,140,248,0.8)"); g.addColorStop(1, "rgba(129,140,248,0.1)"); return g; };
    const gradCyan = (ctx) => { const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, "rgba(6,182,212,0.8)"); g.addColorStop(1, "rgba(6,182,212,0.1)"); return g; };

    charts.area = new Chart(document.getElementById("chart-area"), {
        type: "bar",
        data: {
            labels: stats.crimes_by_area.map(r => r.area_name),
            datasets: [{ label: "Incidents", data: stats.crimes_by_area.map(r => r.count), backgroundColor: gradBlue, borderRadius: 5, borderSkipped: false }]
        },
        options: { ...CHART_DEFAULTS, indexAxis: "y", scales: { x: gridStyle(), y: gridStyle() }, plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } } }
    });

    charts.hour = new Chart(document.getElementById("chart-hour"), {
        type: "line",
        data: {
            labels: stats.crimes_by_hour.map(r => `${r.hour}:00`),
            datasets: [{ label: "Crimes", data: stats.crimes_by_hour.map(r => r.count), borderColor: "#818cf8", backgroundColor: "rgba(129,140,248,0.12)", fill: true, tension: 0.4, pointBackgroundColor: "#818cf8", pointRadius: 3 }]
        },
        options: { ...CHART_DEFAULTS, scales: { x: gridStyle(), y: gridStyle() }, plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } } }
    });

    const typeColors = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#22c55e", "#06b6d4", "#f97316", "#84cc16", "#a78bfa", "#fb7185"];
    charts.type = new Chart(document.getElementById("chart-type"), {
        type: "doughnut",
        data: {
            labels: stats.crimes_by_type.map(r => r.crime_type),
            datasets: [{ data: stats.crimes_by_type.map(r => r.count), backgroundColor: typeColors, borderColor: "#060d1a", borderWidth: 2 }]
        },
        options: { ...CHART_DEFAULTS, cutout: "65%", plugins: { ...CHART_DEFAULTS.plugins } }
    });

    charts.dow = new Chart(document.getElementById("chart-dow"), {
        type: "bar",
        data: {
            labels: stats.crimes_by_day.map(r => r.day_name),
            datasets: [{ label: "Crimes", data: stats.crimes_by_day.map(r => r.count), backgroundColor: gradPurple, borderRadius: 5, borderSkipped: false }]
        },
        options: { ...CHART_DEFAULTS, scales: { x: gridStyle(), y: gridStyle() }, plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } } }
    });

    // Monthly trend chart
    charts.month = new Chart(document.getElementById("chart-month"), {
        type: "line",
        data: {
            labels: stats.crimes_by_month.map(r => r.month_name || r.month),
            datasets: [{ label: "Crimes", data: stats.crimes_by_month.map(r => r.count), borderColor: "#06b6d4", backgroundColor: "rgba(6,182,212,0.12)", fill: true, tension: 0.4, pointBackgroundColor: "#06b6d4", pointRadius: 4 }]
        },
        options: { ...CHART_DEFAULTS, scales: { x: gridStyle(), y: gridStyle() }, plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } } }
    });

    const riskColors = stats.risk_by_area.map(r => r.risk_pct > 62 ? "#ef4444" : r.risk_pct > 45 ? "#f59e0b" : "#22c55e");
    charts.risk = new Chart(document.getElementById("chart-risk"), {
        type: "bar",
        data: {
            labels: stats.risk_by_area.map(r => r.area_name),
            datasets: [{ label: "Risk %", data: stats.risk_by_area.map(r => r.risk_pct), backgroundColor: riskColors, borderRadius: 5 }]
        },
        options: { ...CHART_DEFAULTS, scales: { x: gridStyle(), y: { ...gridStyle(), max: 100, ticks: { color: "#64748b", callback: v => v + "%" } } }, plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } } }
    });
}

function animateCount(id, target) {
    const el = document.getElementById(id);
    let start = 0;
    const step = () => {
        start = Math.min(start + Math.ceil(target / 60), target);
        el.textContent = start.toLocaleString();
        if (start < target) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

function gridStyle() {
    return { grid: { color: "rgba(99,120,160,0.1)" }, ticks: { color: "#64748b", font: { family: "Inter", size: 10 } } };
}

function renderDemoDashboard() {
    const areas = ["Yerawada","Hadapsar","Katraj","Swargate","Koregaon Park","Pimpri","Chinchwad","Deccan","Kondhwa","Shivajinagar","Baner","Kothrud","Aundh","Wakad","Hinjewadi"];
    const areaCounts = [412,387,361,334,298,265,241,218,195,172,148,125,102,88,64];
    const hourData = [65,42,38,35,30,28,45,72,95,88,82,98,110,105,99,102,108,115,130,145,128,110,94,78];
    const typeLabels = ["Theft","Vehicle Theft","Chain Snatching","Robbery","Assault","Burglary","Fraud","Vandalism","Drug Offense","Eve Teasing"];
    const typeCounts = [820,615,410,492,410,410,328,246,205,164];
    const dayLabels = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
    const dayCounts = [410,395,420,440,480,530,490];
    const monthLabels = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const monthCounts = [280,260,290,310,350,380,420,410,360,330,300,280];
    const riskPct = [72,67,68,65,63,58,56,52,52,48,42,40,38,38,30];

    animateCount("sc-total-crimes", 2896);
    document.getElementById("sc-crime-rate").textContent = "57.9%";
    animateCount("sc-total-records", 5000);
    document.getElementById("sc-model-name").textContent = "XGBoost";
    document.getElementById("sc-peak-hour").textContent = "19:00";
    document.getElementById("sc-hotspot").textContent = "Yerawada";

    const typeColors = ["#3b82f6","#8b5cf6","#ec4899","#f59e0b","#22c55e","#06b6d4","#f97316","#84cc16","#a78bfa","#fb7185"];
    const riskColors = riskPct.map(v => v > 62 ? "#ef4444" : v > 45 ? "#f59e0b" : "#22c55e");
    const gs = gridStyle();
    const gradBlue = ctx => { const g = ctx.chart.ctx.createLinearGradient(0,0,0,300); g.addColorStop(0,"rgba(59,130,246,0.8)"); g.addColorStop(1,"rgba(59,130,246,0.1)"); return g; };
    const gradPurp = ctx => { const g = ctx.chart.ctx.createLinearGradient(0,0,0,300); g.addColorStop(0,"rgba(129,140,248,0.8)"); g.addColorStop(1,"rgba(129,140,248,0.1)"); return g; };

    charts.area = new Chart(document.getElementById("chart-area"), { type:"bar", data:{labels:areas,datasets:[{label:"Incidents",data:areaCounts,backgroundColor:gradBlue,borderRadius:5,borderSkipped:false}]}, options:{...CHART_DEFAULTS,indexAxis:"y",scales:{x:gs,y:gs},plugins:{...CHART_DEFAULTS.plugins,legend:{display:false}}} });
    charts.hour = new Chart(document.getElementById("chart-hour"), { type:"line", data:{labels:hourData.map((_,i)=>`${i}:00`),datasets:[{label:"Crimes",data:hourData,borderColor:"#818cf8",backgroundColor:"rgba(129,140,248,0.12)",fill:true,tension:0.4,pointRadius:2}]}, options:{...CHART_DEFAULTS,scales:{x:gs,y:gs},plugins:{...CHART_DEFAULTS.plugins,legend:{display:false}}} });
    charts.type = new Chart(document.getElementById("chart-type"), { type:"doughnut", data:{labels:typeLabels,datasets:[{data:typeCounts,backgroundColor:typeColors,borderColor:"#060d1a",borderWidth:2}]}, options:{...CHART_DEFAULTS,cutout:"65%"} });
    charts.dow = new Chart(document.getElementById("chart-dow"), { type:"bar", data:{labels:dayLabels,datasets:[{label:"Crimes",data:dayCounts,backgroundColor:gradPurp,borderRadius:5,borderSkipped:false}]}, options:{...CHART_DEFAULTS,scales:{x:gs,y:gs},plugins:{...CHART_DEFAULTS.plugins,legend:{display:false}}} });
    charts.month = new Chart(document.getElementById("chart-month"), { type:"line", data:{labels:monthLabels,datasets:[{label:"Crimes",data:monthCounts,borderColor:"#06b6d4",backgroundColor:"rgba(6,182,212,0.12)",fill:true,tension:0.4,pointRadius:3}]}, options:{...CHART_DEFAULTS,scales:{x:gs,y:gs},plugins:{...CHART_DEFAULTS.plugins,legend:{display:false}}} });
    charts.risk = new Chart(document.getElementById("chart-risk"), { type:"bar", data:{labels:areas,datasets:[{label:"Risk %",data:riskPct,backgroundColor:riskColors,borderRadius:5}]}, options:{...CHART_DEFAULTS,scales:{x:gs,y:{...gs,max:100,ticks:{color:"#64748b",callback:v=>v+"%"}}},plugins:{...CHART_DEFAULTS.plugins,legend:{display:false}}} });
}

// ═══ HEATMAP PAGE ═════════════════════════════════════════════════════════════
async function initHeatmap() {
    heatmapMap = L.map("heatmap-map").setView([18.5204, 73.8567], 12);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: "© OpenStreetMap © CartoDB", maxZoom: 19
    }).addTo(heatmapMap);

    Object.entries(AREA_COORDS).forEach(([area, coords]) => {
        L.circleMarker(coords, { radius: 6, fillColor: "#3b82f6", color: "#1d4ed8", weight: 1, fillOpacity: 0.5 })
            .addTo(heatmapMap)
            .bindPopup(`<b style="color:#60a5fa;font-family:Inter">${area}</b>`);
    });

    try {
        const resp = await fetch(`${API_BASE}/heatmap-data`);
        const data = await resp.json();
        const points = data.data.map(p => [p.latitude, p.longitude, p.intensity]);
        heatLayer = L.heatLayer(points, { radius: 28, blur: 22, maxZoom: 17, gradient: { 0.2: "#22c55e", 0.5: "#f59e0b", 0.8: "#ef4444" } }).addTo(heatmapMap);
        renderAreaRiskList(data.data);
    } catch {
        renderDemoHeatmap();
    }
}

function jumpToArea(area) {
    if (!area || !heatmapMap || !AREA_COORDS[area]) return;
    heatmapMap.setView(AREA_COORDS[area], 15, { animate: true, duration: 0.8 });
}

function toggleHeatmapPoliceStations() {
    const btn = document.getElementById("hmap-ps-btn");
    if (!heatmapMap) return;
    if (psVisibleHeatmap) {
        psMarkersHeatmap.forEach(m => m.remove());
        psMarkersHeatmap = [];
        psVisibleHeatmap = false;
        btn.classList.remove("active");
    } else {
        policeStationsData.forEach(st => {
            const m = L.circleMarker([st.lat, st.lon], {
                radius: 7, fillColor: "#3b82f6", color: "white", weight: 1.5, fillOpacity: 0.9
            }).addTo(heatmapMap);
            m.bindPopup(`<b style="color:#60a5fa;font-family:Inter">🚔 ${st.name}</b><br><span style="color:#22c55e;font-size:12px">${st.phone}</span>`);
            psMarkersHeatmap.push(m);
        });
        psVisibleHeatmap = true;
        btn.classList.add("active");
    }
}

function renderDemoHeatmap() {
    const demoPoints = [];
    const highRisk = [[18.5523,73.8985],[18.5018,73.9260],[18.4570,73.8567],[18.4994,73.8560],[18.5362,73.8943]];
    highRisk.forEach(([lat,lon]) => {
        for (let i=0;i<80;i++) demoPoints.push([lat+(Math.random()-0.5)*0.02,lon+(Math.random()-0.5)*0.02,0.7+Math.random()*0.3]);
    });
    const medRisk = [[18.5308,73.8474],[18.6298,73.7997],[18.4631,73.8922]];
    medRisk.forEach(([lat,lon]) => {
        for (let i=0;i<40;i++) demoPoints.push([lat+(Math.random()-0.5)*0.015,lon+(Math.random()-0.5)*0.015,0.4+Math.random()*0.3]);
    });
    heatLayer = L.heatLayer(demoPoints, { radius:30,blur:25,gradient:{"0.2":"#22c55e","0.5":"#f59e0b","0.8":"#ef4444"} }).addTo(heatmapMap);
    const demoRisk = [
        {area:"Yerawada",pct:72},{area:"Hadapsar",pct:67},{area:"Katraj",pct:68},
        {area:"Swargate",pct:65},{area:"Koregaon Park",pct:63},{area:"Pimpri",pct:58},
        {area:"Chinchwad",pct:56},{area:"Deccan",pct:52},{area:"Kondhwa",pct:52},
        {area:"Shivajinagar",pct:48},{area:"Baner",pct:42},{area:"Kothrud",pct:40},
        {area:"Aundh",pct:38},{area:"Wakad",pct:38},{area:"Hinjewadi",pct:30},
    ];
    const el = document.getElementById("area-risk-list");
    el.innerHTML = demoRisk.map(({area,pct}) => {
        const color = pct>62?"#ef4444":pct>45?"#f59e0b":"#22c55e";
        return `<div class="area-risk-item"><span class="area-risk-name">${area}</span><span class="area-risk-pct" style="color:${color}">${pct}%</span></div>`;
    }).join("");
}

function renderAreaRiskList(data) {
    const counts = {};
    data.forEach(p => { counts[p.area_name] = (counts[p.area_name] || 0) + 1; });
    const sorted = Object.entries(counts).sort((a,b) => b[1]-a[1]);
    const max = sorted[0]?.[1] || 1;
    document.getElementById("area-risk-list").innerHTML = sorted.map(([area,cnt]) => {
        const pct = Math.round((cnt/max)*80+10);
        const color = pct>62?"#ef4444":pct>45?"#f59e0b":"#22c55e";
        return `<div class="area-risk-item"><span class="area-risk-name">${area}</span><span class="area-risk-pct" style="color:${color}">${pct}%</span></div>`;
    }).join("");
}

// ═══ SOS PAGE ═════════════════════════════════════════════════════════════════
let sosInitialized = false;
async function initSOS() {
    if (sosInitialized) return;
    sosInitialized = true;
    try {
        const [ecResp, psResp] = await Promise.all([
            fetch(`${API_BASE}/emergency-contacts`),
            fetch(`${API_BASE}/police-stations`)
        ]);
        const ecData = await ecResp.json();
        const psData = await psResp.json();
        renderEmergencyContacts(ecData.contacts);
        renderPoliceList(psData.stations);
        policeStationsData = psData.stations;
    } catch {
        renderDemoSOS();
    }
}

function renderEmergencyContacts(contacts) {
    const grid = document.getElementById("emergency-grid");
    const iconMap = {
        shield: "fa-shield-halved", ambulance: "fa-truck-medical", fire: "fa-fire-extinguisher",
        phone: "fa-phone-emergency", person: "fa-person-dress", child: "fa-child",
        building: "fa-building-shield", car: "fa-car", laptop: "fa-laptop", scale: "fa-scale-balanced"
    };
    grid.innerHTML = contacts.map(c => `
      <a class="emergency-card" href="tel:${c.number}" style="text-decoration:none">
        <div class="ec-icon" style="background:${c.color}22;color:${c.color}">
          <i class="fa-solid ${iconMap[c.icon] || 'fa-phone'}"></i>
        </div>
        <div class="ec-name">${c.name}</div>
        <div class="ec-num" style="color:${c.color}">${c.number}</div>
        <button class="ec-call-btn" onclick="event.preventDefault();event.stopPropagation()">
          <i class="fa-solid fa-phone"></i> Call Now
        </button>
      </a>`).join("");
}

function renderPoliceList(stations) {
    document.getElementById("police-list").innerHTML = stations.map(st => `
      <div class="police-item">
        <div class="police-icon"><i class="fa-solid fa-building-shield"></i></div>
        <div class="police-info">
          <div class="police-name">${st.name}</div>
          <div class="police-area">${st.area}</div>
        </div>
        <div class="police-phone">${st.phone}</div>
      </div>`).join("");
}

function renderDemoSOS() {
    const demoContacts = [
        {name:"Police Emergency",number:"100",icon:"shield",color:"#3b82f6"},
        {name:"Ambulance",number:"108",icon:"ambulance",color:"#ef4444"},
        {name:"Fire Brigade",number:"101",icon:"fire",color:"#f97316"},
        {name:"National Emergency",number:"112",icon:"phone",color:"#8b5cf6"},
        {name:"Women Helpline",number:"1091",icon:"person",color:"#ec4899"},
        {name:"Child Helpline",number:"1098",icon:"child",color:"#22c55e"},
        {name:"Pune Police Control",number:"020-26122880",icon:"building",color:"#06b6d4"},
        {name:"Pune Traffic Police",number:"020-25506700",icon:"car",color:"#f59e0b"},
        {name:"Cyber Crime",number:"1930",icon:"laptop",color:"#a78bfa"},
        {name:"Anti-Corruption",number:"1064",icon:"scale",color:"#84cc16"},
    ];
    renderEmergencyContacts(demoContacts);
}

let panicTriggered = false;
function triggerPanic() {
    const btn = document.getElementById("panic-btn");
    const status = document.getElementById("panic-status");
    if (!panicTriggered) {
        panicTriggered = true;
        btn.classList.add("triggered");
        status.style.display = "block";
        status.innerHTML = `
          <i class="fa-solid fa-circle-exclamation"></i> <b>EMERGENCY ALERT TRIGGERED</b><br>
          <small>📍 Sharing location... Stay calm. Help is on the way.<br>
          Call 112 immediately for national emergency response.</small>`;
        setTimeout(() => {
            panicTriggered = false;
            btn.classList.remove("triggered");
            status.style.display = "none";
        }, 8000);
    }
}

// ═══ AI MODEL INFO PAGE ════════════════════════════════════════════════════════
let aboutInitialized = false;
async function initAbout() {
    if (aboutInitialized) return;
    aboutInitialized = true;
    try {
        const resp = await fetch(`${API_BASE}/model-info`);
        const info = await resp.json();
        renderModelInfo(info);
    } catch {
        renderDemoModelInfo();
    }
}

function renderModelInfo(info) {
    document.getElementById("model-status-badge").textContent = `✅ ${info.best_model || "XGBoost"} Active`;
    document.getElementById("mc-records").textContent = (info.total_records || 5000).toLocaleString();
    document.getElementById("mc-features").textContent = (info.feature_columns || []).length;

    const results = info.training_results || [];
    const best = results.reduce((a,b) => (b.f1 > (a ? a.f1 : 0)) ? b : a, null);

    if (best) {
        document.getElementById("mc-acc-val").textContent = (best.accuracy * 100).toFixed(1) + "%";
        document.getElementById("mc-prec-val").textContent = (best.precision * 100).toFixed(1) + "%";
        document.getElementById("mc-rec-val").textContent = (best.recall * 100).toFixed(1) + "%";
        document.getElementById("mc-f1-val").textContent = (best.f1 * 100).toFixed(1) + "%";
    }

    // Model comparison table
    const tbody = document.getElementById("model-table-body");
    if (results.length > 0) {
        tbody.innerHTML = results.map(r => `
          <tr>
            <td><b>${r.model}</b></td>
            <td>${(r.accuracy*100).toFixed(1)}%</td>
            <td>${(r.precision*100).toFixed(1)}%</td>
            <td>${(r.recall*100).toFixed(1)}%</td>
            <td>${(r.f1*100).toFixed(1)}%</td>
            <td>${r.model === info.best_model ? '<span class="best-tag">✓ Best</span>' : '<span class="other-tag">—</span>'}</td>
          </tr>`).join("");
    } else {
        tbody.innerHTML = "<tr><td colspan='6' class='table-loading'>Train models first: run.bat</td></tr>";
    }

    // Feature importance chart
    if (info.feature_importance && info.feature_importance.length > 0) {
        renderFeatureChart(info.feature_importance);
    } else {
        renderDemoFeatureChart(info.feature_columns || []);
    }
}

function renderFeatureChart(featureImp) {
    const gs = gridStyle();
    charts.featureImp = new Chart(document.getElementById("chart-feature-importance"), {
        type: "bar",
        data: {
            labels: featureImp.map(f => f.feature),
            datasets: [{ label: "Importance", data: featureImp.map(f => f.importance), backgroundColor: "rgba(129,140,248,0.7)", borderRadius: 5, borderSkipped: false }]
        },
        options: { ...CHART_DEFAULTS, indexAxis: "y", scales: { x: gs, y: gs }, plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } } }
    });
}

function renderDemoFeatureChart(features) {
    const feats = features.length > 0 ? features : ["hour","is_night","is_peak_crime_hour","area_encoded","latitude","longitude","day_of_week","is_weekend","population_density","month","weather_encoded"];
    const imps = [0.22,0.18,0.15,0.13,0.09,0.08,0.06,0.04,0.02,0.02,0.01];
    const gs = gridStyle();
    charts.featureImp = new Chart(document.getElementById("chart-feature-importance"), {
        type: "bar",
        data: {
            labels: feats,
            datasets: [{ label: "Importance", data: imps.slice(0,feats.length), backgroundColor: "rgba(129,140,248,0.7)", borderRadius: 5, borderSkipped: false }]
        },
        options: { ...CHART_DEFAULTS, indexAxis: "y", scales: { x: gs, y: gs }, plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } } }
    });
}

function renderDemoModelInfo() {
    document.getElementById("model-status-badge").textContent = "⚠ Demo Mode";
    document.getElementById("mc-acc-val").textContent = "87.3%";
    document.getElementById("mc-prec-val").textContent = "85.1%";
    document.getElementById("mc-rec-val").textContent = "84.7%";
    document.getElementById("mc-f1-val").textContent = "84.9%";
    document.getElementById("mc-records").textContent = "5,000";
    document.getElementById("mc-features").textContent = "11";

    document.getElementById("model-table-body").innerHTML = `
      <tr><td><b>Logistic Regression</b></td><td>76.2%</td><td>74.8%</td><td>73.1%</td><td>73.9%</td><td><span class="other-tag">—</span></td></tr>
      <tr><td><b>Random Forest</b></td><td>84.5%</td><td>82.3%</td><td>81.9%</td><td>82.1%</td><td><span class="other-tag">—</span></td></tr>
      <tr><td><b>XGBoost</b></td><td>87.3%</td><td>85.1%</td><td>84.7%</td><td>84.9%</td><td><span class="best-tag">✓ Best</span></td></tr>`;

    renderDemoFeatureChart([]);
}

// ─── Loading overlay ──────────────────────────────────────────────────────────
function showLoading(show) {
    document.getElementById("loading-overlay").style.display = show ? "flex" : "none";
}

// ─── Init on page load ────────────────────────────────────────────────────────
window.addEventListener("load", () => {
    initPredictMap();
    // Pre-load dashboard quietly
    setTimeout(initDashboard, 600);
    // Pre-load police stations
    setTimeout(loadPoliceStations, 800);
});
