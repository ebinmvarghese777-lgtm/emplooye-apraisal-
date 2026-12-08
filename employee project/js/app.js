// ==========================================================================
// PERFORMHUB // APEX PERFORMANCE INTELLIGENCE
// Motion & Telemetry Controller: Lenis + GSAP + Chart.js + Web Audio API
// ==========================================================================

let lenis = null;
let currentView = 'landing'; // 'landing' | 'dashboard' | 'appraisal'
let selectedEmployeeId = 1;

let deptChartInstance = null;
let statusChartInstance = null;
let appraisalRadarChartInstance = null;

// ---- 1. Synthetic Web Audio Haptics ----
let audioCtx = null;

function playUiSound(type = 'click') {
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        const now = audioCtx.currentTime;
        if (type === 'click') {
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.05);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'telemetry') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(330, now);
            osc.frequency.exponentialRampToValueAtTime(660, now + 0.08);
            gain.gain.setValueAtTime(0.04, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.08);
        } else if (type === 'celebrate') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.start(now);
            osc.stop(now + 0.15);
        }
    } catch (e) {
        // Ignored if audio permission denied
    }
}

// ---- 2. Lenis Smooth Scrolling Engine ----
function initLenis() {
    if (typeof Lenis !== 'undefined') {
        lenis = new Lenis({
            duration: 1.2,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            direction: 'vertical',
            gestureDirection: 'vertical',
            smooth: true,
            mouseMultiplier: 1,
            smoothTouch: false,
            touchMultiplier: 2,
        });

        function raf(time) {
            lenis.raf(time);
            requestAnimationFrame(raf);
        }
        requestAnimationFrame(raf);

        if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
            lenis.on('scroll', ScrollTrigger.update);
            gsap.ticker.add((time) => {
                lenis.raf(time * 1000);
            });
            gsap.ticker.lagSmoothing(0);
        }
    }
}

// ---- 3. Full-Screen Navigation Menu Controller ----
function initFullscreenNav() {
    const navOverlay = document.getElementById('fullscreen-nav');
    const menuBtn = document.getElementById('menu-toggle-btn');
    const closeBtn = document.getElementById('menu-close-btn');

    if (!navOverlay || !menuBtn) return;

    function openMenu() {
        playUiSound('click');
        navOverlay.classList.add('active');
        if (lenis) lenis.stop();

        if (typeof gsap !== 'undefined') {
            gsap.fromTo(".nav-huge-link", 
                { opacity: 0, x: -50 }, 
                { opacity: 1, x: 0, stagger: 0.08, duration: 0.5, ease: "power3.out", delay: 0.1 }
            );
        }
    }

    function closeMenu() {
        playUiSound('click');
        navOverlay.classList.remove('active');
        if (lenis) lenis.start();
    }

    menuBtn.addEventListener('click', openMenu);
    if (closeBtn) closeBtn.addEventListener('click', closeMenu);

    document.querySelectorAll('.nav-huge-link').forEach(link => {
        link.addEventListener('click', (e) => {
            const targetView = link.dataset.targetView;
            if (targetView) {
                e.preventDefault();
                closeMenu();
                switchView(targetView);
            }
        });
    });
}

// ---- 4. View Switching (Landing vs Dashboard vs Appraisal) ----
function switchView(viewName, empId = null) {
    playUiSound('telemetry');
    const landingView = document.getElementById('view-landing');
    const dashboardView = document.getElementById('view-dashboard');
    const appraisalView = document.getElementById('view-appraisal');

    if (empId) selectedEmployeeId = parseInt(empId);

    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (lenis) lenis.scrollTo(0, { immediate: true });

    if (typeof gsap !== 'undefined') {
        gsap.to("main", {
            opacity: 0.3,
            duration: 0.2,
            onComplete: () => {
                landingView.classList.toggle('hidden', viewName !== 'landing');
                dashboardView.classList.toggle('hidden', viewName !== 'dashboard');
                appraisalView.classList.toggle('hidden', viewName !== 'appraisal');

                currentView = viewName;

                if (viewName === 'dashboard') {
                    renderDashboardCharts();
                    renderTalentTable();
                } else if (viewName === 'appraisal') {
                    renderAppraisalPage(selectedEmployeeId);
                }

                gsap.to("main", { opacity: 1, duration: 0.35, ease: "power2.out" });

                // Update active pill indicator if present
                document.querySelectorAll('.view-toggle-btn').forEach(btn => {
                    const isActive = btn.dataset.view === viewName;
                    btn.classList.toggle('bg-lime-400', isActive);
                    btn.classList.toggle('text-black', isActive);
                    btn.classList.toggle('text-white', !isActive);
                });
            }
        });
    } else {
        landingView.classList.toggle('hidden', viewName !== 'landing');
        dashboardView.classList.toggle('hidden', viewName !== 'dashboard');
        appraisalView.classList.toggle('hidden', viewName !== 'appraisal');
        currentView = viewName;
    }
}

// ---- 5. Animated Toast System ----
function showToast(message, type = 'info', duration = 3000) {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <span class="w-2.5 h-2.5 rounded-full bg-lime-400 shadow-sm shadow-lime-400"></span>
        <span>${message}</span>
    `;
    container.appendChild(toast);

    playUiSound('click');

    setTimeout(() => {
        if (typeof gsap !== 'undefined') {
            gsap.to(toast, {
                opacity: 0,
                x: 60,
                duration: 0.3,
                ease: "power2.in",
                onComplete: () => toast.remove()
            });
        } else {
            toast.remove();
        }
    }, duration);
}

// ---- 6. Celebratory Confetti ----
function triggerConfetti() {
    if (typeof confetti === 'function') {
        confetti({
            particleCount: 100,
            spread: 80,
            origin: { y: 0.6 },
            colors: ['#CCFF00', '#FFFFFF', '#1D232E', '#A3E635', '#6366F1']
        });
    }
}

// ---- 7. Chart.js Config (Neon Lime + Charcoal Aesthetics) ----
function renderDashboardCharts() {
    if (typeof Chart === 'undefined') return;

    // 1. Department Velocity Bar Chart
    const deptScores = {};
    const deptCounts = {};
    EMPLOYEES.forEach(e => {
        deptScores[e.department] = (deptScores[e.department] || 0) + e.performanceScore;
        deptCounts[e.department] = (deptCounts[e.department] || 0) + 1;
    });

    const labels = Object.keys(deptScores);
    const data = labels.map(d => (deptScores[d] / deptCounts[d]).toFixed(2));

    const ctxDept = document.getElementById('dashboardDeptChart');
    if (ctxDept) {
        if (deptChartInstance) deptChartInstance.destroy();
        const ctx = ctxDept.getContext('2d');

        deptChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Mean Telemetry Score',
                    data: data,
                    backgroundColor: '#CCFF00',
                    borderRadius: 8,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#0C0F14',
                        titleColor: '#CCFF00',
                        bodyColor: '#FFFFFF',
                        borderColor: '#CCFF00',
                        borderWidth: 1,
                        padding: 12
                    }
                },
                scales: {
                    y: {
                        min: 3.0,
                        max: 5.0,
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: { color: '#64748B', font: { family: "'JetBrains Mono'" } }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: '#94A3B8', font: { family: "'Plus Jakarta Sans'", size: 11 } }
                    }
                }
            }
        });
    }

    // 2. Status Telemetry Doughnut Chart
    const statusCounts = { completed: 0, 'in-progress': 0, pending: 0 };
    EMPLOYEES.forEach(e => {
        if (statusCounts[e.status] !== undefined) statusCounts[e.status]++;
    });

    const ctxStatus = document.getElementById('dashboardStatusChart');
    if (ctxStatus) {
        if (statusChartInstance) statusChartInstance.destroy();
        statusChartInstance = new Chart(ctxStatus.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['Completed', 'In Progress', 'Pending'],
                datasets: [{
                    data: [statusCounts.completed, statusCounts['in-progress'], statusCounts.pending],
                    backgroundColor: ['#CCFF00', '#FFFFFF', '#293140'],
                    borderColor: '#07090C',
                    borderWidth: 4,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '76%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#94A3B8', font: { family: "'Plus Jakarta Sans'" }, usePointStyle: true }
                    }
                }
            }
        });
    }
}

// ---- 8. Render Talent Directory Table ----
function renderTalentTable() {
    const tbody = document.getElementById('talent-table-body');
    const searchInput = document.getElementById('talent-search-input');
    if (!tbody) return;

    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';

    const filtered = EMPLOYEES.filter(emp => 
        emp.name.toLowerCase().includes(query) || 
        emp.department.toLowerCase().includes(query) || 
        emp.designation.toLowerCase().includes(query)
    );

    tbody.innerHTML = filtered.map(emp => `
        <tr onclick="switchView('appraisal', ${emp.id})" class="cursor-pointer group transition">
            <td class="flex items-center gap-3">
                <img src="${emp.avatar}" alt="${emp.name}" class="w-10 h-10 rounded-xl bg-slate-900 border border-white/10 group-hover:border-lime-400 transition">
                <div>
                    <p class="font-bold text-white group-hover:text-lime-400 transition text-sm">${emp.name}</p>
                    <p class="text-xs text-slate-400">${emp.designation}</p>
                </div>
            </td>
            <td class="text-xs font-semibold text-slate-300">${emp.department}</td>
            <td>
                <div class="flex items-center gap-2">
                    <span class="font-mono font-bold text-sm text-lime-400">${emp.performanceScore.toFixed(1)}</span>
                    <div class="w-20 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div class="bg-lime-400 h-full rounded-full" style="width: ${(emp.performanceScore / 5) * 100}%"></div>
                    </div>
                </div>
            </td>
            <td>
                <span class="lime-badge text-[10px]">${emp.status}</span>
            </td>
            <td class="text-right">
                <button class="btn-outline text-xs py-1.5 px-3 group-hover:border-lime-400 group-hover:text-lime-400">
                    Open Telemetry →
                </button>
            </td>
        </tr>
    `).join('');
}

// ---- 9. Render Individual Employee Appraisal Page ----
function renderAppraisalPage(empId) {
    const emp = EMPLOYEES.find(e => e.id === empId) || EMPLOYEES[0];
    if (!emp) return;

    document.getElementById('appraisal-emp-avatar').src = emp.avatar;
    document.getElementById('appraisal-emp-name').textContent = emp.name;
    document.getElementById('appraisal-emp-role').textContent = `${emp.designation} • ${emp.department}`;
    document.getElementById('appraisal-emp-score').textContent = emp.performanceScore.toFixed(1);

    // Strengths
    const strengthsCont = document.getElementById('appraisal-emp-strengths');
    strengthsCont.innerHTML = emp.strengths.map(s => 
        `<span class="lime-badge text-xs">${s}</span>`
    ).join('');

    // Growth Areas
    const growthCont = document.getElementById('appraisal-emp-growth');
    growthCont.innerHTML = emp.improvements.map(g => 
        `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-white/5 border border-white/15 text-slate-300">${g}</span>`
    ).join('');

    // OKRs & Goals
    const goalsCont = document.getElementById('appraisal-emp-goals');
    goalsCont.innerHTML = emp.goals.map(goal => `
        <div class="p-4 rounded-xl bg-slate-900/60 border border-white/10 space-y-2">
            <div class="flex items-center justify-between text-xs font-bold">
                <span class="text-white">${goal.title}</span>
                <span class="font-mono text-lime-400">${goal.progress}%</span>
            </div>
            <div class="telemetry-bar">
                <div class="telemetry-bar-fill" style="width: ${goal.progress}%"></div>
            </div>
            <div class="flex justify-between text-[11px] text-slate-400 font-mono">
                <span>DUE: ${goal.dueDate}</span>
                <span class="uppercase">${goal.status}</span>
            </div>
        </div>
    `).join('');

    // Feedback Entries for this employee
    const feedbackCont = document.getElementById('appraisal-feedback-stream');
    const employeeFeedback = FEEDBACK_ENTRIES.filter(f => f.employeeId === emp.id);
    feedbackCont.innerHTML = (employeeFeedback.length ? employeeFeedback : FEEDBACK_ENTRIES.slice(0, 2)).map(fb => `
        <div class="p-4 rounded-xl bg-slate-900/60 border border-white/10 space-y-2">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                    <img src="${fb.reviewerAvatar}" class="w-7 h-7 rounded-full">
                    <div>
                        <p class="text-xs font-bold text-white">${fb.reviewerName} <span class="text-[10px] text-slate-400 font-normal">(${fb.reviewerRole})</span></p>
                        <p class="text-[10px] text-slate-500 uppercase font-mono">${fb.type} Review</p>
                    </div>
                </div>
                <span class="font-mono font-bold text-xs text-lime-400">${fb.overallScore} ★</span>
            </div>
            <p class="text-xs text-slate-300 italic">"${fb.comments}"</p>
        </div>
    `).join('');

    // Render Competency Radar
    setTimeout(() => {
        const radarCanvas = document.getElementById('appraisalRadarChart');
        if (radarCanvas && typeof Chart !== 'undefined') {
            if (appraisalRadarChartInstance) appraisalRadarChartInstance.destroy();

            const labels = Object.keys(emp.skills).map(k => k.toUpperCase());
            const vals = Object.values(emp.skills);

            appraisalRadarChartInstance = new Chart(radarCanvas.getContext('2d'), {
                type: 'radar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Competency Telemetry',
                        data: vals,
                        backgroundColor: 'rgba(204, 255, 0, 0.25)',
                        borderColor: '#CCFF00',
                        borderWidth: 2,
                        pointBackgroundColor: '#CCFF00',
                        pointBorderColor: '#07090C',
                        pointHoverRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        r: {
                            min: 0,
                            max: 5,
                            ticks: { display: false, stepSize: 1 },
                            grid: { color: 'rgba(255, 255, 255, 0.1)' },
                            angleLines: { color: 'rgba(255, 255, 255, 0.15)' },
                            pointLabels: {
                                color: '#CCFF00',
                                font: { family: "'JetBrains Mono'", size: 10, weight: 'bold' }
                            }
                        }
                    },
                    plugins: { legend: { display: false } }
                }
            });
        }
    }, 100);
}

// Submit Appraisal Form Handler
function submitAppraisalReview(e) {
    if (e) e.preventDefault();
    triggerConfetti();
    playUiSound('celebrate');
    showToast('Appraisal calibrated and submitted successfully!', 'success');

    const emp = EMPLOYEES.find(e => e.id === selectedEmployeeId);
    if (emp) emp.status = 'completed';

    setTimeout(() => {
        switchView('dashboard');
    }, 1200);
}

// ---- 10. Master Initialization ----
document.addEventListener('DOMContentLoaded', () => {
    initLenis();
    initFullscreenNav();

    if (window.lucide) lucide.createIcons();

    // Setup live search on talent directory
    const searchInput = document.getElementById('talent-search-input');
    if (searchInput) {
        searchInput.addEventListener('input', renderTalentTable);
    }

    // Hero GSAP Kinetic Entrance
    if (typeof gsap !== 'undefined') {
        gsap.from(".hero-kinetic-title", {
            opacity: 0,
            y: 45,
            duration: 1,
            ease: "power4.out",
            stagger: 0.15
        });

        gsap.from(".hero-subtext", {
            opacity: 0,
            y: 20,
            duration: 0.8,
            ease: "power3.out",
            delay: 0.4
        });
    }

    // Initialize 3D Vanilla-Tilt on Apex Cards
    if (typeof VanillaTilt !== 'undefined') {
        VanillaTilt.init(document.querySelectorAll("[data-tilt]"), {
            max: 5,
            speed: 400,
            glare: true,
            "max-glare": 0.12,
            perspective: 1200
        });
    }
});
